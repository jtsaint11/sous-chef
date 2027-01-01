import { one, transaction, type Querier } from "./db";
import { ensureSeeded } from "./seed";
import { HttpError } from "./http";
import type { SessionUser } from "./types";

const RECIPE_KEY = /^[a-z0-9-]{1,80}$/;
const POST_ID = /^[A-Za-z0-9_-]{1,80}$/;

function asStringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((item) => String(item)).filter(Boolean);
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value) as unknown;
      return Array.isArray(parsed) ? parsed.map((item) => String(item)).filter(Boolean) : [];
    } catch {
      return [];
    }
  }
  return [];
}

async function clearSocial(q: Querier, targetType: "recipe" | "post", targetId: string) {
  const comments = await q<{ id: string }>(
    `select id from comments where target_type = $1 and target_id = $2`,
    [targetType, targetId],
  );
  const commentIds = comments.map((row) => row.id);
  if (commentIds.length) {
    await q(`delete from reports where target_type = 'comment' and target_id = any($1::text[])`, [commentIds]);
    await q(`delete from hidden_for where target_type = 'comment' and target_id = any($1::text[])`, [commentIds]);
    await q(`delete from moderation_queue where target_type = 'comment' and target_id = any($1::text[])`, [commentIds]);
  }
  await q(`delete from comments where target_type = $1 and target_id = $2`, [targetType, targetId]);
  await q(`delete from likes where target_type = $1 and target_id = $2`, [targetType, targetId]);
  await q(`delete from bookmarks where target_type = $1 and target_id = $2`, [targetType, targetId]);
  await q(`delete from reactions where target_type = $1 and target_id = $2`, [targetType, targetId]);
  await q(`delete from views where target_type = $1 and target_id = $2`, [targetType, targetId]);
  await q(`delete from collection_items where target_type = $1 and target_id = $2`, [targetType, targetId]);
  await q(`delete from gallery where target_type = $1 and target_id = $2`, [targetType, targetId]);
  await q(`delete from reports where target_type = $1 and target_id = $2`, [targetType, targetId]);
  await q(`delete from hidden_for where target_type = $1 and target_id = $2`, [targetType, targetId]);
  await q(`delete from moderation_queue where target_type = $1 and target_id = $2`, [targetType, targetId]);
}

async function clearShares(q: Querier, shareType: "recipe" | "post", shareId: string, href: string) {
  await q(`delete from notifications where href = $1 or href like $2`, [href, `${href}?%`]);
  await q(
    `update messages
     set share_type = null,
         share_id = null,
         body = case when char_length(body) > 0 then body else 'This share is no longer available.' end
     where share_type = $1 and share_id = $2`,
    [shareType, shareId],
  );
}

async function detachGroceryRecipe(q: Querier, recipeId: string) {
  const rows = await q<Record<string, unknown>>(
    `select id, source_recipe_ids, source_recipe_titles from grocery_items`,
  );
  for (const row of rows) {
    const ids = asStringArray(row.source_recipe_ids);
    if (!ids.includes(recipeId)) continue;
    const titles = asStringArray(row.source_recipe_titles);
    const nextIds: string[] = [];
    const nextTitles: string[] = [];
    ids.forEach((id, index) => {
      if (id === recipeId) return;
      nextIds.push(id);
      nextTitles.push(titles[index] ?? "");
    });
    if (nextIds.length === 0) {
      await q(`delete from grocery_items where id = $1`, [row.id]);
    } else {
      await q(
        `update grocery_items
         set source_recipe_ids = $2::jsonb, source_recipe_titles = $3::jsonb, updated_at = now()
         where id = $1`,
        [row.id, JSON.stringify(nextIds), JSON.stringify(nextTitles)],
      );
    }
  }
}

async function clearRecipeLinks(q: Querier, recipeId: string) {
  await q(
    `delete from step_clips
     where step_id in (select id from steps where recipe_id = $1)`,
    [recipeId],
  );
  await q(`delete from weekly_plan_dinners where recipe_id = $1`, [recipeId]);
  await q(`delete from cook_events where recipe_id = $1`, [recipeId]);
  await q(`delete from challenge_entries where recipe_id = $1`, [recipeId]);
  await q(`delete from recipe_tweaks where recipe_id = $1`, [recipeId]);
  await q(`delete from recipe_tags where recipe_id = $1`, [recipeId]);
  await q(`delete from ingredients where recipe_id = $1`, [recipeId]);
  await q(`delete from steps where recipe_id = $1`, [recipeId]);
  await q(`update posts set recipe_id = null where recipe_id = $1`, [recipeId]);
  await q(`update recipes set forked_from_id = null where forked_from_id = $1`, [recipeId]);
  await q(`update recipes set root_id = null where root_id = $1 and id <> $1`, [recipeId]);
  await q(`update creator_claims set recipe_id = null where recipe_id = $1`, [recipeId]);
}

export async function deleteRecipe(user: SessionUser, key: string) {
  await ensureSeeded();
  const lookup = key.trim();
  if (!RECIPE_KEY.test(lookup) && !POST_ID.test(lookup)) throw new HttpError(404, "That recipe is gone.");
  const recipe = await one<{ id: string; author_id: string; slug: string }>(
    `select id, author_id, slug from recipes where slug = $1 or id = $1`,
    [lookup],
  );
  if (!recipe) throw new HttpError(404, "That recipe is gone.");
  if (recipe.author_id !== user.id) throw new HttpError(403, "Only the author can delete this recipe.");

  await transaction(async (q) => {
    await clearSocial(q, "recipe", recipe.id);
    await clearShares(q, "recipe", recipe.id, `/recipes/${recipe.slug}`);
    await detachGroceryRecipe(q, recipe.id);
    await clearRecipeLinks(q, recipe.id);
    await q(`delete from recipes where id = $1 and author_id = $2`, [recipe.id, user.id]);
  });

  return { ok: true as const, id: recipe.id, slug: recipe.slug };
}

export async function deletePost(user: SessionUser, id: string) {
  await ensureSeeded();
  const postId = id.trim();
  if (!POST_ID.test(postId)) throw new HttpError(404, "That plate is gone.");
  const post = await one<{ id: string; author_id: string }>(`select id, author_id from posts where id = $1`, [postId]);
  if (!post) throw new HttpError(404, "That plate is gone.");
  if (post.author_id !== user.id) throw new HttpError(403, "Only the author can delete this post.");

  await transaction(async (q) => {
    await clearSocial(q, "post", post.id);
    await clearShares(q, "post", post.id, `/p/${post.id}`);
    await q(`delete from challenge_entries where post_id = $1`, [post.id]);
    await q(`delete from posts where id = $1 and author_id = $2`, [post.id, user.id]);
  });

  return { ok: true as const, id: post.id };
}

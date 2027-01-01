import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { deletePost, deleteRecipe } from "../src/lib/content-delete";
import { closeDb, one, sql } from "../src/lib/db";
import { HttpError } from "../src/lib/http";
import { ensureSeeded, resetSeedCache } from "../src/lib/seed";
import type { SessionUser } from "../src/lib/types";

const owner: SessionUser = {
  id: "user_delete_owner",
  username: "delete_owner",
  displayName: "Delete Owner",
  role: "home_cook",
  neighborhood: "Hyde Park",
  hue: 18,
  bio: "",
  avatarUrl: "",
  isDemo: false,
  onboardingCompleted: true,
};

const other: SessionUser = {
  ...owner,
  id: "user_delete_other",
  username: "delete_other",
  displayName: "Delete Other",
};

async function insertUser(user: SessionUser) {
  await sql(
    `insert into users (id, email, username, password_hash, display_name, role, neighborhood, hue, is_demo)
     values ($1,$2,$3,'!',$4,$5,$6,$7,false)
     on conflict (id) do nothing`,
    [user.id, `${user.username}@example.test`, user.username, user.displayName, user.role, user.neighborhood, user.hue],
  );
}

async function count(table: string, where: string, params: unknown[]) {
  const row = await one<{ n: number }>(`select count(*)::int as n from ${table} where ${where}`, params);
  return row?.n ?? 0;
}

before(async () => {
  await ensureSeeded();
  await insertUser(owner);
  await insertUser(other);
});

after(async () => {
  await sql(`delete from recipes where author_id in ($1, $2)`, [owner.id, other.id]).catch(() => undefined);
  await sql(`delete from posts where author_id in ($1, $2)`, [owner.id, other.id]).catch(() => undefined);
  await sql(`delete from grocery_items where user_id in ($1, $2)`, [owner.id, other.id]).catch(() => undefined);
  await sql(`delete from users where id in ($1, $2)`, [owner.id, other.id]).catch(() => undefined);
  await closeDb();
  resetSeedCache();
});

describe("owner-only recipe delete", () => {
  test("rejects a non-owner and leaves the recipe in place", async () => {
    await sql(
      `insert into recipes (id, author_id, slug, title, description, cover_url, image_alt)
       values ('recipe_keep', $1, 'keep-this-recipe', 'Keep This Recipe', 'Stay.', '/images/roast-chicken.jpg', 'Keep')
       on conflict (id) do nothing`,
      [owner.id],
    );
    await assert.rejects(() => deleteRecipe(other, "keep-this-recipe"), (error: unknown) => {
      assert.ok(error instanceof HttpError);
      assert.equal(error.status, 403);
      return true;
    });
    assert.equal(await count("recipes", "id = $1", ["recipe_keep"]), 1);
  });

  test("lets the owner delete a recipe and cleans related records without breaking remixes", async () => {
    await sql(
      `insert into recipes (id, author_id, slug, title, description, cover_url, image_alt, root_id)
       values ('recipe_gone', $1, 'gone-recipe', 'Gone Recipe', 'Delete me.', '/images/roast-chicken.jpg', 'Gone', 'recipe_gone')`,
      [owner.id],
    );
    await sql(
      `insert into recipes (id, author_id, slug, title, description, cover_url, image_alt, forked_from_id, root_id)
       values ('recipe_remix_keep', $1, 'remix-keep', 'Remix Keep', 'Stay remixed.', '/images/pepper-chicken.jpg', 'Remix', 'recipe_gone', 'recipe_gone')`,
      [other.id],
    );
    await sql(`insert into ingredients (id, recipe_id, position, name) values ('ing_gone', 'recipe_gone', 1, 'salt')`);
    await sql(`insert into steps (id, recipe_id, position, body) values ('step_gone', 'recipe_gone', 1, 'Season.')`);
    await sql(`insert into step_clips (id, step_id, position, video_url) values ('clip_gone', 'step_gone', 1, '/media/roast-glide.mp4')`);
    await sql(`insert into recipe_tags (recipe_id, tag) values ('recipe_gone', 'test')`);
    await sql(
      `insert into gallery (id, target_type, target_id, position, url, kind, alt)
       values ('gal_gone', 'recipe', 'recipe_gone', 1, '/images/roast-chicken.jpg', 'image', 'Gone')`,
    );
    await sql(
      `insert into comments (id, author_id, target_type, target_id, body)
       values ('comment_gone', $1, 'recipe', 'recipe_gone', 'Looks good.')`,
      [other.id],
    );
    await sql(`insert into likes (user_id, target_type, target_id) values ($1, 'recipe', 'recipe_gone')`, [other.id]);
    await sql(`insert into bookmarks (user_id, target_type, target_id) values ($1, 'recipe', 'recipe_gone')`, [other.id]);
    await sql(`insert into reactions (user_id, target_type, target_id, emoji) values ($1, 'recipe', 'recipe_gone', 'fire')`, [other.id]);
    await sql(
      `insert into views (id, user_id, target_type, target_id, dwell_ms)
       values ('view_gone', $1, 'recipe', 'recipe_gone', 1200)`,
      [other.id],
    );
    await sql(
      `insert into reports (id, reporter_id, target_type, target_id, reason)
       values ('report_gone', $1, 'recipe', 'recipe_gone', 'spam')`,
      [other.id],
    );
    await sql(
      `insert into reports (id, reporter_id, target_type, target_id, reason)
       values ('report_comment_gone', $1, 'comment', 'comment_gone', 'spam')`,
      [owner.id],
    );
    await sql(`insert into hidden_for (user_id, target_type, target_id) values ($1, 'recipe', 'recipe_gone')`, [other.id]);
    await sql(`insert into hidden_for (user_id, target_type, target_id) values ($1, 'comment', 'comment_gone')`, [owner.id]);
    await sql(
      `insert into moderation_queue (id, target_type, target_id, reason)
       values ('mod_gone', 'recipe', 'recipe_gone', 'spam')`,
    );
    await sql(
      `insert into moderation_queue (id, target_type, target_id, reason)
       values ('mod_comment_gone', 'comment', 'comment_gone', 'spam')`,
    );
    await sql(`insert into recipe_tweaks (recipe_id, position, label) values ('recipe_gone', 1, 'Less salt')`);
    await sql(
      `insert into cook_events (id, user_id, recipe_id, completed_at, source, step_index)
       values ('cook_gone', $1, 'recipe_gone', now(), 'cook_mode', 0)`,
      [owner.id],
    );
    await sql(
      `insert into weekly_plans (id, user_id, week_start)
       values ('plan_gone', $1, '2026-12-27')
       on conflict (user_id, week_start) do nothing`,
      [owner.id],
    );
    const plan = await one<{ id: string }>(`select id from weekly_plans where user_id = $1 and week_start = '2026-12-27'`, [owner.id]);
    assert.ok(plan);
    await sql(
      `insert into weekly_plan_dinners (id, plan_id, user_id, recipe_id, slot, cook_event_id)
       values ('dinner_gone', $1, $2, 'recipe_gone', 1, 'cook_gone')`,
      [plan.id, owner.id],
    );
    await sql(
      `insert into challenge_entries (id, challenge_id, user_id, recipe_id)
       values ('entry_gone', 'challenge_citrus', $1, 'recipe_gone')`,
      [owner.id],
    );
    await sql(`insert into challenge_votes (entry_id, user_id) values ('entry_gone', $1)`, [other.id]);
    await sql(
      `insert into creator_claims (id, recipe_id, recipe_slug, source_url, claimant_name, claimant_email, kind)
       values ('claim_gone', 'recipe_gone', 'gone-recipe', 'https://example.test/gone', 'Pat', 'pat@example.test', 'claim')`,
    );
    await sql(
      `insert into notifications (id, user_id, actor_id, kind, href, message)
       values ('note_gone', $1, $2, 'like', '/recipes/gone-recipe', 'Someone liked Gone Recipe.')`,
      [owner.id, other.id],
    );
    await sql(`insert into conversations (id) values ('convo_gone')`);
    await sql(`insert into conversation_members (conversation_id, user_id) values ('convo_gone', $1), ('convo_gone', $2)`, [
      owner.id,
      other.id,
    ]);
    await sql(
      `insert into messages (id, conversation_id, sender_id, body, share_type, share_id)
       values ('msg_gone', 'convo_gone', $1, 'Try this.', 'recipe', 'recipe_gone')`,
      [other.id],
    );
    await sql(
      `insert into collection_items (collection_id, target_type, target_id)
       select id, 'recipe', 'recipe_gone' from collections where user_id = 'user_maya' limit 1`,
    );
    await sql(
      `insert into grocery_items (id, user_id, ingredient_name, normalized_name, source_recipe_ids, source_recipe_titles)
       values ('groc_gone', $1, 'salt', 'salt', $2::jsonb, $3::jsonb)`,
      [owner.id, JSON.stringify(["recipe_gone"]), JSON.stringify(["Gone Recipe"])],
    );
    await sql(
      `insert into grocery_items (id, user_id, ingredient_name, normalized_name, source_recipe_ids, source_recipe_titles)
       values ('groc_keep', $1, 'pepper', 'pepper', $2::jsonb, $3::jsonb)`,
      [owner.id, JSON.stringify(["recipe_gone", "recipe_keep"]), JSON.stringify(["Gone Recipe", "Keep This Recipe"])],
    );
    await sql(
      `insert into posts (id, author_id, recipe_id, photo_url, image_alt, notes)
       values ('post_of_gone', $1, 'recipe_gone', '/images/roast-chicken.jpg', 'Plate', 'Cooked it.')`,
      [other.id],
    );

    const result = await deleteRecipe(owner, "gone-recipe");
    assert.equal(result.ok, true);
    assert.equal(await count("recipes", "id = $1", ["recipe_gone"]), 0);
    assert.equal(await count("ingredients", "recipe_id = $1", ["recipe_gone"]), 0);
    assert.equal(await count("steps", "recipe_id = $1", ["recipe_gone"]), 0);
    assert.equal(await count("step_clips", "id = $1", ["clip_gone"]), 0);
    assert.equal(await count("gallery", "target_type = 'recipe' and target_id = $1", ["recipe_gone"]), 0);
    assert.equal(await count("comments", "target_type = 'recipe' and target_id = $1", ["recipe_gone"]), 0);
    assert.equal(await count("likes", "target_type = 'recipe' and target_id = $1", ["recipe_gone"]), 0);
    assert.equal(await count("bookmarks", "target_type = 'recipe' and target_id = $1", ["recipe_gone"]), 0);
    assert.equal(await count("reactions", "target_type = 'recipe' and target_id = $1", ["recipe_gone"]), 0);
    assert.equal(await count("views", "target_type = 'recipe' and target_id = $1", ["recipe_gone"]), 0);
    assert.equal(await count("reports", "target_type = 'recipe' and target_id = $1", ["recipe_gone"]), 0);
    assert.equal(await count("reports", "id = $1", ["report_comment_gone"]), 0);
    assert.equal(await count("hidden_for", "target_type = 'recipe' and target_id = $1", ["recipe_gone"]), 0);
    assert.equal(await count("moderation_queue", "target_id in ('recipe_gone', 'comment_gone')", []), 0);
    assert.equal(await count("recipe_tweaks", "recipe_id = $1", ["recipe_gone"]), 0);
    assert.equal(await count("recipe_tags", "recipe_id = $1", ["recipe_gone"]), 0);
    assert.equal(await count("cook_events", "recipe_id = $1", ["recipe_gone"]), 0);
    assert.equal(await count("weekly_plan_dinners", "recipe_id = $1", ["recipe_gone"]), 0);
    assert.equal(await count("challenge_entries", "recipe_id = $1", ["recipe_gone"]), 0);
    assert.equal(await count("challenge_votes", "entry_id = $1", ["entry_gone"]), 0);
    assert.equal(await count("collection_items", "target_type = 'recipe' and target_id = $1", ["recipe_gone"]), 0);
    assert.equal(await count("notifications", "id = $1", ["note_gone"]), 0);
    assert.equal(await count("grocery_items", "id = $1", ["groc_gone"]), 0);

    const claim = await one<{ recipe_id: string | null }>(`select recipe_id from creator_claims where id = 'claim_gone'`);
    assert.ok(claim);
    assert.equal(claim.recipe_id, null);

    const share = await one<{ share_id: string | null; body: string }>(`select share_id, body from messages where id = 'msg_gone'`);
    assert.ok(share);
    assert.equal(share.share_id, null);
    assert.equal(share.body, "Try this.");

    const keptGrocery = await one<{ source_recipe_ids: unknown }>(`select source_recipe_ids from grocery_items where id = 'groc_keep'`);
    assert.ok(keptGrocery);
    const remaining = Array.isArray(keptGrocery.source_recipe_ids)
      ? keptGrocery.source_recipe_ids
      : JSON.parse(String(keptGrocery.source_recipe_ids));
    assert.deepEqual(remaining, ["recipe_keep"]);

    const remix = await one<{ forked_from_id: string | null; root_id: string | null }>(
      `select forked_from_id, root_id from recipes where id = 'recipe_remix_keep'`,
    );
    assert.ok(remix);
    assert.equal(remix.forked_from_id, null);
    assert.equal(remix.root_id, null);

    const plate = await one<{ recipe_id: string | null }>(`select recipe_id from posts where id = 'post_of_gone'`);
    assert.ok(plate);
    assert.equal(plate.recipe_id, null);
  });
});

describe("owner-only post delete", () => {
  test("rejects a non-owner and leaves the plate in place", async () => {
    await sql(
      `insert into posts (id, author_id, photo_url, image_alt, notes)
       values ('post_keep', $1, '/images/roast-chicken.jpg', 'Keep plate', 'Stay.')
       on conflict (id) do nothing`,
      [owner.id],
    );
    await assert.rejects(() => deletePost(other, "post_keep"), (error: unknown) => {
      assert.ok(error instanceof HttpError);
      assert.equal(error.status, 403);
      return true;
    });
    assert.equal(await count("posts", "id = $1", ["post_keep"]), 1);
  });

  test("lets the owner delete a plate and cleans related records", async () => {
    await sql(
      `insert into posts (id, author_id, photo_url, image_alt, notes)
       values ('post_gone', $1, '/images/plated-salmon.jpg', 'Gone plate', 'Delete me.')`,
      [owner.id],
    );
    await sql(
      `insert into gallery (id, target_type, target_id, position, url, kind, alt)
       values ('gal_post_gone', 'post', 'post_gone', 1, '/images/plated-salmon.jpg', 'image', 'Gone plate')`,
    );
    await sql(
      `insert into comments (id, author_id, target_type, target_id, body)
       values ('comment_post_gone', $1, 'post', 'post_gone', 'Beautiful.')`,
      [other.id],
    );
    await sql(`insert into likes (user_id, target_type, target_id) values ($1, 'post', 'post_gone')`, [other.id]);
    await sql(`insert into bookmarks (user_id, target_type, target_id) values ($1, 'post', 'post_gone')`, [other.id]);
    await sql(
      `insert into collection_items (collection_id, target_type, target_id)
       select id, 'post', 'post_gone' from collections where user_id = 'user_maya' limit 1`,
    );

    const result = await deletePost(owner, "post_gone");
    assert.equal(result.ok, true);
    assert.equal(await count("posts", "id = $1", ["post_gone"]), 0);
    assert.equal(await count("gallery", "target_type = 'post' and target_id = $1", ["post_gone"]), 0);
    assert.equal(await count("comments", "target_type = 'post' and target_id = $1", ["post_gone"]), 0);
    assert.equal(await count("likes", "target_type = 'post' and target_id = $1", ["post_gone"]), 0);
    assert.equal(await count("bookmarks", "target_type = 'post' and target_id = $1", ["post_gone"]), 0);
    assert.equal(await count("collection_items", "target_type = 'post' and target_id = $1", ["post_gone"]), 0);
  });

  test("returns 404 when the plate is already gone", async () => {
    await assert.rejects(() => deletePost(owner, "post_gone"), (error: unknown) => {
      assert.ok(error instanceof HttpError);
      assert.equal(error.status, 404);
      return true;
    });
  });
});

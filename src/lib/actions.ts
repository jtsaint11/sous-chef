import { randomBytes } from "node:crypto";
import { one, sql, transaction, type Querier } from "./db";
import { awardXp } from "./progress";
import { prepareDb } from "./auth";
import { HttpError } from "./http";
import { asNum } from "./format";
import { clampFocal } from "./focal";
import type { SessionUser } from "./types";
import { withQuickMealTag } from "./cook-time";
import { enqueueModeration, hideForUser, rejectObviousSpam, scanContent } from "./moderation";
import { recipeReadable } from "./visibility";
import { markRecipeCookedThisWeek } from "./weekly-plan";
import { deletePost, deleteRecipe } from "./content-delete";

type Body = Record<string, unknown>;

function text(value: unknown, max: number) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, max);
}

function required(value: unknown, max: number, message: string) {
  const cleaned = text(value, max);
  if (!cleaned) throw new HttpError(400, message);
  return cleaned;
}

async function blockedEither(a: string, b: string) {
  if (!a || a === b) return false;
  const row = await one(
    `select 1 as ok from blocks
     where (blocker_id = $1 and blocked_id = $2) or (blocker_id = $2 and blocked_id = $1)`,
    [a, b],
  );
  return Boolean(row);
}

async function notify(userId: string, actor: SessionUser, kind: string, href: string, message: string) {
  if (!userId || userId === actor.id) return;
  if (await blockedEither(actor.id, userId)) return;
  await sql(
    `insert into notifications (id, user_id, actor_id, kind, href, message) values ($1,$2,$3,$4,$5,$6)`,
    [crypto.randomUUID(), userId, actor.id, kind, href, message],
  );
}

async function prepareSteps(steps: Body[]) {
  const prepared = [];
  for (const step of steps) {
    prepared.push({
      title: text(step.title, 120),
      note: text(step.note, 1200),
      body: required(step.body, 4000, "Every step needs instructions."),
      timer:
        step.timerSeconds == null || step.timerSeconds === ""
          ? null
          : numberIn(step.timerSeconds, 0, 86_400, "That timer is too long."),
      clips: await stepClips(step),
      videoUrl: null as string | null,
    });
    const last = prepared[prepared.length - 1];
    last.videoUrl = last.clips[0]?.url ?? null;
  }
  return prepared;
}

async function stepClips(step: Body) {
  const raw = Array.isArray(step.clips) ? step.clips : step.videoUrl ? [step.videoUrl] : [];
  const clips: { url: string; kind: "image" | "video"; focalX: number; focalY: number }[] = [];
  for (const item of raw.slice(0, 8)) {
    const source = typeof item === "string" ? item : ((item as Body)?.url ?? (item as Body)?.videoUrl);
    const clip = await stepMedia(source);
    if (clip && !clips.some((saved) => saved.url === clip.url)) {
      const body = typeof item === "object" && item ? (item as Body) : null;
      clips.push({
        ...clip,
        focalX: clampFocal(body?.focalX ?? body?.focal_x),
        focalY: clampFocal(body?.focalY ?? body?.focal_y),
      });
    }
  }
  return clips;
}

async function stepMedia(value: unknown) {
  const url = text(value, 120);
  if (!url) return null;
  const known = mediaUrl(url);
  if (!known) throw new HttpError(400, "That step photo or clip isn't available.");
  if (known.kind === "file") {
    const id = known.url.slice("/api/media/".length);
    const row = await one<{ mime: string }>(`select mime from media where id = $1`, [id]);
    if (!row) throw new HttpError(400, "Upload that step photo or clip again.");
    return { url: known.url, kind: row.mime.startsWith("video/") ? "video" as const : "image" as const };
  }
  return { url: known.url, kind: known.kind };
}

async function insertClips(
  q: Querier,
  stepId: string,
  clips: { url: string; kind: "image" | "video"; focalX: number; focalY: number }[],
) {
  for (let i = 0; i < clips.length; i++) {
    await q(`insert into step_clips (id, step_id, position, video_url, kind, focal_x, focal_y) values ($1,$2,$3,$4,$5,$6,$7)`, [
      crypto.randomUUID(),
      stepId,
      i + 1,
      clips[i].url,
      clips[i].kind,
      clips[i].focalX,
      clips[i].focalY,
    ]);
  }
}

function mediaUrl(value: string) {
  if (/^\/api\/media\/med_[a-f0-9]{32}$/.test(value)) return { url: value, kind: "file" as const };
  if (/^\/images\/[a-z0-9-]+\.jpg$/.test(value)) return { url: value, kind: "image" as const };
  if (/^\/media\/[a-z0-9-]+\.mp4$/.test(value)) return { url: value, kind: "video" as const };
  return null;
}

function slugify(title: string) {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return base || "recipe";
}

async function targetInfo(type: string, id: string) {
  if (type === "recipe") {
    const row = await one<Record<string, unknown>>(
      `select id, author_id, slug, title from recipes where id = $1`,
      [id],
    );
    if (!row) return null;
    return {
      ownerId: String(row.author_id),
      href: `/recipes/${row.slug}`,
      label: String(row.title),
    };
  }
  if (type === "post") {
    const row = await one<Record<string, unknown>>(
      `select p.id, p.author_id, coalesce(r.title, 'a dish') as title
       from posts p left join recipes r on r.id = p.recipe_id
       where p.id = $1`,
      [id],
    );
    if (!row) return null;
    return {
      ownerId: String(row.author_id),
      href: `/p/${row.id}`,
      label: String(row.title),
    };
  }
  return null;
}

export async function performAction(user: SessionUser, body: Body) {
  await prepareDb();
  const type = body.type;
  if (type === "follow") return follow(user, required(body.username, 20, "Choose a cook."));
  if (type === "unfollow") return unfollow(user, required(body.username, 20, "Choose a cook."));
  if (type === "like") return setLike(user, body, true);
  if (type === "unlike") return setLike(user, body, false);
  if (type === "comment") return comment(user, body);
  if (type === "report") return report(user, body);
  if (type === "block") return block(user, required(body.username, 20, "Choose a cook."), true);
  if (type === "unblock") return block(user, required(body.username, 20, "Choose a cook."), false);
  if (type === "createRecipe") return createRecipe(user, body);
  if (type === "updateRecipe") return updateRecipe(user, body);
  if (type === "deleteRecipe") return deleteRecipe(user, required(body.slug ?? body.id, 80, "That recipe is missing."));
  if (type === "createPost") return createPost(user, body);
  if (type === "deletePost") return deletePost(user, required(body.id, 80, "That plate is missing."));
  if (type === "enterChallenge") return enterChallenge(user, body);
  if (type === "vote") return vote(user, required(body.entryId, 80, "Pick an entry."), true);
  if (type === "unvote") return vote(user, required(body.entryId, 80, "Pick an entry."), false);
  if (type === "markRead") {
    await sql(`update notifications set read_at = now() where user_id = $1 and read_at is null`, [user.id]);
    return { ok: true };
  }
  if (type === "react") return react(user, body);
  if (type === "bookmark") return bookmark(user, body, true);
  if (type === "unbookmark") return bookmark(user, body, false);
  if (type === "seeStory") return seeStory(user, required(body.username, 20, "Choose a cook."));
  if (type === "startCook") return startCook(user, required(body.recipeId, 80, "Missing the recipe."), text(body.source, 40) || "cook_mode");
  if (type === "progressCook") return progressCook(user, required(body.recipeId, 80, "Missing the recipe."), body.stepIndex);
  if (type === "finishCook") return finishCook(user, required(body.recipeId, 80, "Missing the recipe."), text(body.source, 40) || "cook_mode");
  if (type === "markCooked") return markCooked(user, body);
  if (type === "setRecipeVisibility") return setRecipeVisibility(user, body);
  if (type === "view") return recordView(user, body);
  if (type === "createCollection") return createCollection(user, required(body.name, 40, "Name the collection."));
  if (type === "renameCollection") return renameCollection(user, body);
  if (type === "deleteCollection") return deleteCollection(user, required(body.id, 80, "Choose a collection."));
  if (type === "setCollections") return setCollections(user, body);
  if (type === "saveNote") return saveNote(user, body);
  if (type === "send") return sendTo(user, body);
  if (type === "markThread") return markThread(user, required(body.conversationId, 80, "Choose a conversation."));
  if (type === "updateProfile") return updateProfile(user, body);
  throw new HttpError(400, "Unknown action.");
}

async function updateProfile(user: SessionUser, body: Body) {
  const displayName = text(body.displayName, 60).replace(/\s+/g, " ");
  const bio = typeof body.bio === "string" ? body.bio.trim() : "";
  if (displayName.length < 2 || displayName.length > 60) throw new HttpError(400, "Add a name people will recognize.");
  if (bio.length > 280) throw new HttpError(400, "Keep the bio under 280 characters.");
  await sql(`update users set display_name = $2, bio = $3 where id = $1`, [user.id, displayName, bio]);
  if ("coverUrl" in body) {
    const next = body.coverUrl;
    if (next == null || next === "") {
      await sql(`delete from covers where user_id = $1`, [user.id]);
      await sql(`update users set cover_url = null where id = $1`, [user.id]);
    } else if (typeof next === "string" && next.startsWith(`/api/cover/${encodeURIComponent(user.id)}`)) {
      const owned = await one(`select 1 as ok from covers where user_id = $1`, [user.id]);
      if (!owned) throw new HttpError(400, "Upload a header photo first.");
      await sql(`update users set cover_url = $2 where id = $1`, [user.id, next.slice(0, 180)]);
    } else {
      throw new HttpError(400, "That header photo isn't available.");
    }
  }
  return { ok: true };
}

async function userByUsername(username: string) {
  if (!/^[a-z0-9_]{3,20}$/.test(username)) throw new HttpError(404, "That cook isn't here.");
  const row = await one<Record<string, unknown>>(
    `select id, username, display_name from users where username = $1`,
    [username],
  );
  if (!row) throw new HttpError(404, "That cook isn't here.");
  return { id: String(row.id), username: String(row.username), displayName: String(row.display_name) };
}

async function follow(user: SessionUser, username: string) {
  const other = await userByUsername(username);
  if (other.id === user.id) throw new HttpError(400, "You can't follow yourself.");
  if (await blockedEither(user.id, other.id)) throw new HttpError(403, "You can't follow this cook.");
  const inserted = await sql(
    `insert into follows (follower_id, following_id) values ($1,$2) on conflict do nothing returning follower_id`,
    [user.id, other.id],
  );
  if (inserted.length) {
    await notify(other.id, user, "follow", `/u/${user.username}`, `${user.displayName} started following you.`);
  }
  return { ok: true };
}

async function unfollow(user: SessionUser, username: string) {
  const other = await userByUsername(username);
  await sql(`delete from follows where follower_id = $1 and following_id = $2`, [user.id, other.id]);
  return { ok: true };
}

async function setLike(user: SessionUser, body: Body, on: boolean) {
  const targetType = body.targetType === "recipe" || body.targetType === "post" ? body.targetType : "";
  const targetId = required(body.targetId, 80, "Missing the thing you're liking.");
  if (!targetType) throw new HttpError(400, "That can't be liked.");
  const target = await targetInfo(targetType, targetId);
  if (!target) throw new HttpError(404, "That's no longer here.");
  if (await blockedEither(user.id, target.ownerId)) throw new HttpError(403, "You can't interact with this cook.");
  if (on) {
    const inserted = await sql(
      `insert into likes (user_id, target_type, target_id) values ($1,$2,$3) on conflict do nothing returning user_id`,
      [user.id, targetType, targetId],
    );
    if (inserted.length) {
      await notify(
        target.ownerId,
        user,
        "like",
        target.href,
        `${user.displayName} liked ${target.label}.`,
      );
    }
  } else {
    await sql(`delete from likes where user_id = $1 and target_type = $2 and target_id = $3`, [
      user.id,
      targetType,
      targetId,
    ]);
  }
  return { ok: true };
}

async function comment(user: SessionUser, body: Body) {
  const targetType = body.targetType === "recipe" || body.targetType === "post" ? body.targetType : "";
  const targetId = required(body.targetId, 80, "Missing the conversation.");
  const message = required(body.body, 500, "Write a comment first.");
  if (!targetType) throw new HttpError(400, "That can't be commented on.");
  const target = await targetInfo(targetType, targetId);
  if (!target) throw new HttpError(404, "That's no longer here.");
  if (await blockedEither(user.id, target.ownerId)) throw new HttpError(403, "You can't interact with this cook.");
  rejectObviousSpam(message);
  const scan = scanContent(message);
  const count = await one<{ n: number }>(
    `select count(*)::int as n from comments where author_id = $1 and target_type = $2 and target_id = $3`,
    [user.id, targetType, targetId],
  );
  if (asNum(count?.n) >= 30) throw new HttpError(400, "That's enough on this one for now.");
  const id = crypto.randomUUID();
  await sql(
    `insert into comments (id, author_id, target_type, target_id, body) values ($1,$2,$3,$4,$5)`,
    [id, user.id, targetType, targetId, message],
  );
  if (scan) await enqueueModeration("comment", id, scan);
  await notify(
    target.ownerId,
    user,
    "comment",
    target.href,
    `${user.displayName} commented on ${target.label}.`,
  );
  return { ok: true, id };
}

const REPORT_REASONS = new Set(["spam", "harassment", "misleading", "attribution", "copyright", "unsafe", "inappropriate", "other"]);

async function report(user: SessionUser, body: Body) {
  const targetType = body.targetType === "recipe" || body.targetType === "post" || body.targetType === "comment" || body.targetType === "user" ? body.targetType : "";
  const targetId = required(body.targetId, 80, "Missing the report.");
  const reason = text(body.reason, 40);
  const details = text(body.details, 500);
  if (!targetType || !REPORT_REASONS.has(reason)) throw new HttpError(400, "Choose a reason.");
  let hideId = targetId;
  if (targetType === "user") {
    const other = await userByUsername(targetId);
    if (other.id === user.id) throw new HttpError(400, "You can't report yourself.");
    hideId = other.id;
  } else if (targetType === "comment") {
    const row = await one<{ author_id: string }>(`select author_id from comments where id = $1`, [targetId]);
    if (!row) throw new HttpError(404, "That comment is gone.");
    if (row.author_id === user.id) throw new HttpError(400, "You can't report your own comment.");
  } else {
    const target = await targetInfo(targetType, targetId);
    if (!target) throw new HttpError(404, "That's no longer here.");
    if (target.ownerId === user.id) throw new HttpError(400, "You can't report your own post.");
  }
  await sql(
    `insert into reports (id, reporter_id, target_type, target_id, reason, details)
     values ($1,$2,$3,$4,$5,$6)
     on conflict (reporter_id, target_type, target_id) do nothing`,
    [crypto.randomUUID(), user.id, targetType, targetId, reason, details],
  );
  await hideForUser(user.id, targetType, hideId);
  return { ok: true };
}

async function block(user: SessionUser, username: string, on: boolean) {
  const other = await userByUsername(username);
  if (other.id === user.id) throw new HttpError(400, "You can't block yourself.");
  if (on) {
    await sql(
      `insert into blocks (blocker_id, blocked_id) values ($1,$2) on conflict do nothing`,
      [user.id, other.id],
    );
    await sql(
      `delete from follows
       where (follower_id = $1 and following_id = $2) or (follower_id = $2 and following_id = $1)`,
      [user.id, other.id],
    );
  } else {
    await sql(`delete from blocks where blocker_id = $1 and blocked_id = $2`, [user.id, other.id]);
  }
  return { ok: true };
}

async function createRecipe(user: SessionUser, body: Body) {
  const count = await one<{ n: number }>(`select count(*)::int as n from recipes where author_id = $1`, [user.id]);
  if (asNum(count?.n) >= 80) throw new HttpError(400, "You've published a lot of recipes. That's enough for this beta.");
  const title = required(body.title, 100, "Give the recipe a title.");
  if (title.length < 3) throw new HttpError(400, "Give the recipe a title.");
  const description = text(body.description, 2000);
  const originalRecipe = body.originalRecipe === true;
  const imported = originalRecipe ? false : body.imported === true || Boolean(text(body.sourceUrl, 400));
  const visibility = originalRecipe
    ? body.visibility === "private"
      ? "private"
      : "public"
    : imported
      ? body.visibility === "public"
        ? "public"
        : "private"
      : body.visibility === "private"
        ? "private"
        : "public";
  if (body.aiParsed === true && body.quantitiesConfirmed !== true) {
    throw new HttpError(400, "Confirm the quantities before saving.");
  }
  const slides = await slidesFrom(user.id, body);
  const cover = slides[0]?.url ?? "";
  if (!cover && visibility !== "private") throw new HttpError(400, "Add a photo or a video.");
  const prep = numberIn(body.prepMinutes, 0, 1440, "Prep time looks off.");
  const cook = numberIn(body.cookMinutes, 0, 1440, "Cook time looks off.");
  const servings = numberIn(body.servings, 1, 50, "Servings should be between 1 and 50.");
  const difficulty = body.difficulty === "medium" || body.difficulty === "chef" ? body.difficulty : "easy";
  const ingredients = listOf(body.ingredients, 60, "Add at least one ingredient.");
  const steps = listOf(body.steps, 40, "Add at least one step.");
  const tags = withQuickMealTag(cleanTags(body.tags), prep, cook);
  if (body.enterChallenge === true && visibility === "public" && !tags.includes("florida citrus") && tags.length < 8) tags.push("florida citrus");
  const sourceUrl = text(body.sourceUrl, 400);
  const sourceCreatorName = text(body.sourceCreatorName, 80);
  const sourcePlatform = text(body.sourcePlatform, 40);
  rejectObviousSpam(`${title} ${description}`);
  let forkedFrom: string | null = null;
  let rootId: string | null = null;
  let parentAuthor = "";
  let parentTitle = "";
  let rootAuthor = "";
  let parent: Record<string, unknown> | null = null;
  if (body.forkedFromId) {
    const parentId = required(body.forkedFromId, 80, "That remix source is missing.");
    parent = await one<Record<string, unknown>>(
      `select id, author_id, title, root_id, prep_minutes, cook_minutes, source_url, source_creator_name, source_platform, visibility from recipes where id = $1`,
      [parentId],
    );
    if (!parent) throw new HttpError(404, "The original recipe is gone.");
    if (parent.visibility === "private" && String(parent.author_id) !== user.id) {
      throw new HttpError(404, "The original recipe is gone.");
    }
    if (await blockedEither(user.id, String(parent.author_id))) {
      throw new HttpError(403, "You can't remix this cook.");
    }
    forkedFrom = String(parent.id);
    rootId = String(parent.root_id || parent.id);
    parentAuthor = String(parent.author_id);
    parentTitle = String(parent.title);
    if (rootId !== forkedFrom) {
      const root = await one<{ author_id: string }>(`select author_id from recipes where id = $1`, [rootId]);
      rootAuthor = root?.author_id ?? "";
    }
  }
  let slug = slugify(title);
  const taken = await one(`select 1 as ok from recipes where slug = $1`, [slug]);
  if (taken) slug = `${slug}-${randomBytes(2).toString("hex")}`;
  const id = crypto.randomUUID();
  const preparedIngredients = ingredients.map((item) => ({
    name: required(item.name, 160, "Every ingredient needs a name."),
    amount: text(item.amount, 40),
    unit: text(item.unit, 24),
    note: text(item.note, 240),
    group: text(item.group ?? item.group_name, 80),
  }));
  const preparedSteps = await prepareSteps(steps);
  const inheritedUrl = sourceUrl || (parent?.source_url ? String(parent.source_url) : "");
  const inheritedCreator = sourceCreatorName || (parent?.source_creator_name ? String(parent.source_creator_name) : "");
  const inheritedPlatform = sourcePlatform || (parent?.source_platform ? String(parent.source_platform) : "");
  await transaction(async (q) => {
    await q(
      `insert into recipes (id, author_id, slug, title, description, cover_url, image_alt, prep_minutes, cook_minutes, servings, difficulty, forked_from_id, root_id, visibility, imported, source_url, source_creator_name, source_platform)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)`,
      [id, user.id, slug, title, description, cover, title, prep, cook, servings, difficulty, forkedFrom, rootId, visibility, imported, inheritedUrl, inheritedCreator, inheritedPlatform],
    );
    for (let i = 0; i < preparedIngredients.length; i++) {
      const item = preparedIngredients[i];
      await q(
        `insert into ingredients (id, recipe_id, position, amount, unit, name, note, group_name) values ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [crypto.randomUUID(), id, i + 1, item.amount, item.unit, item.name, item.note, item.group],
      );
    }
    for (let i = 0; i < preparedSteps.length; i++) {
      const step = preparedSteps[i];
      const stepId = crypto.randomUUID();
      await q(
        `insert into steps (id, recipe_id, position, body, timer_seconds, video_url, title, note) values ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [stepId, id, i + 1, step.body, step.timer, step.videoUrl, step.title, step.note],
      );
      await insertClips(q, stepId, step.clips);
    }
    for (const tag of tags) {
      await q(`insert into recipe_tags (recipe_id, tag) values ($1,$2) on conflict do nothing`, [id, tag]);
    }
    if (!rootId) await q(`update recipes set root_id = id where id = $1`, [id]);
    for (let i = 0; i < slides.length; i += 1) {
      const slide = slides[i];
      await q(
        `insert into gallery (id, target_type, target_id, position, url, kind, alt) values ($1,'recipe',$2,$3,$4,$5,$6)`,
        [crypto.randomUUID(), id, i + 1, slide.url, slide.kind, title],
      );
    }
    const labels = tweakLabels(body.tweaks, parent, prep, cook);
    for (let i = 0; i < labels.length; i++) {
      await q(`insert into recipe_tweaks (recipe_id, position, label) values ($1,$2,$3)`, [id, i + 1, labels[i]]);
    }
  });
  const scan = scanContent(`${title} ${description} ${preparedSteps.map((step) => step.body).join(" ")}`);
  if (scan) await enqueueModeration("recipe", id, scan);
  if (parentAuthor) {
    await notify(parentAuthor, user, "remix", `/recipes/${slug}`, `${user.displayName} remixed your ${parentTitle}.`);
  }
  if (rootAuthor && rootAuthor !== parentAuthor) {
    await notify(
      rootAuthor,
      user,
      "remix",
      `/recipes/${slug}`,
      `${user.displayName} published a remix in your recipe's lineage.`,
    );
  }
  const reward = forkedFrom
    ? await awardXp(user.id, "remix", 40, `remix:${id}`, true)
    : await awardXp(user.id, "recipe", 20, `recipe:${id}`);
  if (body.enterChallenge === true) {
    try {
      const entered = await enterChallenge(user, { kind: "recipe", id });
      return { ...reward, ...entered, ok: true, slug, id, celebrate: true as const };
    } catch {
      // The recipe is already saved. A closed or duplicate challenge entry should not undo it.
    }
  }
  return { ok: true, slug, id, ...reward };
}

async function updateRecipe(user: SessionUser, body: Body) {
  const slug = required(body.slug, 80, "That recipe is missing.");
  const existing = await one<{ id: string; author_id: string; visibility: string }>(`select id, author_id, visibility from recipes where slug = $1`, [slug]);
  if (!existing) throw new HttpError(404, "That recipe is gone.");
  if (existing.author_id !== user.id) throw new HttpError(403, "Only the author can edit this recipe.");
  const title = required(body.title, 100, "Give the recipe a title.");
  if (title.length < 3) throw new HttpError(400, "Give the recipe a title.");
  const description = text(body.description, 2000);
  const visibility = body.visibility === "private" || body.visibility === "public" ? body.visibility : existing.visibility === "private" ? "private" : "public";
  const slides = await slidesFrom(user.id, body);
  const cover = slides[0]?.url ?? "";
  if (!cover && visibility !== "private") throw new HttpError(400, "Add a photo or a video.");
  const prep = numberIn(body.prepMinutes, 0, 1440, "Prep time looks off.");
  const cook = numberIn(body.cookMinutes, 0, 1440, "Cook time looks off.");
  const servings = numberIn(body.servings, 1, 50, "Servings should be between 1 and 50.");
  const difficulty = body.difficulty === "medium" || body.difficulty === "chef" ? body.difficulty : "easy";
  const ingredients = listOf(body.ingredients, 60, "Add at least one ingredient.");
  const steps = listOf(body.steps, 40, "Add at least one step.");
  const tags = withQuickMealTag(cleanTags(body.tags), prep, cook);
  const preparedIngredients = ingredients.map((item) => ({
    name: required(item.name, 160, "Every ingredient needs a name."),
    amount: text(item.amount, 40),
    unit: text(item.unit, 24),
    note: text(item.note, 240),
    group: text(item.group ?? item.group_name, 80),
  }));
  const preparedSteps = await prepareSteps(steps);
  const id = existing.id;
  await transaction(async (q) => {
    await q(
      `update recipes
       set title = $2, description = $3, cover_url = $4, image_alt = $5, prep_minutes = $6, cook_minutes = $7, servings = $8, difficulty = $9, visibility = $11
       where id = $1 and author_id = $10`,
      [id, title, description, cover, title, prep, cook, servings, difficulty, user.id, visibility],
    );
    await q(`delete from ingredients where recipe_id = $1`, [id]);
    await q(`delete from steps where recipe_id = $1`, [id]);
    await q(`delete from recipe_tags where recipe_id = $1`, [id]);
    await q(`delete from gallery where target_type = 'recipe' and target_id = $1`, [id]);
    for (let i = 0; i < preparedIngredients.length; i++) {
      const item = preparedIngredients[i];
      await q(
        `insert into ingredients (id, recipe_id, position, amount, unit, name, note, group_name) values ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [crypto.randomUUID(), id, i + 1, item.amount, item.unit, item.name, item.note, item.group],
      );
    }
    for (let i = 0; i < preparedSteps.length; i++) {
      const step = preparedSteps[i];
      const stepId = crypto.randomUUID();
      await q(
        `insert into steps (id, recipe_id, position, body, timer_seconds, video_url, title, note) values ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [stepId, id, i + 1, step.body, step.timer, step.videoUrl, step.title, step.note],
      );
      await insertClips(q, stepId, step.clips);
    }
    for (const tag of tags) {
      await q(`insert into recipe_tags (recipe_id, tag) values ($1,$2)`, [id, tag]);
    }
    for (let i = 0; i < slides.length; i += 1) {
      const slide = slides[i];
      await q(
        `insert into gallery (id, target_type, target_id, position, url, kind, alt) values ($1,'recipe',$2,$3,$4,$5,$6)`,
        [crypto.randomUUID(), id, i + 1, slide.url, slide.kind, title],
      );
    }
  });
  return { ok: true, slug, id };
}

function tweakLabels(raw: unknown, parent: Record<string, unknown> | null, prep: number, cook: number) {
  const labels: string[] = [];
  if (parent) {
    const delta = asNum(parent.prep_minutes) + asNum(parent.cook_minutes) - (prep + cook);
    if (delta >= 10) labels.push(`${delta}m faster`);
  }
  const source = Array.isArray(raw) ? raw.join(",") : typeof raw === "string" ? raw : "";
  for (const bit of source.split(",")) {
    const label = bit.trim().slice(0, 32);
    if (!label || labels.includes(label)) continue;
    labels.push(label);
    if (labels.length >= 3) break;
  }
  return labels;
}

function numberIn(value: unknown, min: number, max: number, message: string) {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  if (!Number.isFinite(n)) throw new HttpError(400, message);
  const rounded = Math.round(n);
  if (rounded < min || rounded > max) throw new HttpError(400, message);
  return rounded;
}

function listOf(value: unknown, max: number, emptyMessage: string) {
  if (!Array.isArray(value) || value.length === 0) throw new HttpError(400, emptyMessage);
  if (value.length > max) throw new HttpError(400, "That's more than this kitchen can hold.");
  return value.filter((item): item is Body => !!item && typeof item === "object");
}

function cleanTags(value: unknown) {
  const raw = Array.isArray(value) ? value : typeof value === "string" ? value.split(",") : [];
  const tags: string[] = [];
  for (const item of raw) {
    const tag = text(item, 24).toLowerCase();
    if (!tag) continue;
    if (!/^[a-z0-9][a-z0-9 -]{0,22}$/.test(tag)) continue;
    if (!tags.includes(tag)) tags.push(tag);
    if (tags.length >= 8) break;
  }
  return tags;
}

async function createPost(user: SessionUser, body: Body) {
  const count = await one<{ n: number }>(`select count(*)::int as n from posts where author_id = $1`, [user.id]);
  if (asNum(count?.n) >= 120) throw new HttpError(400, "You've shared a lot of dishes. That's enough for this beta.");
  const total = await one<{ n: number }>("select count(*)::int as n from posts");
  if (asNum(total?.n) >= 800) throw new HttpError(400, "The feed is full for this beta.");
  const recipeId = required(body.recipeId, 80, "Choose the recipe you cooked.");
  const slides = await slidesFrom(user.id, body);
  const photo = slides.find((slide) => slide.kind === "image")?.url ?? slides[0]?.url;
  if (!photo) throw new HttpError(400, "Add a photo or a video of what you cooked.");
  const notes = text(body.notes, 1000);
  const recipe = await one<Record<string, unknown>>(
    `select id, author_id, slug, title, visibility from recipes where id = $1`,
    [recipeId],
  );
  if (!recipe) throw new HttpError(404, "That recipe is gone.");
  if (recipe.visibility === "private" && String(recipe.author_id) !== user.id) {
    throw new HttpError(404, "That recipe is gone.");
  }
  if (await blockedEither(user.id, String(recipe.author_id))) {
    throw new HttpError(403, "You can't cook from this cook right now.");
  }
  const id = crypto.randomUUID();
  await transaction(async (q) => {
    await q(
      `insert into posts (id, author_id, recipe_id, photo_url, image_alt, notes) values ($1,$2,$3,$4,$5,$6)`,
      [id, user.id, recipe.id, photo, `Photo of ${recipe.title}`, notes],
    );
    for (let i = 0; i < slides.length; i += 1) {
      const slide = slides[i];
      await q(
        `insert into gallery (id, target_type, target_id, position, url, kind, alt) values ($1,'post',$2,$3,$4,$5,$6)`,
        [crypto.randomUUID(), id, i + 1, slide.url, slide.kind, String(recipe.title)],
      );
    }
  });
  await notify(
    String(recipe.author_id),
    user,
    "cooked",
    `/p/${id}`,
    `${user.displayName} cooked your ${recipe.title}.`,
  );
  const reward = await awardXp(user.id, "plate", 25, `plate:${id}`);
  await markRecipeCookedThisWeek(user.id, String(recipe.id)).catch(() => undefined);
  return { ok: true, id, ...reward };
}

async function currentChallenge() {
  const row = await one<Record<string, unknown>>(
    `select id, title, ends_at from challenges where is_current order by starts_at desc limit 1`,
  );
  if (!row) throw new HttpError(404, "There's no challenge this week.");
  if (new Date(String(row.ends_at)).getTime() <= Date.now()) {
    throw new HttpError(400, "Voting for this challenge has closed.");
  }
  return row;
}

async function enterChallenge(user: SessionUser, body: Body) {
  const challenge = await currentChallenge();
  const kind = body.kind === "recipe" || body.kind === "post" ? body.kind : "";
  const id = required(body.id, 80, "Choose a dish or recipe.");
  if (!kind) throw new HttpError(400, "Choose a dish or recipe.");
  if (kind === "recipe") {
    const recipe = await one<{ author_id: string }>(`select author_id from recipes where id = $1`, [id]);
    if (!recipe || recipe.author_id !== user.id) throw new HttpError(403, "You can only submit your own recipe.");
    await sql(
      `insert into challenge_entries (id, challenge_id, user_id, recipe_id) values ($1,$2,$3,$4)`,
      [crypto.randomUUID(), challenge.id, user.id, id],
    ).catch((error: unknown) => {
      if (isUnique(error)) throw new HttpError(400, "That's already in the challenge.");
      throw error;
    });
  } else {
    const post = await one<{ author_id: string }>(`select author_id from posts where id = $1`, [id]);
    if (!post || post.author_id !== user.id) throw new HttpError(403, "You can only submit your own dish.");
    await sql(
      `insert into challenge_entries (id, challenge_id, user_id, post_id) values ($1,$2,$3,$4)`,
      [crypto.randomUUID(), challenge.id, user.id, id],
    ).catch((error: unknown) => {
      if (isUnique(error)) throw new HttpError(400, "That's already in the challenge.");
      throw error;
    });
  }
  const reward = await awardXp(user.id, "challenge", 30, `challenge:${id}`, true);
  return { ok: true, ...reward };
}

async function vote(user: SessionUser, entryId: string, on: boolean) {
  await currentChallenge();
  const entry = await one<{ user_id: string }>(
    `select user_id from challenge_entries where id = $1`,
    [entryId],
  );
  if (!entry) throw new HttpError(404, "That entry is gone.");
  if (entry.user_id === user.id) throw new HttpError(400, "You can't vote for your own dish.");
  if (await blockedEither(user.id, entry.user_id)) throw new HttpError(403, "You can't vote on this cook.");
  if (on) {
    const inserted = await sql(
      `insert into challenge_votes (entry_id, user_id) values ($1,$2) on conflict do nothing returning entry_id`,
      [entryId, user.id],
    );
    if (!inserted.length) return { ok: true };
    const reward = await awardXp(user.id, "vote", 10, `vote:${entryId}`);
    return { ok: true, ...reward };
  }
  await sql(`delete from challenge_votes where entry_id = $1 and user_id = $2`, [entryId, user.id]);
  return { ok: true };
}

const EMOJI = new Set(["fire", "need", "kiss"]);

async function react(user: SessionUser, body: Body) {
  const targetType = body.targetType === "recipe" || body.targetType === "post" ? body.targetType : "";
  const targetId = required(body.targetId, 80, "Missing the dish.");
  const emoji = text(body.emoji, 8);
  if (!targetType || !EMOJI.has(emoji)) throw new HttpError(400, "Pick a reaction.");
  const target = await targetInfo(targetType, targetId);
  if (!target) throw new HttpError(404, "That's no longer here.");
  if (await blockedEither(user.id, target.ownerId)) throw new HttpError(403, "You can't react to this cook.");
  const existing = await sql(
    `delete from reactions where user_id = $1 and target_type = $2 and target_id = $3 and emoji = $4 returning user_id`,
    [user.id, targetType, targetId, emoji],
  );
  if (!existing.length) {
    await sql(
      `insert into reactions (user_id, target_type, target_id, emoji) values ($1,$2,$3,$4)`,
      [user.id, targetType, targetId, emoji],
    );
  }
  return { ok: true, on: existing.length === 0 };
}

async function bookmark(user: SessionUser, body: Body, on: boolean) {
  const targetType = body.targetType === "recipe" || body.targetType === "post" ? body.targetType : "";
  const targetId = required(body.targetId, 80, "Missing the dish.");
  if (!targetType) throw new HttpError(400, "That can't be saved.");
  const target = await targetInfo(targetType, targetId);
  if (!target) throw new HttpError(404, "That's no longer here.");
  if (on) {
    await sql(
      `insert into bookmarks (user_id, target_type, target_id) values ($1,$2,$3) on conflict do nothing`,
      [user.id, targetType, targetId],
    );
  } else {
    await sql(`delete from bookmarks where user_id = $1 and target_type = $2 and target_id = $3`, [
      user.id,
      targetType,
      targetId,
    ]);
    await sql(
      `delete from collection_items
       where target_type = $2 and target_id = $3
         and collection_id in (select id from collections where user_id = $1)`,
      [user.id, targetType, targetId],
    );
  }
  return { ok: true };
}

async function seeStory(user: SessionUser, username: string) {
  const other = await userByUsername(username);
  await sql(
    `insert into story_seen (viewer_id, author_id, seen_at) values ($1,$2,now())
     on conflict (viewer_id, author_id) do update set seen_at = now()`,
    [user.id, other.id],
  );
  return { ok: true };
}

async function readableRecipe(userId: string, recipeId: string) {
  const recipe = await one<{ id: string }>(
    `select id from recipes r where r.id = $1 and ${recipeReadable("r", "$2")}`,
    [recipeId, userId],
  );
  if (!recipe) throw new HttpError(404, "That recipe is gone.");
  return recipe;
}

async function startCook(user: SessionUser, recipeId: string, source: string) {
  await readableRecipe(user.id, recipeId);
  const open = await one<{ id: string }>(
    `select id from cook_events where user_id = $1 and recipe_id = $2 and completed_at is null order by started_at desc limit 1`,
    [user.id, recipeId],
  );
  if (open) return { ok: true, id: open.id };
  const id = crypto.randomUUID();
  await sql(
    `insert into cook_events (id, user_id, recipe_id, source, step_index) values ($1,$2,$3,$4,0)`,
    [id, user.id, recipeId, source.slice(0, 40) || "cook_mode"],
  );
  return { ok: true, id };
}

async function progressCook(user: SessionUser, recipeId: string, stepIndex: unknown) {
  await readableRecipe(user.id, recipeId);
  const step = typeof stepIndex === "number" ? Math.max(0, Math.round(stepIndex)) : 0;
  await sql(
    `update cook_events set step_index = $3
     where id = (
       select id from cook_events
       where user_id = $1 and recipe_id = $2 and completed_at is null
       order by started_at desc limit 1
     )`,
    [user.id, recipeId, step],
  );
  return { ok: true };
}

async function finishCook(user: SessionUser, recipeId: string, source = "cook_mode") {
  return completeCookEvent(user, recipeId, source);
}

export async function completeCookEvent(user: SessionUser, recipeId: string, source = "cook_mode") {
  await readableRecipe(user.id, recipeId);
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());
  const already = await one<{ id: string }>(
    `select id from cook_events
     where user_id = $1 and recipe_id = $2 and completed_at is not null
       and to_char(completed_at at time zone 'America/New_York', 'YYYY-MM-DD') = $3
     order by completed_at desc limit 1`,
    [user.id, recipeId, day],
  );
  const open = await one<{ id: string }>(
    `select id from cook_events where user_id = $1 and recipe_id = $2 and completed_at is null order by started_at desc limit 1`,
    [user.id, recipeId],
  );
  let id = already?.id ?? "";
  if (already) {
    if (open) await sql(`delete from cook_events where id = $1`, [open.id]);
  } else if (open) {
    await sql(`update cook_events set completed_at = now(), source = $2 where id = $1`, [open.id, source.slice(0, 40) || "cook_mode"]);
    id = open.id;
  } else {
    id = crypto.randomUUID();
    await sql(
      `insert into cook_events (id, user_id, recipe_id, completed_at, source, step_index) values ($1,$2,$3,now(),$4,0)`,
      [id, user.id, recipeId, source.slice(0, 40) || "cook_mode"],
    );
  }
  const reward = await awardXp(user.id, "cookalong", 25, `cookalong:${recipeId}:${day}`, true);
  return { ok: true, id, ...reward };
}

async function markCooked(user: SessionUser, body: Body) {
  const recipeId = required(body.recipeId, 80, "Missing the recipe.");
  const result = await completeCookEvent(user, recipeId, text(body.source, 40) || "private");
  await markRecipeCookedThisWeek(user.id, recipeId, result.id);
  return result;
}

async function setRecipeVisibility(user: SessionUser, body: Body) {
  const slug = required(body.slug, 80, "That recipe is missing.");
  const visibility = body.visibility === "private" ? "private" : body.visibility === "public" ? "public" : "";
  if (!visibility) throw new HttpError(400, "Choose public or private.");
  const existing = await one<{ id: string; author_id: string; cover_url: string }>(
    `select id, author_id, cover_url from recipes where slug = $1`,
    [slug],
  );
  if (!existing) throw new HttpError(404, "That recipe is gone.");
  if (existing.author_id !== user.id) throw new HttpError(403, "Only the author can change privacy.");
  if (visibility === "public" && !existing.cover_url) throw new HttpError(400, "Add a photo or a video before making this recipe public.");
  await sql(`update recipes set visibility = $2 where id = $1`, [existing.id, visibility]);
  return { ok: true, visibility };
}

async function slidesFrom(userId: string, body: Body) {
  const raw = Array.isArray(body.media) && body.media.length
    ? body.media
    : body.coverUrl
      ? [{ url: body.coverUrl }]
      : body.photoUrl
        ? [{ url: body.photoUrl }]
        : [];
  const slides: { url: string; kind: "image" | "video" }[] = [];
  for (const item of raw.slice(0, 8)) {
    const url = typeof item === "string" ? item : text((item as Body)?.url, 120);
    const known = mediaUrl(url);
    if (!known) continue;
    if (known.kind === "file") {
      const id = known.url.slice("/api/media/".length);
      const row = await one<{ owner_id: string; mime: string }>(`select owner_id, mime from media where id = $1`, [id]);
      if (!row || row.owner_id !== userId) throw new HttpError(400, "Upload that file again.");
      slides.push({ url: known.url, kind: row.mime.startsWith("video/") ? "video" : "image" });
    } else {
      slides.push({ url: known.url, kind: known.kind });
    }
  }
  return slides;
}

async function recordView(user: SessionUser, body: Body) {
  const targetType = body.targetType === "recipe" || body.targetType === "post" ? body.targetType : "";
  const targetId = required(body.targetId, 80, "Missing the dish.");
  const dwell = Math.max(0, Math.min(120_000, Math.round(Number(body.dwellMs) || 0)));
  if (!targetType || dwell < 500) return { ok: true };
  const recent = await one(
    `select 1 as ok from views
     where user_id = $1 and target_type = $2 and target_id = $3 and created_at > now() - interval '10 minutes'`,
    [user.id, targetType, targetId],
  );
  if (recent) return { ok: true };
  await sql(
    `insert into views (id, user_id, target_type, target_id, dwell_ms) values ($1,$2,$3,$4,$5)`,
    [crypto.randomUUID(), user.id, targetType, targetId, dwell],
  );
  return { ok: true };
}

async function createCollection(user: SessionUser, name: string) {
  const cleaned = name.replace(/\s+/g, " ").trim();
  if (cleaned.length < 2) throw new HttpError(400, "Name the collection.");
  const count = await one<{ n: number }>(`select count(*)::int as n from collections where user_id = $1`, [user.id]);
  if (asNum(count?.n) >= 24) throw new HttpError(400, "That's enough collections for now.");
  const id = crypto.randomUUID();
  await sql(`insert into collections (id, user_id, name) values ($1,$2,$3)`, [id, user.id, cleaned]);
  return { ok: true, id, name: cleaned };
}

async function renameCollection(user: SessionUser, body: Body) {
  const id = required(body.id, 80, "Choose a collection.");
  const name = required(body.name, 40, "Name the collection.").replace(/\s+/g, " ");
  const updated = await sql(`update collections set name = $3 where id = $1 and user_id = $2 returning id`, [id, user.id, name]);
  if (!updated.length) throw new HttpError(404, "That collection is gone.");
  return { ok: true };
}

async function deleteCollection(user: SessionUser, id: string) {
  await sql(`delete from collections where id = $1 and user_id = $2`, [id, user.id]);
  return { ok: true };
}

async function setCollections(user: SessionUser, body: Body) {
  const targetType = body.targetType === "recipe" || body.targetType === "post" ? body.targetType : "";
  const targetId = required(body.targetId, 80, "Missing the dish.");
  if (!targetType) throw new HttpError(400, "That can't be saved.");
  const target = await targetInfo(targetType, targetId);
  if (!target) throw new HttpError(404, "That's no longer here.");
  const ids = Array.isArray(body.ids) ? body.ids.filter((id): id is string => typeof id === "string").slice(0, 12) : [];
  const mine = ids.length
    ? await sql<{ id: string }>(`select id from collections where user_id = $1 and id = any($2::text[])`, [user.id, ids])
    : [];
  await sql(
    `delete from collection_items
     where target_type = $2 and target_id = $3
       and collection_id in (select id from collections where user_id = $1)`,
    [user.id, targetType, targetId],
  );
  for (const row of mine) {
    await sql(
      `insert into collection_items (collection_id, target_type, target_id) values ($1,$2,$3) on conflict do nothing`,
      [row.id, targetType, targetId],
    );
  }
  if (mine.length) {
    await sql(
      `insert into bookmarks (user_id, target_type, target_id) values ($1,$2,$3) on conflict do nothing`,
      [user.id, targetType, targetId],
    );
  }
  return { ok: true };
}

async function saveNote(user: SessionUser, body: Body) {
  const id = required(body.collectionId, 80, "Choose a collection.");
  const targetType = body.targetType === "recipe" || body.targetType === "post" ? body.targetType : "";
  const targetId = required(body.targetId, 80, "Missing the dish.");
  const note = text(body.note, 400);
  if (!targetType) throw new HttpError(400, "That can't be saved.");
  const updated = await sql(
    `update collection_items set note = $4
     where collection_id = $1 and target_type = $2 and target_id = $3
       and collection_id in (select id from collections where user_id = $5)
     returning collection_id`,
    [id, targetType, targetId, note, user.id],
  );
  if (!updated.length) throw new HttpError(404, "Save it to that collection first.");
  return { ok: true };
}

async function sendTo(user: SessionUser, body: Body) {
  const names = Array.isArray(body.usernames) ? body.usernames.filter((name): name is string => typeof name === "string").slice(0, 8) : [];
  if (!names.length) throw new HttpError(400, "Choose who to send it to.");
  const message = text(body.body, 500);
  const shareType = body.shareType === "recipe" || body.shareType === "post" ? body.shareType : "";
  const shareId = shareType ? required(body.shareId, 80, "Choose a dish.") : "";
  if (!message && !shareType) throw new HttpError(400, "Write a message or choose a dish.");
  if (shareType) {
    const target = await targetInfo(shareType, shareId);
    if (!target) throw new HttpError(404, "That dish is gone.");
  }
  const conversationIds: string[] = [];
  for (const name of names) {
    const other = await userByUsername(name);
    if (other.id === user.id) continue;
    if (await blockedEither(user.id, other.id)) continue;
    const existing = await one<{ id: string }>(
      `select c.id from conversations c
       join conversation_members a on a.conversation_id = c.id and a.user_id = $1
       join conversation_members b on b.conversation_id = c.id and b.user_id = $2
       where (select count(*) from conversation_members m where m.conversation_id = c.id) = 2
       limit 1`,
      [user.id, other.id],
    );
    const conversationId = existing?.id ?? crypto.randomUUID();
    if (!existing) {
      await sql(`insert into conversations (id) values ($1)`, [conversationId]);
      await sql(`insert into conversation_members (conversation_id, user_id, last_read_at) values ($1,$2,now())`, [conversationId, user.id]);
      await sql(`insert into conversation_members (conversation_id, user_id) values ($1,$2)`, [conversationId, other.id]);
    }
    await sql(
      `insert into messages (id, conversation_id, sender_id, body, share_type, share_id) values ($1,$2,$3,$4,$5,$6)`,
      [crypto.randomUUID(), conversationId, user.id, message, shareType || null, shareId || null],
    );
    await sql(`update conversations set updated_at = now() where id = $1`, [conversationId]);
    await sql(`update conversation_members set last_read_at = now() where conversation_id = $1 and user_id = $2`, [conversationId, user.id]);
    const shared = shareType ? await targetInfo(shareType, shareId) : null;
    await notify(
      other.id,
      user,
      shareType ? "share" : "message",
      `/messages/${conversationId}`,
      shareType ? `${user.displayName} sent you ${shared?.label ?? "a recipe"}.` : `${user.displayName} sent you a message.`,
    );
    conversationIds.push(conversationId);
  }
  if (!conversationIds.length) throw new HttpError(400, "Choose a cook you can message.");
  return { ok: true, conversationId: conversationIds[0] };
}

async function markThread(user: SessionUser, conversationId: string) {
  await sql(
    `update conversation_members set last_read_at = now() where conversation_id = $1 and user_id = $2`,
    [conversationId, user.id],
  );
  return { ok: true };
}

function isUnique(error: unknown) {
  const code = (error as { code?: string }).code;
  return code === "23505" || (error instanceof Error && /unique|duplicate/i.test(error.message));
}

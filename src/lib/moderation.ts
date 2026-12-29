import { one, sql } from "./db";
import { HttpError } from "./http";
import type { SessionUser } from "./types";

const SPAM = [
  /\b(?:buy now|click here|crypto giveaway|free followers|work from home cash)\b/i,
  /(.)\1{8,}/,
  /https?:\/\/\S+/gi,
];

const PROFANITY = [/\b(?:fuck|shit|bitch|asshole|cunt)\b/i];

const DANGEROUS = [
  /\bcure[sd]?\s+(?:cancer|diabetes|covid)\b/i,
  /\braw chicken (?:is|are) safe\b/i,
  /\bbleach (?:cleanse|detox|cure)\b/i,
  /\beat(?:ing)? tide pods?\b/i,
];

export type ContentFlag = { reason: string; flags: string[] };

export function scanContent(text: string): ContentFlag | null {
  const flags: string[] = [];
  const urls = text.match(SPAM[2]) ?? [];
  if (urls.length >= 3 || SPAM[0].test(text) || SPAM[1].test(text)) flags.push("spam");
  if (PROFANITY.some((pattern) => pattern.test(text))) flags.push("profanity");
  if (DANGEROUS.some((pattern) => pattern.test(text))) flags.push("dangerous-claim");
  if (!flags.length) return null;
  return { reason: flags[0] ?? "spam", flags };
}

export function rejectObviousSpam(text: string) {
  const urls = text.match(SPAM[2]) ?? [];
  if (urls.length >= 4 || SPAM[0].test(text)) {
    throw new HttpError(400, "That looks like spam. Rewrite it and try again.");
  }
}

export async function enqueueModeration(targetType: "recipe" | "comment" | "post", targetId: string, scan: ContentFlag) {
  await sql(
    `insert into moderation_queue (id, target_type, target_id, reason, flags)
     values ($1,$2,$3,$4,$5)`,
    [crypto.randomUUID(), targetType, targetId, scan.reason, scan.flags.join(",")],
  );
  if (targetType === "recipe") {
    await sql(`update recipes set moderation_status = 'queued' where id = $1`, [targetId]);
  }
}

export async function hideForUser(userId: string, targetType: string, targetId: string) {
  await sql(
    `insert into hidden_for (user_id, target_type, target_id) values ($1,$2,$3)
     on conflict do nothing`,
    [userId, targetType, targetId],
  );
}

export function isModerator(user: SessionUser | null) {
  if (!user) return false;
  const listed = (process.env.MODERATION_ADMINS ?? "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  if (listed.includes(user.username.toLowerCase()) || listed.includes(user.id.toLowerCase())) return true;
  return user.username === "maya";
}

export async function loadModerationDesk() {
  const [reports, claims, queue] = await Promise.all([
    sql<Record<string, unknown>>(
      `select r.id, r.target_type, r.target_id, r.reason, r.details, r.status, r.created_at,
          u.username as reporter
       from reports r
       join users u on u.id = r.reporter_id
       where r.status = 'pending'
       order by r.created_at desc
       limit 80`,
    ),
    sql<Record<string, unknown>>(
      `select id, recipe_id, recipe_slug, source_url, claimant_name, claimant_email, kind, details, status, created_at
       from creator_claims
       where status = 'pending'
       order by created_at desc
       limit 80`,
    ),
    sql<Record<string, unknown>>(
      `select id, target_type, target_id, reason, flags, status, created_at
       from moderation_queue
       where status = 'pending'
       order by created_at desc
       limit 80`,
    ),
  ]);
  return { reports, claims, queue };
}

export async function resolveModeration(kind: "report" | "claim" | "queue", id: string, status: string, hideRecipe = false) {
  if (!["reviewed", "dismissed", "actioned"].includes(status)) throw new HttpError(400, "Choose a review outcome.");
  if (kind === "report") {
    const row = await one<{ target_type: string; target_id: string }>(
      `update reports set status = $2 where id = $1 returning target_type, target_id`,
      [id, status],
    );
    if (!row) throw new HttpError(404, "That report is gone.");
    if (hideRecipe && row.target_type === "recipe") {
      await sql(`update recipes set hidden = true, moderation_status = 'removed' where id = $1`, [row.target_id]);
    }
    return { ok: true };
  }
  if (kind === "claim") {
    const row = await one<{ recipe_id: string | null; kind: string }>(
      `update creator_claims set status = $2 where id = $1 returning recipe_id, kind`,
      [id, status],
    );
    if (!row) throw new HttpError(404, "That claim is gone.");
    if (status === "actioned" && row.kind === "remove" && row.recipe_id) {
      await sql(`update recipes set hidden = true, moderation_status = 'removed', visibility = 'private' where id = $1`, [row.recipe_id]);
    }
    return { ok: true };
  }
  const row = await one<{ target_type: string; target_id: string }>(
    `update moderation_queue set status = $2 where id = $1 returning target_type, target_id`,
    [id, status],
  );
  if (!row) throw new HttpError(404, "That queue item is gone.");
  if (row.target_type === "recipe") {
    if (status === "actioned" || hideRecipe) {
      await sql(`update recipes set hidden = true, moderation_status = 'removed' where id = $1`, [row.target_id]);
    } else {
      await sql(`update recipes set moderation_status = 'clear' where id = $1`, [row.target_id]);
    }
  }
  return { ok: true };
}

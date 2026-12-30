import { one, sql } from "./db";
import { HttpError } from "./http";

export type AiUsageKind = "link_import" | "photo_import" | "voice";

const CAPS: Record<AiUsageKind, number> = {
  link_import: 24,
  photo_import: 16,
  voice: 32,
};

const LIMIT_COPY: Record<AiUsageKind, string> = {
  link_import: "You've reached today's limit for recipe link imports. The kitchen will be ready for more tomorrow.",
  photo_import: "You've reached today's limit for recipe photo imports. The kitchen will be ready for more tomorrow.",
  voice: "You've reached today's limit for Speak a Recipe. The kitchen will be ready for more tomorrow.",
};

export function aiLimitMessage(kind: AiUsageKind) {
  return LIMIT_COPY[kind];
}

export async function assertAiBudget(userId: string, kind: AiUsageKind) {
  const used = await peekAiUsage(userId, kind);
  if (used >= CAPS[kind]) throw new HttpError(429, LIMIT_COPY[kind]);
}

export async function consumeAiUsage(userId: string, kind: AiUsageKind) {
  const cap = CAPS[kind];
  const day = utcDay();
  const row = await one<{ used: number }>(
    `insert into ai_usage_daily (user_id, usage_day, kind, used, updated_at)
     values ($1, $2::date, $3, 1, now())
     on conflict (user_id, usage_day, kind)
     do update set used = ai_usage_daily.used + 1, updated_at = now()
     where ai_usage_daily.used < $4
     returning used`,
    [userId, day, kind, cap],
  );
  if (!row) throw new HttpError(429, LIMIT_COPY[kind]);
  return row.used;
}

export async function peekAiUsage(userId: string, kind: AiUsageKind) {
  const row = await one<{ used: number }>(
    `select used from ai_usage_daily where user_id = $1 and usage_day = $2::date and kind = $3`,
    [userId, utcDay(), kind],
  );
  return row?.used ?? 0;
}

export async function setAiUsageForTests(userId: string, kind: AiUsageKind, used: number) {
  await sql(
    `insert into ai_usage_daily (user_id, usage_day, kind, used, updated_at)
     values ($1, $2::date, $3, $4, now())
     on conflict (user_id, usage_day, kind)
     do update set used = excluded.used, updated_at = now()`,
    [userId, utcDay(), kind, used],
  );
}

function utcDay() {
  return new Date().toISOString().slice(0, 10);
}

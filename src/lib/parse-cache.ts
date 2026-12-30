import { one, sql } from "./db";
import { normalizeSourceUrl } from "./source-url";

export type CachedParse = {
  recipe: unknown;
  source: "ai" | "local";
  imported: boolean;
  aiParsed: boolean;
  sourceUrl: string;
  sourcePlatform: string;
  sourceCreatorName: string;
  cacheHit?: boolean;
};

export async function readParseCache(rawUrl: string): Promise<CachedParse | null> {
  const key = normalizeSourceUrl(rawUrl);
  if (!key) return null;
  const row = await one<{ payload: unknown; source: string }>(
    `select payload, source from ai_parse_cache where normalized_url = $1`,
    [key],
  );
  if (!row) return null;
  const payload = asPayload(row.payload);
  if (!payload) return null;
  return { ...payload, cacheHit: true };
}

export async function writeParseCache(rawUrl: string, payload: CachedParse) {
  const key = normalizeSourceUrl(rawUrl);
  if (!key) return;
  const stored = publicPayload(payload);
  await sql(
    `insert into ai_parse_cache (normalized_url, payload, source, created_at, updated_at)
     values ($1, $2::jsonb, $3, now(), now())
     on conflict (normalized_url)
     do update set payload = excluded.payload, source = excluded.source, updated_at = now()`,
    [key, JSON.stringify(stored), stored.source],
  );
}

function publicPayload(payload: CachedParse): CachedParse {
  return {
    recipe: payload.recipe,
    source: payload.source === "ai" ? "ai" : "local",
    imported: Boolean(payload.imported),
    aiParsed: true,
    sourceUrl: String(payload.sourceUrl ?? ""),
    sourcePlatform: String(payload.sourcePlatform ?? ""),
    sourceCreatorName: String(payload.sourceCreatorName ?? ""),
  };
}

function asPayload(value: unknown): CachedParse | null {
  const raw = typeof value === "string" ? safeJson(value) : value;
  if (!raw || typeof raw !== "object") return null;
  const body = raw as Record<string, unknown>;
  if (!body.recipe || typeof body.recipe !== "object") return null;
  return {
    recipe: body.recipe,
    source: body.source === "ai" ? "ai" : "local",
    imported: body.imported !== false,
    aiParsed: true,
    sourceUrl: typeof body.sourceUrl === "string" ? body.sourceUrl : "",
    sourcePlatform: typeof body.sourcePlatform === "string" ? body.sourcePlatform : "",
    sourceCreatorName: typeof body.sourceCreatorName === "string" ? body.sourceCreatorName : "",
  };
}

function safeJson(value: string) {
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return null;
  }
}

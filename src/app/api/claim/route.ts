import { NextResponse } from "next/server";
import { prepareDb } from "@/lib/auth";
import { readJson } from "@/lib/body";
import { one, sql } from "@/lib/db";
import { HttpError, jsonError } from "@/lib/http";

const recent = new Map<string, number[]>();

export async function POST(req: Request) {
  try {
    await prepareDb();
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    if (!withinBudget(ip)) throw new HttpError(429, "Wait a moment before sending another request.");
    const body = (await readJson(req, 8_000, "That request is too large.")) as Record<string, unknown> | null;
    const kind = body?.kind === "correct" || body?.kind === "remove" ? body.kind : body?.kind === "claim" ? "claim" : "";
    const claimantName = text(body?.claimantName, 80);
    const claimantEmail = text(body?.claimantEmail, 120);
    const recipeSlug = text(body?.recipeSlug, 180).replace(/^.*\/recipes\//, "").replace(/\/$/, "");
    const sourceUrl = text(body?.sourceUrl, 400);
    const details = text(body?.details, 1000);
    if (!kind) throw new HttpError(400, "Choose claim, correct, or remove.");
    if (claimantName.length < 2) throw new HttpError(400, "Add your name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(claimantEmail)) throw new HttpError(400, "Add a valid email.");
    if (!recipeSlug && !sourceUrl) throw new HttpError(400, "Add the recipe or the original post URL.");
    const recipe = recipeSlug
      ? await one<{ id: string; slug: string }>(`select id, slug from recipes where slug = $1`, [recipeSlug])
      : sourceUrl
        ? await one<{ id: string; slug: string }>(`select id, slug from recipes where source_url = $1`, [sourceUrl])
        : null;
    await sql(
      `insert into creator_claims (id, recipe_id, recipe_slug, source_url, claimant_name, claimant_email, kind, details)
       values ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [crypto.randomUUID(), recipe?.id ?? null, recipe?.slug ?? recipeSlug, sourceUrl, claimantName, claimantEmail, kind, details],
    );
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}

function text(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function withinBudget(key: string) {
  const now = Date.now();
  const stamps = (recent.get(key) ?? []).filter((at) => now - at < 60_000);
  if (stamps.length >= 6) {
    recent.set(key, stamps);
    return false;
  }
  stamps.push(now);
  recent.set(key, stamps);
  return true;
}

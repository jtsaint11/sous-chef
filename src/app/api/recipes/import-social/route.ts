import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { readJson } from "@/lib/body";
import { assertSameOrigin, HttpError, jsonError } from "@/lib/http";
import { recipeTextFromLink } from "@/lib/recipe-link";
import { recipeFromText } from "@/lib/recipe-payload";
import { recipeOnlyPayload } from "@/lib/social-import";

const recentCalls = new Map<string, number[]>();

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await getCurrentUser();
    if (!user) throw new HttpError(401, "Sign in first.");
    const body = (await readJson(req, 8_000, "That link is too long.")) as { url?: unknown; text?: unknown } | null;
    const raw = typeof body?.url === "string" ? body.url : typeof body?.text === "string" ? body.text : "";
    if (!raw.trim()) throw new HttpError(400, "Paste a recipe link.");
    if (!withinBudget(user.id)) throw new HttpError(429, "Wait a moment before importing another recipe.");
    let caption = "";
    try {
      caption = await recipeTextFromLink(raw);
    } catch (error) {
      throw new HttpError(422, error instanceof Error ? error.message : "Could not read that link.");
    }
    const payload = await recipeFromText(caption, raw);
    if (!payload) {
      throw new HttpError(422, "No recipe was found at that link. Paste the recipe text into Notes instead.");
    }
    if (!recipeOnlyPayload(payload)) throw new HttpError(500, "Could not import that recipe.");
    return NextResponse.json(payload);
  } catch (error) {
    return jsonError(error);
  }
}

function withinBudget(userId: string) {
  const now = Date.now();
  const stamps = (recentCalls.get(userId) ?? []).filter((at) => now - at < 60_000);
  if (stamps.length >= 6) {
    recentCalls.set(userId, stamps);
    return false;
  }
  stamps.push(now);
  recentCalls.set(userId, stamps);
  return true;
}

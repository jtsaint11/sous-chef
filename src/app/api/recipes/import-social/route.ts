import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { readJson } from "@/lib/body";
import { assertSameOrigin, HttpError, jsonError } from "@/lib/http";
import { organizeNotes } from "@/lib/recipe-parse";
import { captionFromSocialInput } from "@/lib/social-caption";
import { recipeOnlyPayload } from "@/lib/social-import";
import { parseVoice } from "@/lib/voice";

const recentCalls = new Map<string, number[]>();

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await getCurrentUser();
    if (!user) throw new HttpError(401, "Sign in first.");
    const body = (await readJson(req, 8_000, "That link is too long.")) as { url?: unknown; text?: unknown } | null;
    const raw = typeof body?.url === "string" ? body.url : typeof body?.text === "string" ? body.text : "";
    if (!raw.trim()) throw new HttpError(400, "Paste an Instagram or TikTok link.");
    if (!withinBudget(user.id)) throw new HttpError(429, "Wait a moment before importing another recipe.");
    let caption = "";
    try {
      caption = (await captionFromSocialInput(raw)).caption;
    } catch (error) {
      throw new HttpError(422, error instanceof Error ? error.message : "Could not read that post.");
    }
    const parsed = await parseVoice(caption);
    const recipe = parsed.recipe.ingredients.length ? parsed.recipe : organizeNotes(caption);
    if (recipe.ingredients.length < 1 || recipe.steps.length < 1) {
      throw new HttpError(422, "No recipe was found in that post's caption. Paste the recipe text into Notes to Recipe instead.");
    }
    const payload = {
      recipe: {
        title: cleanText(recipe.title),
        description: cleanText(recipe.description),
        prep: recipe.prep,
        cook: recipe.cook,
        servings: recipe.servings,
        difficulty: recipe.difficulty ?? "easy",
        tags: recipe.tags,
        ingredients: recipe.ingredients.map((item) => ({
          amount: cleanText(item.amount),
          unit: cleanText(item.unit),
          name: cleanText(item.name),
          note: cleanText(item.note),
        })),
        steps: recipe.steps.map((step) => ({ body: cleanText(step.body), minutes: step.minutes })),
      },
      source: parsed.source,
    };
    if (!recipeOnlyPayload(payload)) throw new HttpError(500, "Could not import that recipe.");
    return NextResponse.json(payload);
  } catch (error) {
    return jsonError(error);
  }
}

function cleanText(value: string) {
  return value.replace(/\p{Extended_Pictographic}/gu, "").replace(/\s+/g, " ").trim();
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

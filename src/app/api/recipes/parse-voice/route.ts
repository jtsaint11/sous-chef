import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { readJson } from "@/lib/body";
import { assertSameOrigin, HttpError, jsonError } from "@/lib/http";
import { organizeNotes } from "@/lib/recipe-parse";
import { parseVoice } from "@/lib/voice";

const recentCalls = new Map<string, number[]>();

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await getCurrentUser();
    if (!user) throw new HttpError(401, "Sign in first.");
    const body = (await readJson(req, 32_000, "That recipe is too long.")) as { transcript?: unknown; notes?: unknown } | null;
    const raw = typeof body?.transcript === "string" ? body.transcript : typeof body?.notes === "string" ? body.notes : "";
    const transcript = raw.trim();
    if (transcript.length < 8) throw new HttpError(400, "Paste a little more of the recipe first.");
    const spoken = transcript.slice(0, 20_000);
    const parsed = !withinBudget(user.id) ? { recipe: organizeNotes(spoken), source: "local" as const } : await parseVoice(spoken);
    return NextResponse.json({
      ...parsed,
      aiParsed: true,
      summary: {
        title: parsed.recipe.title,
        description: parsed.recipe.description,
        prepMinutes: parsed.recipe.prep,
        cookMinutes: parsed.recipe.cook,
        servings: parsed.recipe.servings,
        difficulty: parsed.recipe.difficulty ?? "easy",
        cuisine: "cuisine" in parsed.recipe ? parsed.recipe.cuisine ?? "" : "",
        tags: parsed.recipe.tags,
        ingredientCount: parsed.recipe.ingredients.length,
        stepCount: parsed.recipe.steps.length,
        source: parsed.source,
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}

function withinBudget(userId: string) {
  const now = Date.now();
  const stamps = (recentCalls.get(userId) ?? []).filter((at) => now - at < 60_000);
  if (stamps.length >= 8) {
    recentCalls.set(userId, stamps);
    return false;
  }
  stamps.push(now);
  recentCalls.set(userId, stamps);
  return true;
}

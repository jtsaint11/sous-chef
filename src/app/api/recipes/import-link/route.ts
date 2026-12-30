import { NextResponse } from "next/server";
import { assertAiBudget, consumeAiUsage } from "@/lib/ai-usage";
import { getCurrentUser } from "@/lib/auth";
import { readJson } from "@/lib/body";
import { assertSameOrigin, HttpError, jsonError } from "@/lib/http";
import { readParseCache, writeParseCache } from "@/lib/parse-cache";
import { recipeTextFromLink } from "@/lib/recipe-link";
import { recipeFromText } from "@/lib/recipe-payload";
import { recipeOnlyPayload } from "@/lib/social-import";
import { normalizeSourceUrl } from "@/lib/source-url";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await getCurrentUser();
    if (!user) throw new HttpError(401, "Sign in first.");
    const body = (await readJson(req, 8_000, "That link is too long.")) as { url?: unknown; text?: unknown } | null;
    const raw = typeof body?.url === "string" ? body.url : typeof body?.text === "string" ? body.text : "";
    if (!raw.trim()) throw new HttpError(400, "Paste a recipe link.");
    const cached = await readParseCache(raw);
    if (cached) {
      if (!recipeOnlyPayload(cached)) throw new HttpError(500, "Could not import that recipe.");
      return NextResponse.json(cached);
    }
    await assertAiBudget(user.id, "link_import");
    let text = "";
    try {
      text = await recipeTextFromLink(raw);
    } catch (error) {
      throw new HttpError(422, error instanceof Error ? error.message : "Could not read that link.");
    }
    await consumeAiUsage(user.id, "link_import");
    const payload = await recipeFromText(text, raw);
    if (!payload) throw new HttpError(422, "No recipe was found at that link. Paste the recipe text into Notes instead.");
    if (!recipeOnlyPayload(payload)) throw new HttpError(500, "Could not import that recipe.");
    const normalized = normalizeSourceUrl(raw);
    const stored = { ...payload, sourceUrl: payload.sourceUrl || normalized || payload.sourceUrl };
    await writeParseCache(raw, stored);
    return NextResponse.json(stored);
  } catch (error) {
    return jsonError(error);
  }
}

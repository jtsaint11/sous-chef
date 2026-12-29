import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { assertSameOrigin, HttpError, jsonError } from "@/lib/http";
import { photoFromUpload } from "@/lib/media-edit";
import { PHOTO_MAX, sniffMedia } from "@/lib/media-type";
import { recipeFromText } from "@/lib/recipe-payload";
import { recipeOnlyPayload } from "@/lib/social-import";
import { parseVoice } from "@/lib/voice";

const recentCalls = new Map<string, number[]>();

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await getCurrentUser();
    if (!user) throw new HttpError(401, "Sign in first.");
    if (!withinBudget(user.id)) throw new HttpError(429, "Wait a moment before importing another recipe.");
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new HttpError(400, "Choose a photo of the recipe.");
    if (file.size <= 0 || file.size > PHOTO_MAX) throw new HttpError(400, "Use a photo under 25 MB.");
    const incoming = new Uint8Array(await file.arrayBuffer());
    const mime = sniffMedia(incoming.subarray(0, 64));
    if (!mime || !mime.startsWith("image/")) throw new HttpError(400, "Use a JPEG, PNG, WebP, or HEIC photo.");
    const photo = await photoFromUpload(incoming, mime);
    const text = await readRecipePhoto(photo.bytes, photo.mime === "image/png" ? "image/png" : "image/jpeg");
    const payload = text ? await recipeFromText(text) : null;
    if (!payload) throw new HttpError(422, "No recipe was found in that photo. Try a clearer picture.");
    if (!recipeOnlyPayload(payload)) throw new HttpError(500, "Could not import that recipe.");
    return NextResponse.json({ ...payload, imported: false, aiParsed: true });
  } catch (error) {
    return jsonError(error);
  }
}

async function readRecipePhoto(bytes: Uint8Array, mime: string) {
  const key = process.env.XAI_API_KEY;
  if (!key) throw new HttpError(503, "Recipe photo import is not available right now.");
  const image = mime === "image/jpeg" || mime === "image/png" ? bytes : (await photoFromUpload(bytes, mime)).bytes;
  const res = await fetch("https://api.x.ai/v1/chat/completions", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    signal: AbortSignal.timeout(30_000),
    body: JSON.stringify({
      model: "grok-2-vision-latest",
      temperature: 0.2,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: "Read this cookbook, magazine, or handwritten recipe photo. Return only the recipe text: title, description, times, servings, ingredients, and steps. Do not add commentary.",
            },
            { type: "image_url", image_url: { url: `data:${mime};base64,${Buffer.from(image).toString("base64")}` } },
          ],
        },
      ],
    }),
  });
  if (!res.ok) throw new HttpError(422, "That recipe photo could not be read.");
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const content = data.choices?.[0]?.message?.content;
  if (typeof content !== "string" || content.trim().length < 12) return "";
  const parsed = await parseVoice(content);
  return parsed.recipe.ingredients.length ? content : content;
}

function withinBudget(userId: string) {
  const now = Date.now();
  const stamps = (recentCalls.get(userId) ?? []).filter((at) => now - at < 60_000);
  if (stamps.length >= 4) {
    recentCalls.set(userId, stamps);
    return false;
  }
  stamps.push(now);
  recentCalls.set(userId, stamps);
  return true;
}

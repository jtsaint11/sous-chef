import { organizeSpeech, type OrganizedRecipe, type SpokenIngredient, type SpokenStep } from "@/lib/dictate";

export type VoiceDraft = OrganizedRecipe & { difficulty?: "easy" | "medium" | "chef" };

const SYSTEM = `You are an experienced culinary editor. Rewrite a cook's spoken dictation into one clean recipe. Return only JSON with this shape:
{"title":"string","description":"string","prepMinutes":0,"cookMinutes":0,"servings":4,"difficulty":"easy","tags":["weeknight"],"ingredients":[{"amount":"1","unit":"lb","name":"shrimp","prep":""}],"steps":[{"body":"Sear the shrimp until pink.","timerMinutes":3}]}
Rules:
- Extract every ingredient mentioned anywhere, including ones named only in the middle of a step.
- Deduplicate ingredients.
- Leave amount and unit as empty strings when the cook was vague, such as some, a splash, or a squeeze. Use a real amount when they gave one, including a couple of tablespoons.
- Units must be short: tsp, tbsp, cup, oz, lb, cloves, whole, pinch, g, ml, slice, bunch, or empty.
- prep is a short style such as minced, or empty.
- Rewrite steps. Remove filler such as um, like, okay so, and you know. Split run-on speech into short instructions that start with a verb. Keep heat, technique, and doneness.
- timerMinutes is a number only when the cook named a duration, otherwise null.
- description is one or two crisp sentences.
- difficulty is easy, medium, or chef.
- tags are lowercase words, at most 8.
- No markdown.`;

export async function parseVoice(transcript: string): Promise<{ recipe: VoiceDraft; source: "ai" | "local" }> {
  const local = organizeSpeech(transcript);
  try {
    const raw = await askModel(transcript);
    const recipe = raw ? sanitize(raw) : null;
    if (!recipe) return { recipe: local, source: "local" };
    return { recipe, source: "ai" };
  } catch {
    return { recipe: local, source: "local" };
  }
}

async function askModel(transcript: string) {
  const xai = process.env.XAI_API_KEY;
  const openai = process.env.OPENAI_API_KEY;
  const target = xai
    ? { url: "https://api.x.ai/v1/chat/completions", key: xai, model: "grok-3" }
    : openai
      ? { url: "https://api.openai.com/v1/chat/completions", key: openai, model: "gpt-4o-mini" }
      : null;
  if (!target) return null;
  const res = await fetch(target.url, {
    method: "POST",
    headers: { authorization: `Bearer ${target.key}`, "content-type": "application/json" },
    signal: AbortSignal.timeout(20_000),
    body: JSON.stringify({
      model: target.model,
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content: transcript },
      ],
    }),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const content = data.choices?.[0]?.message?.content;
  if (typeof content !== "string") return null;
  return JSON.parse(content) as unknown;
}

function sanitize(raw: unknown): VoiceDraft | null {
  if (!raw || typeof raw !== "object") return null;
  const body = raw as Record<string, unknown>;
  const title = clip(body.title, 80);
  if (title.length < 3) return null;
  const ingredients = ingredientsOf(body.ingredients);
  const steps = stepsOf(body.steps);
  if (!ingredients.length || !steps.length) return null;
  const difficulty = body.difficulty === "medium" || body.difficulty === "chef" ? body.difficulty : "easy";
  return {
    title,
    description: clip(body.description, 400),
    prep: num(body.prepMinutes, 0, 1440) || 15,
    cook: num(body.cookMinutes, 0, 1440),
    servings: num(body.servings, 1, 50) || 4,
    difficulty,
    tags: tagsOf(body.tags),
    ingredients,
    steps,
  };
}

function ingredientsOf(value: unknown): SpokenIngredient[] {
  if (!Array.isArray(value)) return [];
  const items: SpokenIngredient[] = [];
  for (const row of value.slice(0, 40)) {
    if (!row || typeof row !== "object") continue;
    const item = row as Record<string, unknown>;
    const name = clip(item.name, 80);
    if (name.length < 2) continue;
    items.push({
      amount: clip(item.amount, 20),
      unit: clip(item.unit, 20),
      name,
      note: clip(item.prep ?? item.note, 40),
    });
  }
  return items;
}

function stepsOf(value: unknown): SpokenStep[] {
  if (!Array.isArray(value)) return [];
  const steps: SpokenStep[] = [];
  for (const row of value.slice(0, 20)) {
    if (!row || typeof row !== "object") continue;
    const item = row as Record<string, unknown>;
    const body = clip(item.body, 500);
    if (body.length < 3) continue;
    const minutes = item.timerMinutes == null || item.timerMinutes === "" ? "" : String(num(item.timerMinutes, 0, 1440) || "");
    steps.push({ body, minutes });
  }
  return steps;
}

function tagsOf(value: unknown) {
  const raw = Array.isArray(value) ? value : [];
  const tags: string[] = [];
  for (const item of raw) {
    const tag = clip(item, 24).toLowerCase();
    if (!/^[a-z0-9][a-z0-9 -]{0,22}$/.test(tag) || tags.includes(tag)) continue;
    tags.push(tag);
    if (tags.length >= 8) break;
  }
  return tags;
}

function clip(value: unknown, max: number) {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";
}

function num(value: unknown, min: number, max: number) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(min, Math.min(max, Math.round(n)));
}

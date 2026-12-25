import { organizeSpeech, type OrganizedRecipe, type SpokenIngredient, type SpokenStep } from "@/lib/dictate";
import { organizeNotes } from "@/lib/recipe-parse";

export type VoiceDraft = OrganizedRecipe & { difficulty?: "easy" | "medium" | "chef"; cuisine?: string };

const SYSTEM = `You organize pasted kitchen notes or a copied recipe into one clean recipe. Return only JSON:
{"title":"string","description":"string","prepMinutes":0,"cookMinutes":0,"servings":4,"difficulty":"easy","cuisine":"","tags":["weeknight"],"ingredients":[{"amount":"1","unit":"lb","name":"shrimp","prep":""}],"steps":[{"body":"Sear the shrimp until pink.","timerMinutes":3}]}
Rules:
- Ignore blog preambles, ads, Jump to Recipe, nutrition tables, copyright footers, and emoji.
- Extract a clean dish title and a 1-2 sentence description when present or clearly implied.
- Convert times such as 1 hr 15 min to minutes. Detect servings, difficulty, and cuisine when mentioned.
- difficulty is easy, medium, or chef. Treat hard as chef.
- Parse every ingredient into its own row. Never drop an ingredient or mash two items into one row.
- Keep Unicode fractions, mixed numbers, and ranges as written amounts. Keep parenthetical notes in prep.
- If a section header says For the glaze, append (for glaze) to those ingredient names.
- Normalize units to tsp, tbsp, cup, oz, lb, g, ml, cloves, pinch, bunch, slice, can, or empty. Plain counts such as 2 large eggs use amount 2, empty unit, name large eggs.
- Expand shorthand: s&p is salt and black pepper, evoo is extra-virgin olive oil, 2lb chuck is 2 lb beef chuck roast.
- Split dense instructions into ordered steps. Strip Step 1 and 1. prefixes. Keep temperatures, times, and doneness. Do not invent ingredients.
- tags are lowercase, at most 8. cuisine is a short lowercase word or empty.
- No markdown.`;

export async function parseVoice(transcript: string): Promise<{ recipe: VoiceDraft; source: "ai" | "local" }> {
  const notes = organizeNotes(transcript);
  const local = notes.ingredients.length && notes.steps.length ? notes : organizeSpeech(transcript);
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
  const difficulty = body.difficulty === "medium" ? "medium" : body.difficulty === "chef" || body.difficulty === "hard" ? "chef" : "easy";
  const cuisine = clip(body.cuisine, 24).toLowerCase();
  const tags = tagsOf(body.tags);
  if (cuisine && !tags.includes(cuisine) && tags.length < 8) tags.unshift(cuisine);
  return {
    title,
    description: clip(body.description, 400),
    prep: num(body.prepMinutes, 0, 1440) || 15,
    cook: num(body.cookMinutes, 0, 1440),
    servings: num(body.servings, 1, 50) || 4,
    difficulty,
    cuisine,
    tags,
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

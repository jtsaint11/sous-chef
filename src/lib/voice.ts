import { organizeSpeech, type OrganizedRecipe, type SpokenIngredient, type SpokenStep } from "@/lib/dictate";
import { finalizeRecipe, looksLikeStructuredRecipe, organizeNotes } from "@/lib/recipe-parse";
import { looksPackedIngredient } from "@/lib/recipe-split";

export type VoiceDraft = OrganizedRecipe & { difficulty?: "easy" | "medium" | "chef"; cuisine?: string };

const SYSTEM = `You organize pasted kitchen notes or a copied recipe into one clean recipe. Return only JSON:
{"title":"string","description":"string","prepMinutes":0,"cookMinutes":0,"servings":4,"difficulty":"easy","cuisine":"","tags":["weeknight"],"ingredients":[{"amount":"680","unit":"g","name":"bone-in, skin-on chicken thighs","prep":"1.5 lbs; or boneless thighs","group":"The Chicken & Sear"}],"steps":[{"title":"Render and sear the chicken","body":"Pat the chicken dry and sear until golden.","timerMinutes":10,"note":"The Science: Dry skin browns better."}]}
Rules:
- Stay faithful to the source. Do not summarize away ingredients, dual units, prep notes, step titles, temperatures, times, or nested notes.
- Ignore blog preambles, ads, Jump to Recipe, nutrition tables, copyright footers, and emoji.
- Always return a clean dish title. Strip hashtags, @usernames, "Recipe:", clickbait prefixes, and raw URL fragments. If the source has no title, infer an accurate appetizing dish title from the ingredients and method. Never return Untitled recipe.
- Always return a concise 1-2 sentence overview description of the dish: what it is, key flavors or protein, and why it works. Never leave description empty, and never copy hashtags or promo caption junk.
- Convert times to minutes. Infer servings, difficulty, cuisine, prep, and cook time when missing. Cook time may be the sum of step durations.
- difficulty is easy, medium, or chef. Treat hard as chef.
- Keep ingredient section headings as group. Never turn a heading into an ingredient row.
- Parse every ingredient into its own row. Never drop an ingredient or mash two items into one row.
- Social captions are often one line, emoji-separated, comma-separated, or missing bullets. Split every ingredient anyway, including sauce, marinade, and main groups.
- ingredients must be an array of objects with amount, unit, name, prep, and group. Never return a combined ingredient string.
- Keep amounts as written, including decimals. Put dual-unit equivalents such as 1.5 lbs or 6 cups in prep, followed by the original prep notes.
- Keep Unicode fractions as written. Keep parenthetical alternatives, optional flags, and for-serving notes.
- Normalize units to tsp, tbsp, cup, oz, lb, g, kg, ml, L, cloves, pinch, bunch, slice, can, or empty.
- Expand shorthand: s&p is salt and black pepper, evoo is extra-virgin olive oil.
- Keep numbered method steps 1:1. Put the short step title in title, the full instructions in body, the duration in timerMinutes, and nested bullets such as The Science in note.
- Never turn The Science or a tip into its own step. Do not invent ingredients.
- tags are lowercase, at most 8. cuisine is a short lowercase word or empty.
- No markdown.`;

export async function parseVoice(transcript: string): Promise<{ recipe: VoiceDraft; source: "ai" | "local" }> {
  const notes = finalizeRecipe(organizeNotes(transcript), transcript);
  const local = notes.ingredients.length && notes.steps.length ? notes : finalizeRecipe(organizeSpeech(transcript), transcript);
  const structured = looksLikeStructuredRecipe(transcript) && notes.ingredients.length > 0 && notes.steps.length > 0;
  try {
    const raw = await askModel(transcript);
    const recipe = raw ? sanitize(raw, transcript) : null;
    if (structured) return { recipe: mergeStructured(notes, recipe), source: recipe ? "ai" : "local" };
    if (!recipe) return { recipe: local, source: "local" };
    return { recipe: fillFromLocal(recipe, local, transcript), source: "ai" };
  } catch {
    return { recipe: structured ? notes : local, source: "local" };
  }
}

function mergeStructured(local: VoiceDraft, ai: VoiceDraft | null): VoiceDraft {
  if (!ai) return finalizeRecipe(local);
  const localPacked = local.ingredients.some(looksPackedIngredient) || local.ingredients.length < 2;
  const ingredients = localPacked && ai.ingredients.length > local.ingredients.length ? ai.ingredients : local.ingredients;
  const steps = local.steps.length >= ai.steps.length ? local.steps : ai.steps;
  return finalizeRecipe({
    ...local,
    title: local.title && local.title !== "Untitled recipe" ? local.title : ai.title,
    description: local.description || ai.description,
    prep: local.prep || ai.prep,
    cook: local.cook || ai.cook,
    servings: local.servings || ai.servings,
    difficulty: local.difficulty ?? ai.difficulty,
    cuisine: local.cuisine || ai.cuisine,
    tags: local.tags.length ? local.tags : ai.tags,
    ingredients,
    steps,
  });
}

function fillFromLocal(ai: VoiceDraft, local: VoiceDraft, source: string): VoiceDraft {
  const aiPacked = ai.ingredients.some(looksPackedIngredient);
  const useLocalIngredients = local.ingredients.length > ai.ingredients.length || (aiPacked && local.ingredients.length >= ai.ingredients.length);
  return finalizeRecipe({
    ...ai,
    title: ai.title && ai.title !== "Untitled recipe" ? ai.title : local.title,
    description: ai.description || local.description,
    prep: ai.prep || local.prep,
    cook: ai.cook || local.cook,
    servings: ai.servings || local.servings,
    ingredients: useLocalIngredients ? local.ingredients : withLocalGroups(ai.ingredients, local.ingredients),
    steps: ai.steps.length === local.steps.length ? withLocalStepMeta(ai.steps, local.steps) : local.steps.length > ai.steps.length ? local.steps : ai.steps,
  }, source);
}

function withLocalGroups(ai: SpokenIngredient[], local: SpokenIngredient[]) {
  return ai.map((item, index) => ({
    ...item,
    group: item.group || local[index]?.group || "",
    note: item.note || local[index]?.note || "",
  }));
}

function withLocalStepMeta(ai: SpokenStep[], local: SpokenStep[]) {
  return ai.map((step, index) => ({
    ...step,
    title: step.title || local[index]?.title || "",
    note: step.note || local[index]?.note || "",
    minutes: step.minutes || local[index]?.minutes || "",
    body: step.body.length >= (local[index]?.body.length ?? 0) ? step.body : local[index]?.body || step.body,
  }));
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

function sanitize(raw: unknown, source: string): VoiceDraft | null {
  if (!raw || typeof raw !== "object") return null;
  const body = raw as Record<string, unknown>;
  const title = clip(body.title, 100);
  if (title.length < 3) return null;
  const ingredients = ingredientsOf(body.ingredients);
  const steps = stepsOf(body.steps);
  if (!ingredients.length || !steps.length) return null;
  const draft = finalizeRecipe({
    title,
    description: clip(body.description, 800),
    prep: num(body.prepMinutes, 0, 1440) || 15,
    cook: num(body.cookMinutes, 0, 1440),
    servings: num(body.servings, 1, 50) || 4,
    difficulty: body.difficulty === "medium" ? "medium" : body.difficulty === "chef" || body.difficulty === "hard" ? "chef" : "easy",
    cuisine: clip(body.cuisine, 24).toLowerCase(),
    tags: tagsOf(body.tags),
    ingredients,
    steps,
  }, source);
  if (draft.cuisine && !draft.tags.includes(draft.cuisine) && draft.tags.length < 8) draft.tags.unshift(draft.cuisine);
  return draft;
}

function ingredientsOf(value: unknown): SpokenIngredient[] {
  const rows = Array.isArray(value) ? value : typeof value === "string" ? [value] : [];
  const items: SpokenIngredient[] = [];
  for (const row of rows.slice(0, 60)) {
    if (typeof row === "string") {
      const name = clip(row, 160);
      if (name.length >= 2) items.push({ amount: "", unit: "", name, note: "", group: "" });
      continue;
    }
    if (!row || typeof row !== "object") continue;
    const item = row as Record<string, unknown>;
    const name = clip(item.name ?? item.item, 160);
    if (name.length < 2) continue;
    items.push({
      amount: clip(item.amount ?? item.quantity, 40),
      unit: clip(item.unit, 24),
      name,
      note: clip(item.prep ?? item.note, 240),
      group: clip(item.group ?? item.group_name ?? item.section, 80),
    });
  }
  return items;
}

function stepsOf(value: unknown): SpokenStep[] {
  if (!Array.isArray(value)) return [];
  const steps: SpokenStep[] = [];
  for (const row of value.slice(0, 40)) {
    if (!row || typeof row !== "object") continue;
    const item = row as Record<string, unknown>;
    const body = clip(item.body, 4000);
    const title = clip(item.title, 120);
    if (body.length < 3 && title.length < 3) continue;
    const minutes = item.timerMinutes == null || item.timerMinutes === "" ? "" : String(num(item.timerMinutes, 0, 1440) || "");
    steps.push({ title, body: body || title, minutes, note: clip(item.note, 1200) });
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
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : typeof value === "number" ? String(value).slice(0, max) : "";
}

function num(value: unknown, min: number, max: number) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(min, Math.min(max, Math.round(n)));
}

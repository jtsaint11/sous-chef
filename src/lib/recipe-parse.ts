import { organizeSpeech, type OrganizedRecipe, type SpokenIngredient, type SpokenStep } from "@/lib/dictate";

const FRACTIONS: Record<string, string> = {
  "½": "1/2",
  "¼": "1/4",
  "¾": "3/4",
  "⅓": "1/3",
  "⅔": "2/3",
  "⅛": "1/8",
  "⅜": "3/8",
  "⅝": "5/8",
  "⅞": "7/8",
};

const UNITS: Record<string, string> = {
  teaspoon: "tsp",
  teaspoons: "tsp",
  tsp: "tsp",
  tablespoon: "tbsp",
  tablespoons: "tbsp",
  tbsp: "tbsp",
  tbs: "tbsp",
  cup: "cup",
  cups: "cup",
  ounce: "oz",
  ounces: "oz",
  oz: "oz",
  pound: "lb",
  pounds: "lb",
  lb: "lb",
  lbs: "lb",
  gram: "g",
  grams: "g",
  g: "g",
  kilogram: "kg",
  kilograms: "kg",
  kg: "kg",
  milliliter: "ml",
  milliliters: "ml",
  ml: "ml",
  liter: "l",
  liters: "l",
  clove: "cloves",
  cloves: "cloves",
  pinch: "pinch",
  pinches: "pinch",
  bunch: "bunch",
  bunches: "bunch",
  slice: "slice",
  slices: "slice",
  can: "can",
  cans: "can",
};

const NOISE = /^(jump to recipe|print( recipe)?|pin recipe|save recipe|rate this|leave a comment|nutrition|calories|advertisement|you may also like|related recipes|copyright|all rights reserved|share this|follow me)\b/i;
const INGREDIENT_HEADER = /^(ingredients?|what you(?:'|’)ll need)\s*:?\s*$/i;
const STEP_HEADER = /^(instructions?|directions?|method|steps|preparation|how to make)\s*:?\s*$/i;
const SECTION = /^(for the .+|the .+|sauce|glaze|marinade|topping|dough|filling)\s*:?\s*$/i;

export function organizeNotes(raw: string): OrganizedRecipe & { difficulty?: "easy" | "medium" | "chef"; cuisine?: string } {
  const text = normalize(raw);
  const structured = parseStructured(text);
  if (structured.ingredients.length && structured.steps.length) return structured;
  const spoken = organizeSpeech(text);
  return {
    ...spoken,
    title: structured.title || spoken.title,
    description: structured.description || spoken.description,
    prep: structured.prep || spoken.prep,
    cook: structured.cook || spoken.cook,
    servings: structured.servings || spoken.servings,
    tags: structured.tags.length ? structured.tags : spoken.tags,
    ingredients: structured.ingredients.length ? structured.ingredients : spoken.ingredients,
    steps: structured.steps.length ? structured.steps : spoken.steps,
    difficulty: structured.difficulty,
    cuisine: structured.cuisine,
  };
}

function parseStructured(text: string) {
  const lines = text.split(/\n/).map((line) => line.trim()).filter(Boolean);
  let title = "";
  let description = "";
  let prep = 0;
  let cook = 0;
  let servings = 0;
  let difficulty: "easy" | "medium" | "chef" | undefined;
  let cuisine = "";
  const tags: string[] = [];
  const ingredients: SpokenIngredient[] = [];
  const steps: SpokenStep[] = [];
  let mode: "meta" | "ingredients" | "steps" = "meta";
  let section = "";

  for (const line of lines) {
    if (NOISE.test(line) || /^https?:\/\//i.test(line)) continue;
    const meta = readMeta(line);
    if (meta) {
      prep = meta.prep ?? prep;
      cook = meta.cook ?? cook;
      servings = meta.servings ?? servings;
      difficulty = meta.difficulty ?? difficulty;
      cuisine = meta.cuisine || cuisine;
      if (meta.cuisine && !tags.includes(meta.cuisine)) tags.push(meta.cuisine);
      continue;
    }
    if (INGREDIENT_HEADER.test(line)) {
      mode = "ingredients";
      continue;
    }
    if (STEP_HEADER.test(line)) {
      mode = "steps";
      section = "";
      continue;
    }
    if (SECTION.test(line) && mode !== "steps") {
      section = line.replace(/:$/, "").replace(/^for the\s+/i, "").trim().toLowerCase();
      mode = "ingredients";
      continue;
    }
    if (!title && mode === "meta" && line.length >= 3 && line.length <= 80 && !looksLikeIngredient(line) && !looksLikeStep(line)) {
      title = line.replace(/^#+\s*/, "");
      continue;
    }
    if (!description && mode === "meta" && title && line.length > 20 && !looksLikeIngredient(line) && !looksLikeStep(line)) {
      description = line.slice(0, 400);
      continue;
    }
    if (mode === "steps" || (mode !== "ingredients" && looksLikeStep(line) && !looksLikeIngredient(line))) {
      mode = "steps";
      for (const step of splitSteps(line)) steps.push(step);
      continue;
    }
    const pieces = mode === "ingredients" || looksLikeIngredient(line) || /\bs\s*&\s*p\b|\bevoo\b/i.test(line) ? splitIngredientLine(line) : [line];
    const ingredientLine = mode === "ingredients" || pieces.some((piece) => looksLikeIngredient(piece) || /^(s\s*&\s*p|evoo|salt and black pepper)\b/i.test(piece));
    let added = false;
    for (const piece of pieces) {
      const ingredient = parseIngredientLine(piece, section);
      if (!ingredient || !ingredientLine) continue;
      ingredients.push(ingredient);
      added = true;
    }
    if (added) mode = "ingredients";
  }

  if (!steps.length) {
    const block = lines.filter((line) => looksLikeStep(line)).join(" ");
    if (block) steps.push(...splitSteps(block));
  }

  return {
    title: title || "Untitled recipe",
    description,
    prep: prep || 15,
    cook,
    servings: servings || 4,
    tags: tags.slice(0, 8),
    ingredients: ingredients.slice(0, 40),
    steps: steps.slice(0, 24),
    difficulty,
    cuisine,
  };
}

function normalize(raw: string) {
  let text = raw.replace(/\r/g, "").replace(/[\u{1F300}-\u{1FAFF}]/gu, " ");
  for (const [glyph, value] of Object.entries(FRACTIONS)) text = text.split(glyph).join(value);
  text = text.replace(/(\d)\s+(1\/\d|2\/3|3\/4)/g, "$1 $2");
  return text.replace(/[ \t]+\n/g, "\n").trim();
}

function readMeta(line: string) {
  const prep = duration(line, /prep(?:\s*time)?/i);
  const cook = duration(line, /cook(?:\s*time)?|bake(?:\s*time)?/i);
  const total = duration(line, /total(?:\s*time)?/i);
  const serves = line.match(/\b(?:serves|servings|yield)\s*:?\s*(\d+)/i);
  const difficulty = /\b(easy|medium|hard|chef)\b/i.exec(line)?.[1]?.toLowerCase();
  const cuisine = line.match(/\b(?:cuisine|category)\s*:?\s*([a-z][a-z -]{2,22})/i)?.[1]?.trim().toLowerCase();
  if (prep == null && cook == null && total == null && !serves && !difficulty && !cuisine) return null;
  if (!/prep|cook|bake|total|serves|servings|yield|difficulty|cuisine|category|easy|medium|hard/i.test(line)) return null;
  return {
    prep: prep ?? undefined,
    cook: cook ?? (total != null && prep != null ? Math.max(0, total - prep) : undefined),
    servings: serves ? Number(serves[1]) : undefined,
    difficulty: difficulty === "hard" || difficulty === "chef" ? "chef" as const : difficulty === "medium" ? "medium" as const : difficulty === "easy" ? "easy" as const : undefined,
    cuisine,
  };
}

function duration(line: string, label: RegExp) {
  if (!label.test(line)) return null;
  const hours = line.match(/(\d+)\s*(?:hours?|hrs?|hr)\b/i);
  const minutes = line.match(/(\d+)\s*(?:minutes?|mins?|min)\b/i);
  if (!hours && !minutes) return null;
  return (hours ? Number(hours[1]) * 60 : 0) + (minutes ? Number(minutes[1]) : 0);
}

function looksLikeIngredient(line: string) {
  const text = line.replace(/^[-*•]\s*/, "");
  return /^(\d|1\/|2\/|3\/)/.test(text) || /\b(tsp|tbsp|cup|cups|oz|lb|lbs|g|ml|cloves?|pinch)\b/i.test(text);
}

function looksLikeStep(line: string) {
  const text = line.replace(/^(?:step\s*)?\d+\s*[.):]\s*/i, "");
  if (/^(?:step\s*)?\d+\s*[.):]/i.test(line)) return true;
  return /^(heat|preheat|sear|boil|stir|toss|bake|roast|simmer|mix|whisk|add|cook|serve|season|pour|combine|place|bring|let|remove|transfer|garnish|chop|slice|brown)\b/i.test(text) && /\b(the|until|minutes?|oven|skillet|pan|then)\b/i.test(text);
}

function splitIngredientLine(line: string) {
  const text = line.replace(/^[-*•]\s*/, "").trim();
  if (!text.includes(",")) return [text];
  const parts = text.split(",").map((part) => part.trim()).filter(Boolean);
  if (parts.length < 2) return [text];
  if (parts.some((part) => looksLikeIngredient(part)) && parts.every((part) => looksLikeIngredient(part) || /^(s\s*&\s*p|evoo|salt|pepper)\b/i.test(part) || /^[a-z]/i.test(part))) return parts;
  return [text];
}

function parseIngredientLine(raw: string, section: string): SpokenIngredient | null {
  let text = raw.replace(/^[-*•]\s*/, "").replace(/^(?:\d+[.)]\s+)/, "").trim();
  if (!text || text.length < 2) return null;
  text = text.replace(/\bs\s*&\s*p\b/gi, "salt and black pepper").replace(/\bevoo\b/gi, "extra-virgin olive oil");
  text = text.replace(/\bchuck\b/i, "beef chuck roast");
  const taste = text.match(/^(.+?)\s+to taste$/i);
  if (taste) return named("", "to taste", taste[1], "", section);
  const match = text.match(/^((?:\d+\s+)?\d+\/\d+|\d+\s*-\s*\d+|\d+(?:\.\d+)?)(?:\s+|(?=[A-Za-z]))(.*)$/);
  if (!match) {
    if (!/[a-z]/i.test(text) || looksLikeStep(text)) return null;
    return named("", "", text, "", section);
  }
  const amount = match[1].replace(/\s+/g, " ").trim();
  let rest = match[2].replace(/^of\s+/i, "").trim();
  let unit = "";
  const unitMatch = rest.match(/^([A-Za-z]+)\.?\s+(.*)$/);
  if (unitMatch && UNITS[unitMatch[1].toLowerCase()]) {
    unit = UNITS[unitMatch[1].toLowerCase()];
    rest = unitMatch[2].replace(/^of\s+/i, "");
  }
  const paren = rest.match(/^(.*?)\s*(\([^)]*\))\s*(.*)$/);
  let note = "";
  if (paren) {
    note = paren[2].replace(/[()]/g, "").trim();
    rest = `${paren[1]} ${paren[3]}`.trim();
  }
  const bits = rest.split(",").map((bit) => bit.trim()).filter(Boolean);
  if (!note && bits[1]) note = bits.slice(1).join(", ");
  return named(amount, unit, bits[0] || rest, note, section);
}

function named(amount: string, unit: string, name: string, note: string, section: string): SpokenIngredient | null {
  let clean = name.replace(/\s+/g, " ").trim();
  if (clean.length < 2) return null;
  if (section && !clean.toLowerCase().includes(section)) clean = `${clean} (for ${section})`;
  return { amount, unit, name: clean.slice(0, 80), note: note.slice(0, 40) };
}

function splitSteps(line: string): SpokenStep[] {
  const cleaned = line.replace(/^(?:step\s*)?\d+\s*[.):]\s*/i, "").trim();
  const pieces = cleaned.split(/(?<=\.)\s+(?=[A-Z])/);
  return pieces
    .map((piece) => piece.replace(/^(?:step\s*)?\d+\s*[.):]\s*/i, "").trim())
    .filter((piece) => piece.length > 2)
    .map((body) => {
      const timer = body.match(/(\d+)\s*(?:minutes?|mins?)\b/i);
      return { body: body.charAt(0).toUpperCase() + body.slice(1), minutes: timer?.[1] ?? "" };
    });
}

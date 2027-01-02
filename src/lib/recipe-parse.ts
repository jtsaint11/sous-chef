import { organizeSpeech, type OrganizedRecipe, type SpokenIngredient, type SpokenStep } from "@/lib/dictate";
import {
  explodePackedIngredients,
  isUsableTitle,
  polishDescription,
  polishTitle,
  restoreRecipeBreaks,
  stripDecorative,
} from "@/lib/recipe-split";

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
  liter: "L",
  liters: "L",
  litre: "L",
  litres: "L",
  l: "L",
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

const AMOUNT = String.raw`(?:\d+\s+\d+\s*\/\s*\d+|\d+\s*\/\s*\d+|\d+[½¼¾⅓⅔⅛⅜⅝⅞⅙⅚]|\d+(?:\.\d+)?|[½¼¾⅓⅔⅛⅜⅝⅞⅙⅚]|\d+\s*[-–—]\s*\d+)`;
const UNIT_WORDS = Object.keys(UNITS).sort((a, b) => b.length - a.length).join("|");
const NOISE = /^(jump to recipe|print( recipe)?|pin recipe|save recipe|rate this|leave a comment|nutrition|calories|advertisement|you may also like|related recipes|copyright|all rights reserved|share this|follow me)\b/i;
const INGREDIENT_HEADER = /^(ingredients?|what you(?:'|’)ll need)\s*:?\s*$/i;
const STEP_HEADER = /^(instructions?|directions?|method|steps|preparation|how to make)\s*:?\s*$/i;
const INLINE_INGREDIENT_HEADER = /^(ingredients?|what you(?:'|’)ll need)\s*:\s*(.+)$/i;
const INLINE_STEP_HEADER = /^(instructions?|directions?|method|steps|preparation|how to make)\s*:\s*(.+)$/i;
const STEP_NOTE = /^(?:the\s+)?(science|note|notes|tip|tips|why|cook'?s note|chef'?s note)\s*:/i;
const META_LINE = /^(prep(?:\s*time)?|cook(?:\s*time)?|bake(?:\s*time)?|total(?:\s*time)?|serves|servings|yield|difficulty|cuisine|category)\b/i;

export type ParsedRecipe = OrganizedRecipe & { difficulty?: "easy" | "medium" | "chef"; cuisine?: string };

export function organizeNotes(raw: string): ParsedRecipe {
  const text = normalize(raw);
  if (looksLikeSpeech(raw) || looksLikeSpeech(text)) {
    const spoken = organizeSpeech(raw);
    return fillMissingMeta(
      {
        ...spoken,
        title: spoken.title,
        description: spoken.description,
        difficulty: undefined,
        cuisine: "",
      },
      text,
    );
  }
  const commaNotes = parseCommaNotes(text);
  if (commaNotes) return fillMissingMeta(commaNotes, text);
  const structured = parseStructured(text);
  if (structured.ingredients.length && structured.steps.length && !structured.ingredients.some((item) => item.name.split(" ").length > 12)) {
    return fillMissingMeta(structured, text);
  }
  const spoken = organizeSpeech(text);
  return fillMissingMeta(
    {
      ...spoken,
      title: structured.title && structured.title !== "Untitled recipe" ? structured.title : spoken.title,
      description: structured.description || spoken.description,
      prep: structured.prep || spoken.prep,
      cook: structured.cook || spoken.cook,
      servings: structured.servings || spoken.servings,
      tags: structured.tags.length ? structured.tags : spoken.tags,
      ingredients: structured.ingredients.length ? structured.ingredients : spoken.ingredients,
      steps: structured.steps.length ? structured.steps : spoken.steps,
      difficulty: structured.difficulty,
      cuisine: structured.cuisine,
    },
    text,
  );
}

export function finalizeRecipe(recipe: ParsedRecipe, source = ""): ParsedRecipe {
  return fillMissingMeta(
    {
      ...recipe,
      ingredients: explodePackedIngredients(recipe.ingredients, parseIngredientLine),
      steps: recipe.steps.map((step) => finishStep(step)),
    },
    source || `${recipe.title}\n${recipe.description}`,
  );
}

export function looksLikeStructuredRecipe(raw: string) {
  const text = normalize(raw);
  return INGREDIENT_HEADER.test(text.split("\n").find((line) => line.trim()) ?? "") || /\ningredients?\s*$/im.test(text) || (/^\s*ingredients?\s*$/im.test(text) && /^\s*(method|instructions?|directions?|steps)\s*$/im.test(text));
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
  let group = "";
  let current: SpokenStep | null = null;

  const pushStep = () => {
    if (!current) return;
    if (current.body.trim() || current.title?.trim()) steps.push(finishStep(current));
    current = null;
  };

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? "";
    if (NOISE.test(line) || /^https?:\/\//i.test(line)) continue;
    if (META_LINE.test(line) || /^(prep|cook|bake|total)\b/i.test(line)) {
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
    }
    const inlineIngredients = line.match(INLINE_INGREDIENT_HEADER);
    if (INGREDIENT_HEADER.test(line) || inlineIngredients) {
      pushStep();
      mode = "ingredients";
      group = "";
      if (inlineIngredients?.[2]) {
        for (const chunk of inlineIngredients[2].split(/\s*;\s*|\s*,\s*(?=(?:\d|[½¼¾]))/)) {
          const ingredient = parseIngredientLine(chunk, group);
          if (ingredient) ingredients.push(ingredient);
        }
      }
      continue;
    }
    const inlineSteps = line.match(INLINE_STEP_HEADER);
    if (STEP_HEADER.test(line) || inlineSteps) {
      pushStep();
      mode = "steps";
      group = "";
      if (inlineSteps?.[2]) {
        current = startStep(inlineSteps[2]);
      }
      continue;
    }
    if (!title && mode === "meta" && isDishTitle(line, lines[i + 1] ?? "") && !looksLikeBareIngredient(line)) {
      title = line.replace(/^#+\s*/, "").replace(/[.]+$/, "");
      continue;
    }
    if (mode !== "steps" && isSectionHeading(line, lines[i + 1] ?? "")) {
      group = cleanHeading(line);
      mode = "ingredients";
      continue;
    }
    if (!title && mode === "meta" && line.length >= 3 && line.length <= 90 && !looksLikeIngredient(line) && !looksLikeNumberedStep(line) && !looksLikeBareIngredient(line)) {
      title = line.replace(/^#+\s*/, "").replace(/[.]+$/, "");
      continue;
    }
    if (mode === "meta" && looksLikeBareIngredient(line)) mode = "ingredients";
    if (!description && mode === "meta" && title && line.length > 20 && !looksLikeIngredient(line) && !looksLikeNumberedStep(line)) {
      description = line.slice(0, 800);
      continue;
    }
    if (mode === "ingredients" && looksLikeStep(line) && !looksLikeIngredient(line) && !looksLikeBareIngredient(line)) {
      pushStep();
      mode = "steps";
    }
    if (mode === "steps" || looksLikeNumberedStep(line) || (mode !== "ingredients" && looksLikeStep(line) && !looksLikeIngredient(line))) {
      mode = "steps";
      if (looksLikeNumberedStep(line)) {
        pushStep();
        current = startStep(line);
        continue;
      }
      if (!current) current = { body: "", minutes: "", title: "", note: "" };
      if (isSectionHeading(line, lines[i + 1] ?? "") && looksLikeNumberedStep(lines[i + 1] ?? "")) continue;
      if (isStepNote(line)) {
        current.note = joinText(current.note, cleanNote(line));
        continue;
      }
      if (/^[-*•●▪]\s+\S/.test(line) && (current.body || current.title)) {
        pushStep();
        current = startStep(stripBullet(line));
        continue;
      }
      current.body = joinText(current.body, stripBullet(line));
      if (!current.minutes) current.minutes = timerFrom(current.body);
      continue;
    }
    const packed = explodePackedIngredients(
      [{ amount: "", unit: "", name: line, note: "", group }],
      parseIngredientLine,
    );
    if (packed.length > 1) {
      ingredients.push(...packed);
      mode = "ingredients";
      continue;
    }
    const ingredient = parseIngredientLine(line, group);
    if (ingredient) {
      ingredients.push(ingredient);
      mode = "ingredients";
    }
  }
  pushStep();

  if (!steps.length) {
    const block = lines.filter((line) => looksLikeNumberedStep(line) || looksLikeStep(line)).join("\n");
    if (block) steps.push(...parseStructured(`Method\n${block}`).steps);
  }

  return {
    title: title || "Untitled recipe",
    description,
    prep,
    cook,
    servings,
    tags: tags.slice(0, 8),
    ingredients: explodePackedIngredients(ingredients, parseIngredientLine).slice(0, 60),
    steps: steps.slice(0, 40),
    difficulty,
    cuisine,
  };
}

function fillMissingMeta(recipe: ParsedRecipe, text: string): ParsedRecipe {
  const ingredients = explodePackedIngredients(recipe.ingredients, parseIngredientLine).filter((item) => !looksLikeStepIngredient(item));
  const steps = recipe.steps.length ? recipe.steps : stepsFromIngredientLeak(recipe.ingredients);
  const inferred = inferTitle(ingredients, steps, text);
  const candidate = recipe.title && recipe.title !== "Untitled recipe" ? recipe.title : inferred;
  const title = polishTitle(isUsableTitle(candidate) ? candidate : inferred, inferred);
  const description = polishDescription(recipe.description, title, ingredients, steps);
  const cleanedSteps = steps.map((step) => ({
    ...step,
    title: stripDecorative(step.title ?? "").replace(/[!]+$/g, "").trim(),
    body: stripDecorative(step.body).replace(/\s+!+/g, "").trim(),
  }));
  const cook = recipe.cook || sumStepMinutes(steps);
  const prep = recipe.prep || (ingredients.length >= 10 ? 20 : 15);
  const servings = recipe.servings || inferServings(ingredients);
  const difficulty = recipe.difficulty ?? inferDifficulty(ingredients, steps, cook);
  const tags = recipe.tags.length ? recipe.tags : inferTags(title, ingredients, prep, cook);
  return { ...recipe, title, description, prep, cook, servings, difficulty, tags, ingredients, steps: cleanedSteps };
}

function normalize(raw: string) {
  const decoded = decodeEntities(raw).replace(/\r/g, "");
  const text = restoreRecipeBreaks(decoded.replace(/#[\p{L}\p{N}_]+/gu, " ").replace(/\b(follow for more(?: recipes)?|link in bio)\b/gi, " "));
  return text.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

function decodeEntities(value: string) {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">");
}

function readMeta(line: string) {
  if (!META_LINE.test(line) && !/^(prep|cook|bake|total)\b/i.test(line)) return null;
  const prep = duration(line, /prep(?:\s*time)?/i);
  const cook = duration(line, /cook(?:\s*time)?|bake(?:\s*time)?/i);
  const total = duration(line, /total(?:\s*time)?/i);
  const serves = line.match(/\b(?:serves|servings|yield)\s*:?\s*(\d+)/i);
  const difficulty = /\b(easy|medium|hard|chef)\b/i.exec(line)?.[1]?.toLowerCase();
  const cuisine = line.match(/\b(?:cuisine|category)\s*:?\s*([a-z][a-z -]{2,22})/i)?.[1]?.trim().toLowerCase();
  if (prep == null && cook == null && total == null && !serves && !difficulty && !cuisine) return null;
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

function looksLikeSpeech(text: string) {
  return /\b(you(?:'|’)ll need|you will need|okay so|this is my|i call (?:it|this))\b/i.test(text);
}

function parseCommaNotes(text: string): ParsedRecipe | null {
  if (text.includes("\n") && text.split("\n").filter(Boolean).length > 3) return null;
  const match = text.match(/^(.{8,80}?)\.\s+([\s\S]+)$/);
  if (!match) return null;
  const foods = (match[1] ?? "").split(/\s*,\s*|\s+and\s+/i).map((part) => part.trim()).filter(Boolean);
  if (foods.length < 3 || foods.some((food) => food.split(" ").length > 4 || /\d/.test(food))) return null;
  const method = (match[2] ?? "").trim();
  if (!method || !/(sear|add|cook|bake|toss|stir|finish|roast|boil|mix)/i.test(method)) return null;
  const ingredients = foods.map((name) => parseIngredientLine(name, "")).filter((item): item is SpokenIngredient => Boolean(item));
  const steps = method.split(/\s*,\s*(?=(?:add|sear|cook|bake|toss|stir|finish|roast|boil|mix)\b)/i).map((body) => finishStep({ title: "", body: body.trim(), minutes: "", note: "" }));
  if (ingredients.length < 3 || !steps.length) return null;
  return {
    title: "",
    description: "",
    prep: 0,
    cook: 0,
    servings: 0,
    tags: [],
    ingredients,
    steps,
  };
}

function isDishTitle(line: string, next: string) {
  const text = cleanHeading(line);
  if (!isUsableTitle(text) || looksLikeIngredient(text) || looksLikeNumberedStep(text)) return false;
  if (/^for the\b/i.test(text)) return false;
  if (/^the\b/i.test(text) && !/\b(best|easiest|ultimate|viral|recipe)\b/i.test(text)) return false;
  if (INGREDIENT_HEADER.test(next) || STEP_HEADER.test(next) || INLINE_INGREDIENT_HEADER.test(next)) return true;
  if (/^(the\s+)?(best|easiest|ultimate|viral)\b/i.test(text)) return true;
  if (looksLikeIngredient(next) || /^[-*•]/.test(next)) return text.split(" ").length <= 8;
  return text.split(" ").length >= 3;

}

function isSectionHeading(line: string, next: string) {
  const text = cleanHeading(line);
  if (!text || text.length > 70) return false;
  if (looksLikeIngredient(text) || looksLikeNumberedStep(text) || STEP_NOTE.test(text) || looksLikeBareIngredient(text)) return false;
  if (INGREDIENT_HEADER.test(next) || STEP_HEADER.test(next) || INLINE_INGREDIENT_HEADER.test(next)) return false;
  if (/[.!?]$/.test(text) && text.split(" ").length > 6) return false;
  if (/^for the\b/i.test(text)) return true;
  if (/^the\b/i.test(text) && (looksLikeIngredient(next) || /^[-*•]/.test(next) || isSectionHeadingName(next))) return true;
  if (/^[A-Z][A-Za-z0-9 &'’/+()-]{2,}$/.test(text) && looksLikeIngredient(next)) return Boolean(next);
  return Boolean(next) && looksLikeIngredient(next) && !looksLikeIngredient(text) && text.split(" ").length <= 6 && !/\bto taste\b/i.test(text);
}

function isSectionHeadingName(line: string) {
  return /^(for the|the)\b/i.test(cleanHeading(line));
}

function looksLikeBareIngredient(line: string) {
  const text = stripBullet(line);
  if (!text || looksLikeStep(text) || looksLikeNumberedStep(text)) return false;
  if (/\bto taste\b/i.test(text)) return true;
  if (/^(for the|the)\b/i.test(text)) return false;
  if (/^[A-Z]/.test(text) && !looksLikeIngredient(text)) return false;
  return /^[a-z][a-z0-9 &'’/-]{1,40}$/.test(text) && text.split(" ").length <= 4 && !/[.!?]/.test(text);
}

function looksLikeStepIngredient(item: SpokenIngredient) {
  return looksLikeStep(item.name) && item.name.split(" ").length >= 6;
}

function stepsFromIngredientLeak(items: SpokenIngredient[]) {
  return items.filter(looksLikeStepIngredient).map((item) => finishStep({ title: "", body: item.name, minutes: "", note: item.note }));
}

function cleanHeading(line: string) {
  return stripBullet(line).replace(/:$/, "").trim();
}

function looksLikeIngredient(line: string) {
  const text = stripBullet(line);
  return new RegExp(`^(${AMOUNT})\\b`, "i").test(text) || new RegExp(`\\b(${UNIT_WORDS})\\b`, "i").test(text);
}

function looksLikeNumberedStep(line: string) {
  return /^(?:step\s*)?\d+\s*[.):]\s+\S/i.test(line);
}

function looksLikeStep(line: string) {
  const text = stripBullet(line).replace(/^(?:step\s*)?\d+\s*[.):]\s*/i, "");
  return /^(heat|preheat|sear|boil|stir|toss|bake|roast|simmer|mix|whisk|add|cook|serve|season|pour|combine|place|bring|let|remove|transfer|garnish|chop|slice|brown|pat|render|build|deglaze|wilt|scoop|mash|discard)\b/i.test(text);
}

function isStepNote(line: string) {
  return STEP_NOTE.test(stripBullet(line));
}

function parseIngredientLine(raw: string, group: string): SpokenIngredient | null {
  let text = stripBullet(raw).replace(/^(?:\d+[.)]\s+)/, "").replace(/[.;]+$/, "").trim();
  if (!text || text.length < 2) return null;
  if (/^(for the|the)\b/i.test(text) && !looksLikeIngredient(text) && text.split(" ").length <= 8) return null;
  if (looksLikeStep(text) && text.split(" ").length >= 6) return null;
  text = text.replace(/\bs\s*&\s*p\b/gi, "salt and black pepper").replace(/\bevoo\b/gi, "extra-virgin olive oil");
  const taste = text.match(/^(.+?)\s+to taste$/i);
  if (taste && !new RegExp(`^(${AMOUNT})\\b`).test(text)) {
    return named("", "to taste", taste[1] ?? "", "", group);
  }
  const match = text.match(new RegExp(`^(${AMOUNT})(?:\\s+|(?=[A-Za-zµ]))(.*)$`));
  if (!match) {
    if (!/[a-z]/i.test(text) || looksLikeNumberedStep(text) || isStepNote(text)) return null;
    return named("", "", text, "", group);
  }
  const amount = (match[1] ?? "").replace(/\s+/g, " ").trim();
  let rest = (match[2] ?? "").replace(/^of\s+/i, "").trim();
  let unit = "";
  const unitMatch = rest.match(new RegExp(`^(${UNIT_WORDS})\\b\\.?\\s*(.*)$`, "i"));
  if (unitMatch && UNITS[unitMatch[1]!.toLowerCase()]) {
    unit = UNITS[unitMatch[1]!.toLowerCase()] ?? "";
    rest = (unitMatch[2] ?? "").replace(/^of\s+/i, "").trim();
  }
  let dual = "";
  const dualMatch = rest.match(/^\(([^)]+)\)\s*(.*)$/);
  if (dualMatch && looksLikeMeasure(dualMatch[1] ?? "")) {
    dual = (dualMatch[1] ?? "").trim();
    rest = (dualMatch[2] ?? "").trim();
  }
  const { name, prep } = splitNameAndPrep(rest);
  const note = [dual, prep].filter(Boolean).join("; ");
  return named(amount, unit, name, note, group);
}

function looksLikeMeasure(value: string) {
  return new RegExp(`(?:${AMOUNT}|\\b(?:${UNIT_WORDS}|cans?|oz|lb|lbs)\\b)`, "i").test(value);
}

function splitNameAndPrep(rest: string) {
  const text = rest.replace(/\s+/g, " ").trim();
  if (!text) return { name: "", prep: "" };
  const comma = commaOutsideParens(text);
  if (comma > 0) {
    const head = text.slice(0, comma).trim();
    const tail = text.slice(comma + 1).trim();
    if (looksLikePrep(tail)) return { name: head, prep: tail };
    return { name: text, prep: "" };
  }
  return { name: text, prep: "" };
}

function commaOutsideParens(text: string) {
  let depth = 0;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (char === "(") depth += 1;
    else if (char === ")") depth = Math.max(0, depth - 1);
    else if (char === "," && depth === 0) return i;
  }
  return -1;
}

function looksLikePrep(value: string) {
  return /^(plus|about|optional|for serving|finely|roughly|thinly|peeled|diced|minced|sliced|chopped|drained|rinsed|warmed|melted|softened|divided|torn|ribboned|zested|juiced|crushed|grated|trimmed|halved|quartered|cubed|beaten|sifted|packed|room temp|at room|stems|or more)\b/i.test(value);
}

function named(amount: string, unit: string, name: string, note: string, group: string): SpokenIngredient | null {
  const clean = name.replace(/\s+/g, " ").trim();
  if (clean.length < 2) return null;
  return {
    amount: amount.slice(0, 40),
    unit: unit.slice(0, 24),
    name: clean.slice(0, 160),
    note: note.slice(0, 240),
    group: group.slice(0, 80),
  };
}

function startStep(line: string): SpokenStep {
  const cleaned = line.replace(/^(?:step\s*)?\d+\s*[.):]\s*/i, "").trim();
  const titled = cleaned.match(/^(.{3,80}?)\s*[:(]\s*(?:about\s*)?(\d+(?:\s*[-–—]\s*\d+)?)\s*(minutes?|mins?|hours?|hrs?)\)?\.?$/i)
    ?? cleaned.match(/^(.{3,80}?)\.\s*$/);
  if (titled && cleaned.length <= 90 && !/[.!?].+\S/.test(cleaned.replace(/\([^)]*\)/g, ""))) {
    const title = (titled[1] ?? cleaned).replace(/[.:]\s*$/, "").trim();
    return { title, body: "", minutes: timerFrom(cleaned), note: "" };
  }
  const first = cleaned.match(/^(.{3,80}?[.!?])\s+(.+)$/);
  if (first && first[1] && first[1].split(" ").length <= 10) {
    return { title: first[1].replace(/[.:]\s*$/, "").trim(), body: first[2] ?? "", minutes: timerFrom(cleaned), note: "" };
  }
  return { title: "", body: cleaned, minutes: timerFrom(cleaned), note: "" };
}

function finishStep(step: SpokenStep): SpokenStep {
  const body = step.body.trim() || step.title?.trim() || "";
  return {
    title: (step.title ?? "").slice(0, 120),
    body: body.slice(0, 4000),
    minutes: step.minutes || timerFrom(`${step.title ?? ""} ${body}`),
    note: (step.note ?? "").slice(0, 1200),
  };
}

function timerFrom(text: string) {
  const range = text.match(/(\d+)\s*[-–—]\s*(\d+)\s*(minutes?|mins?|hours?|hrs?)\b/i);
  if (range) {
    const high = Number(range[2]);
    return /hour|hr/i.test(range[3] ?? "") ? String(high * 60) : String(high);
  }
  const single = text.match(/(\d+)\s*(minutes?|mins?|hours?|hrs?)\b/i);
  if (!single) return "";
  const value = Number(single[1]);
  return /hour|hr/i.test(single[2] ?? "") ? String(value * 60) : String(value);
}

function inferTitle(ingredients: SpokenIngredient[], steps: SpokenStep[], text: string) {
  const firstLine = text.split("\n").map((line) => stripDecorative(line)).find((line) => isUsableTitle(line) && !looksLikeIngredient(line) && !INGREDIENT_HEADER.test(line) && !STEP_HEADER.test(line) && !/^(for the|the)\b/i.test(line));
  if (firstLine) return firstLine;
  const names = ingredients.filter((item) => !looksLikeStepIngredient(item)).map((item) => item.name.toLowerCase());
  const blob = `${text} ${names.join(" ")} ${steps.map((step) => `${step.title ?? ""} ${step.body}`).join(" ")}`.toLowerCase();
  const protein = names.find((name) => /chicken|beef|pork|shrimp|salmon|tofu|turkey|lamb/.test(name) && !/stock|broth|fat|bouillon/.test(name));
  const bean = names.find((name) => /bean|lentil|chickpea/.test(name));
  const starch = names.find((name) => /\brice\b|pasta|potato|noodle/.test(name));
  const soup = /\bsoup\b|\bbroth\b|\bstock\b/.test(blob);
  const proteinLabel = protein ? titleCase(shortName(protein).replace(/\b(thighs?|breasts?|wings?|drumsticks?)\b/gi, "").trim() || shortName(protein)) : "";
  const beanLabel = bean ? titleCase(shortName(bean).replace(/s$/i, "")) : "";
  const starchLabel = starch ? titleCase(shortName(starch).replace(/long-grain white /i, "")) : "";
  const bits = [proteinLabel, beanLabel, starchLabel].filter(Boolean);
  if (soup && bits.length) return `${bits.join(", ").replace(/, ([^,]*)$/, " and $1")} Soup`;
  if (bits.length) return bits.join(" ");
  const first = ingredients.find((item) => !looksLikeStepIngredient(item))?.name;
  return first ? titleCase(shortName(first)) : "Untitled recipe";
}

function inferServings(ingredients: SpokenIngredient[]) {
  const protein = ingredients.find((item) => /chicken|beef|pork|turkey|lamb/.test(item.name.toLowerCase()) && /lb|g|kg/.test(item.unit));
  if (protein?.unit === "lb") {
    const n = Number(protein.amount);
    if (n >= 1) return Math.max(2, Math.min(8, Math.round(n * 2.5)));
  }
  if (protein?.unit === "g") {
    const n = Number(protein.amount);
    if (n >= 400) return Math.max(2, Math.min(8, Math.round(n / 170)));
  }
  return 4;
}

function inferDifficulty(ingredients: SpokenIngredient[], steps: SpokenStep[], cook: number) {
  if (steps.length >= 6 || cook >= 50 || ingredients.length >= 16) return "medium" as const;
  return "easy" as const;
}

function inferTags(title: string, ingredients: SpokenIngredient[], prep: number, cook: number) {
  const blob = `${title} ${ingredients.map((item) => item.name).join(" ")}`.toLowerCase();
  const tags: string[] = [];
  if (prep + cook > 0 && prep + cook <= 30) tags.push("under 30m");
  if (/pepper flake|chili|spicy/.test(blob)) tags.push("spicy");
  if (/lemon|lime|citrus/.test(blob)) tags.push("florida citrus");
  if (/chicken|beef|pork|turkey/.test(blob)) tags.push("high protein");
  if (/dutch oven|one[- ]pot|soup/.test(blob)) tags.push("one-pan");
  return tags.slice(0, 8);
}

function sumStepMinutes(steps: SpokenStep[]) {
  return steps.reduce((total, step) => total + (Number(step.minutes) || 0), 0);
}

function shortName(name: string) {
  return name
    .replace(/\(.*?\)/g, "")
    .replace(/\b(bone-in|skin-on|boneless|skinless|fresh|dried|low-sodium)\b/gi, "")
    .replace(/,/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function titleCase(value: string) {
  return value
    .split(" ")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function stripBullet(line: string) {
  return line.replace(/^[-*•●▪]\s*/, "").trim();
}

function cleanNote(line: string) {
  return stripBullet(line).replace(/\s+/g, " ").trim();
}

function joinText(left: string | undefined, right: string) {
  return [left?.trim(), right.trim()].filter(Boolean).join(" ");
}

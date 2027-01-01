import { CATALOG } from "@/lib/catalog";

export type SpokenIngredient = { amount: string; unit: string; name: string; note: string; group?: string };
export type SpokenStep = { body: string; minutes: string; title?: string; note?: string };

export type OrganizedRecipe = {
  title: string;
  description: string;
  prep: number;
  cook: number;
  servings: number;
  tags: string[];
  ingredients: SpokenIngredient[];
  steps: SpokenStep[];
};

const WORDS: Record<string, string> = {
  a: "1",
  an: "1",
  one: "1",
  two: "2",
  three: "3",
  four: "4",
  five: "5",
  six: "6",
  seven: "7",
  eight: "8",
  nine: "9",
  ten: "10",
  eleven: "11",
  twelve: "12",
};

const PREPS = ["minced", "diced", "sliced", "chopped", "zested", "melted", "halved"];

const FILLER = /\b(um+|uh+|er+|you know|okay so then|okay so|ok so|sort of|kind of|basically|actually|like)\b/gi;

export function organizeSpeech(raw: string): OrganizedRecipe {
  const text = raw.replace(FILLER, " ").replace(/,\s*,/g, ",").replace(/\s+/g, " ").trim();
  const intro = text.split(/you(?:'ll| will) need|\bfirst\b/i)[0] ?? text;
  const title = titleFrom(intro);
  const prep = minutesNear(intro, /prep/);
  const cook = minutesNear(intro, /cook/);
  const servings = numberNear(intro, /serves?/);
  const ingredients = dedupeIngredients([...ingredientsFrom(text), ...ingredientsMentioned(text)]);
  const steps = stepsFrom(text).map(polishStep);
  return {
    title,
    description: "",
    prep: prep || 15,
    cook: cook || 0,
    servings: servings || 4,
    tags: tagsFrom(text, title, ingredients, prep || 15, cook || 0),
    ingredients,
    steps,
  };
}

function titleFrom(text: string) {
  const named = text.match(/\b(?:this is my|this is|i call (?:it|this)|called)\s+([^.]{3,80}?)(?=,|\.| takes| you'll| you will|$)/i);
  const raw = named?.[1] ?? text.split(/[.]/)[0] ?? "";
  const cleaned = raw.replace(/\b(takes|you'll|you will|serves).*$/i, "").replace(/^okay so\s+/i, "").trim();
  return titleCase(cleaned.slice(0, 80));
}

function minutesNear(text: string, kind: RegExp) {
  const patterns = [
    new RegExp(`(\\d+|${wordAlt()})\\s+minutes?(?:\\s+of)?\\s+${kind.source}`, "i"),
    new RegExp(`${kind.source}(?:[^.]{0,24})?(\\d+|${wordAlt()})\\s+minutes?`, "i"),
    new RegExp(`(\\d+|${wordAlt()})\\s+(?:minutes?\\s+)?(?:to\\s+)?${kind.source}`, "i"),
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    const value = match?.[1] ?? match?.[2];
    if (value) return clamp(wordNum(value), 0, 1440);
  }
  return 0;
}

function numberNear(text: string, kind: RegExp) {
  const match = text.match(new RegExp(`${kind.source}\\s+(\\d+|${wordAlt()})`, "i"));
  return match ? clamp(wordNum(match[1]), 1, 50) : 0;
}

function ingredientsFrom(text: string) {
  const section = text.match(/you(?:'ll| will) need\s+([^.]+)/i)?.[1] ?? text.match(/ingredients?(?:\s+are|:)\s+([^.]+)/i)?.[1] ?? "";
  if (!section) return [];
  return section
    .split(/,|\band\b/i)
    .map((part) => part.trim())
    .filter((part) => part.length > 1)
    .map(parseSpokenIngredient)
    .filter((item) => item.name.length > 1);
}

function parseSpokenIngredient(raw: string): SpokenIngredient {
  let text = raw.replace(/^(and|plus|also)\s+/i, "").trim();
  const prep = text.match(new RegExp(`\\b(${PREPS.join("|")})\\b`, "i"));
  const note = prep ? prep[1].toLowerCase() : "";
  text = text.replace(new RegExp(`\\b(${PREPS.join("|")})\\b`, "i"), "").replace(/\s+/g, " ").trim();
  const loose = text.match(/^(?:some|a bit of|a little)\s+(.+)$/i);
  if (loose) return { amount: "", unit: "", name: cleanName(loose[1]), note };
  const pinch = text.match(/^(?:a\s+)?pinch of\s+(.+)$/i);
  if (pinch) return { amount: "", unit: "pinch", name: cleanName(pinch[1]), note };
  const squeeze = text.match(/^(?:a\s+)?squeeze of\s+(.+)$/i);
  if (squeeze) return { amount: "", unit: "", name: cleanName(squeeze[1]), note };
  const drizzle = text.match(/^(?:a\s+)?drizzle of\s+(.+)$/i);
  if (drizzle) return { amount: "", unit: "", name: cleanName(drizzle[1]), note: note || "" };
  const measured = text.match(new RegExp(`^(\\d+|${wordAlt()})\\s+(pounds?|lbs?|ounces?|oz|cups?|tablespoons?|tbsp|teaspoons?|tsp|cloves?|bunches?|slices?|grams?|g)\\s+(?:of\\s+)?(.+)$`, "i"));
  if (measured) return { amount: wordNum(measured[1]), unit: unitWord(measured[2]), name: cleanName(measured[3]), note };
  return { amount: "", unit: "", name: cleanName(text.replace(/^(?:a|an)\s+/i, "")), note };
}

function ingredientsMentioned(text: string) {
  const found: SpokenIngredient[] = [];
  const lower = text.toLowerCase();
  const names = [...CATALOG].sort((a, b) => b.name.length - a.name.length);
  let rest = lower;
  for (const item of names) {
    const needle = item.name.toLowerCase();
    const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const where = new RegExp(`\\b${escaped}\\b`, "i");
    if (!where.test(rest)) continue;
    const spoken = measureBefore(text, needle);
    found.push(
      spoken ?? {
        amount: item.amount,
        unit: item.unit,
        name: item.name,
        note: item.note,
      },
    );
    rest = rest.replace(where, " ");
  }
  return found;
}

function measureBefore(text: string, needle: string) {
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const found = new RegExp(`\\b${escaped}\\b`, "i").exec(text);
  if (!found) return null;
  const at = found.index;
  const after = text.slice(at + found[0].length, at + found[0].length + 8);
  if (/^\s+juice\b/i.test(after)) return { amount: "", unit: "", name: titleCase(needle), note: "juiced" };
  const window = text.slice(Math.max(0, at - 56), at).toLowerCase();
  const prep = window.slice(-24).match(/\b(minced|diced|sliced|chopped|zested|halved)\b/)?.[1] ?? "";
  const measured = window.match(/(\d+|a couple|a few|two|three|four)\s+(tablespoons?|teaspoons?|cups?|cloves?|pounds?|lbs?|ounces?)\s+of\s*$/i);
  if (measured) {
    const amount = measured[1].toLowerCase() === "a couple" || measured[1].toLowerCase() === "two" ? "2" : measured[1].toLowerCase() === "a few" || measured[1].toLowerCase() === "three" ? "3" : measured[1].toLowerCase() === "four" ? "4" : wordNum(measured[1]);
    return { amount, unit: unitWord(measured[2]), name: titleCase(needle), note: prep };
  }
  const vague = window.match(/(?:some|a splash of|a squeeze of|a handful of|a bit of)(?:\s+(minced|diced|sliced|chopped|zested|halved))?\s*$/i);
  if (vague) {
    return { amount: "", unit: "", name: titleCase(needle), note: vague[1]?.toLowerCase() || prep };
  }
  if (/a pinch of\s*$/i.test(window)) return { amount: "", unit: "pinch", name: titleCase(needle), note: prep };
  return null;
}

function dedupeIngredients(items: SpokenIngredient[]) {
  const seen = new Set<string>();
  const next: SpokenIngredient[] = [];
  for (const item of items) {
    const key = item.name.toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    next.push(item);
  }
  return next;
}

function polishStep(step: SpokenStep): SpokenStep {
  let body = step.body
    .replace(FILLER, " ")
    .replace(/\b(throw in|toss in|chuck in)\b/gi, "Add")
    .replace(/\s+/g, " ")
    .trim();
  body = body.replace(/^(and|then|so|now)\s+/i, "");
  if (!/^[A-Z]/.test(body)) body = sentence(body);
  if (body && !/^[A-Z]/.test(body)) body = sentence(body);
  return { body, minutes: step.minutes };
}

function stepsFrom(text: string) {
  const after = text.split(/you(?:'ll| will) need\s+[^.]*\.?\s*/i)[1] ?? "";
  const source = (after || text).replace(/^(?:okay[, ]+|so[, ]+)/i, "");
  const pieces = source
    .replace(/\b(?:first|to start)\b/i, "")
    .split(/\s*,?\s*\b(?:then|next|after that|finally)\b\s*|,\s+(?=(?:add|sear|heat|cook|finish|stir|toss|bake|simmer|rest|preheat|whisk|mix)\b)|\s+\band\b\s+(?=(?:finish|add|sear|heat|cook|stir|toss|bake|simmer|rest|preheat|whisk|mix)\b)/i)
    .map((part) => part.replace(/^[,.\s]+|[,.\s]+$/g, "").trim())
    .filter((part) => part.length > 8 && !/you(?:'ll| will) need|minutes prep|serves/i.test(part));
  return pieces.slice(0, 16).map((body) => {
    const timer = body.match(/(\d+)\s*-?\s*minutes?/i);
    return { body: sentence(body), minutes: timer ? timer[1] : "" };
  });
}

function tagsFrom(text: string, title: string, ingredients: SpokenIngredient[], prep: number, cook: number) {
  const blob = `${title} ${text} ${ingredients.map((item) => item.name).join(" ")}`.toLowerCase();
  const tags: string[] = [];
  if (/weeknight/.test(blob)) tags.push("weeknight");
  if (prep + cook > 0 && prep + cook <= 30) tags.push("under 30m");
  if (/chili|spicy|pepper flake|calabrian/.test(blob)) tags.push("spicy");
  if (/lemon|lime|orange|citrus|grapefruit/.test(blob)) tags.push("florida citrus");
  if (/shrimp|fish|salmon|scallop|crab|oyster/.test(blob)) tags.push("seafood");
  if (/skillet|one pan|one-pan/.test(blob)) tags.push("one-pan");
  if (/grill/.test(blob)) tags.push("grill");
  if (/vegetarian|tofu|no meat/.test(blob)) tags.push("vegetarian");
  return tags.slice(0, 8);
}

function wordAlt() {
  return Object.keys(WORDS).join("|");
}

function wordNum(raw: string) {
  return WORDS[raw.toLowerCase()] ?? raw;
}

function unitWord(raw: string) {
  const value = raw.toLowerCase();
  if (/^pounds?$|^lbs?$/.test(value)) return "lb";
  if (/^ounces?$|^oz$/.test(value)) return "oz";
  if (/^cups?$/.test(value)) return "cup";
  if (/^tablespoons?$|^tbsp$/.test(value)) return "tbsp";
  if (/^teaspoons?$|^tsp$/.test(value)) return "tsp";
  if (/^cloves?$/.test(value)) return "cloves";
  if (/^bunches?$/.test(value)) return "bunch";
  if (/^slices?$/.test(value)) return "slice";
  return "g";
}

function cleanName(value: string) {
  return titleCase(value.replace(/^(?:of|the|some)\s+/i, "").replace(/\s+/g, " ").trim());
}

function titleCase(value: string) {
  return value
    .split(" ")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

function sentence(value: string) {
  const trimmed = value.replace(/\s+/g, " ").trim();
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

function clamp(raw: string, min: number, max: number) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, Math.round(n)));
}

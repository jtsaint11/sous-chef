import { CATALOG } from "@/lib/catalog";
import type { SpokenIngredient } from "@/lib/dictate";

const AMOUNT = String.raw`(?:\d+\s+\d+\s*\/\s*\d+|\d+\s*\/\s*\d+|\d+[½¼¾⅓⅔⅛⅜⅝⅞⅙⅚]|\d+(?:\.\d+)?|[½¼¾⅓⅔⅛⅜⅝⅞⅙⅚]|\d+\s*[-–—]\s*\d+)`;
const UNIT = String.raw`(?:teaspoons?|tsp|tablespoons?|tbsp|tbs|cups?|ounces?|oz|pounds?|lbs?|grams?|kilograms?|kg|milliliters?|ml|liters?|litres?|cloves?|pinch(?:es)?|bunch(?:es)?|slices?|cans?|heads?|ribs?|sprigs?|sticks?|packages?|pkg|dash(?:es)?|g|l)\b`;
const TIME = String.raw`(?:minutes?|mins?|hours?|hrs?|seconds?|secs?|degrees?)\b`;
const PROMO_LINE = /^(follow( me| for more)?|like and (follow|save)|save this|share this|link in (my )?bio|comment ["']?recipe|full recipe (on|in)|dm me|drop a|tag a friend|who else|wait for it|sound on)\b/i;
const CLICKBAIT_PREFIX = /^(?:the\s+)?(?:best|easiest|ultimate|viral|famous|perfect|quick(?:est)?|simple(?:st)?)\s+/i;
const CLICKBAIT_SUFFIX = /\s+(?:you(?:'|’)ll ever (?:make|eat|try)|of your life|ever|recipe)\s*$/i;

export function stripDecorative(value: string) {
  return value
    .replace(/\p{Extended_Pictographic}/gu, " ")
    .replace(/[\uFE0F\u200D]/g, "")
    .replace(/[ \t]+/g, " ")
    .trim();
}

export function cleanSocialCaption(raw: string) {
  const withBreaks = raw
    .replace(/\r/g, "")
    .replace(/\\n/g, "\n")
    .replace(/\p{Extended_Pictographic}/gu, "\n")
    .replace(/[\uFE0F\u200D]/g, "");
  const lines = withBreaks.split("\n").map((line) => line.replace(/[ \t]+/g, " ").trim());
  const kept: string[] = [];
  for (const line of lines) {
    if (!line) {
      if (kept.length && kept.at(-1) !== "") kept.push("");
      continue;
    }
    const withoutTags = line.replace(/#[\p{L}\p{N}_]+/gu, " ").replace(/@[\w.]+/g, " ").replace(/\s+/g, " ").trim();
    if (!withoutTags) continue;
    if (PROMO_LINE.test(withoutTags)) continue;
    if (/^(#\w+\s*)+$/i.test(line)) continue;
    kept.push(withoutTags);
  }
  return kept.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

export function restoreRecipeBreaks(raw: string) {
  let text = raw.replace(/\r/g, "").replace(/\u00a0/g, " ");
  const collapsed = (text.match(/\n/g) ?? []).length < 3;
  if (collapsed) {
    text = text.replace(/\p{Extended_Pictographic}/gu, "\n");
    text = text.replace(/[\uFE0F\u200D]/g, "");
    text = text.replace(/[•●▪◦]/g, "\n• ");
    text = text.replace(/(^|\n)\s*[-–—*]\s+/g, "$1");
    text = text.replace(/\s+[–—]\s+(?=(?:\d|[½¼¾⅓⅔⅛⅜⅝⅞]))/g, "\n");
    text = text.replace(/\s+-\s+(?=(?:\d|[½¼¾⅓⅔⅛⅜⅝⅞]))/g, "\n");
    text = text.replace(/(ingredients?|what you(?:'|’)ll need)\s*:/gi, "\n$1\n");
    text = text.replace(/(instructions?|directions?|method|steps|preparation|how to make)\s*:/gi, "\n$1\n");
    text = text.replace(/\s+\b(ingredients?|method|instructions?|directions?|steps)\b\s*:?\s*/gi, "\n$1\n");
    text = text.replace(/\s+(for the [^\n:]{2,40}:)/gi, "\n$1\n");
    text = text.replace(/\s+(for the [a-z][^\n\d]{1,28}?)(?=\s+(?:\d|[½¼¾]|salt\b|pepper\b))/gi, "\n$1\n");
    text = text.replace(/\s+(The [A-Z][^•\n]{2,70}?)\s+(?=•|\n|\d)/g, "\n$1\n");
    text = text.replace(/(^|[^\d])\s+(\d+\.\s+[A-Z])/g, "$1\n$2");
    text = text.replace(/(?<!\d)([.!?])\s+(?=(?:heat|preheat|sear|boil|stir|toss|bake|roast|simmer|mix|whisk|add|cook|serve|season|pour|combine|melt|pat)\b)/gi, "$1\n");
    text = text.replace(/(?<!\d)\.\s+(?=[a-z])/g, ".\n");
  } else {
    text = text.replace(/\p{Extended_Pictographic}/gu, " ");
    text = text.replace(/[\uFE0F\u200D]/g, "");
  }
  return text
    .split("\n")
    .flatMap((line) => splitPackedLine(line))
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .filter((line, index, all) => line || (index > 0 && all[index - 1]))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function splitPackedLine(line: string) {
  const text = line.replace(/[ \t]+/g, " ").trim();
  if (!text) return [""];
  if (isHeader(text) || isMostlyInstruction(text) || isLikelyTitleLine(text)) return [text];
  const pieces = splitIngredientChunks(text).flatMap((piece) => splitBareCatalogNames(piece));
  return pieces.length ? pieces : [text];
}

export function explodePackedIngredients(
  items: SpokenIngredient[],
  parseLine: (line: string, group: string) => SpokenIngredient | null,
) {
  const next: SpokenIngredient[] = [];
  for (const item of items) {
    if (!looksPackedIngredient(item)) {
      next.push(item);
      continue;
    }
    const blob = packedBlob(item);
    const chunks = splitIngredientChunks(blob);
    const parsed = chunks
      .map((chunk) => parseLine(chunk, item.group ?? ""))
      .filter((row): row is SpokenIngredient => Boolean(row));
    if (parsed.length > 1) next.push(...parsed);
    else next.push(item);
  }
  return next.slice(0, 60);
}

export function looksPackedIngredient(item: SpokenIngredient) {
  const name = `${item.name} ${item.note}`.trim();
  if (measureStarts(item.name).length >= 1) return true;
  if (splitCommaIngredients(item.name).length > 1) return true;
  if (splitDashedIngredients(item.name).length > 1) return true;
  if (/[•\n]/.test(name)) return true;
  return false;
}

export function polishTitle(raw: string, fallback: string) {
  let title = stripDecorative(raw)
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/#[\p{L}\p{N}_]+/gu, " ")
    .replace(/@[\w.]+/g, " ")
    .replace(/^(recipe|tiktok|reel|instagram|video)\s*[:\-–]\s*/i, "")
    .replace(/\s+/g, " ")
    .trim();
  title = title.replace(CLICKBAIT_PREFIX, "").replace(CLICKBAIT_SUFFIX, "").replace(/\s+you will ever (?:make|eat|try)$/i, "").replace(/^["“]|["”]$/g, "").replace(/[.]+$/, "").trim();
  title = title.replace(/[|•·]+/g, " ").replace(/\s+/g, " ").trim();
  if (!isUsableTitle(title)) title = fallback;
  if (!isUsableTitle(title)) title = "Weeknight recipe";
  return titleCaseTitle(title).slice(0, 100);
}

export function polishDescription(raw: string, title: string, ingredients: SpokenIngredient[], steps: { title?: string; body: string }[]) {
  const cleaned = stripDecorative(raw)
    .replace(/#[\p{L}\p{N}_]+/gu, " ")
    .replace(/@[\w.]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (isUsableDescription(cleaned, title)) return cleaned.slice(0, 280);
  return inferOverview(title, ingredients, steps);
}

export function isUsableTitle(value: string) {
  const text = value.trim();
  if (text.length < 3 || text.length > 90) return false;
  if (/^untitled/i.test(text)) return false;
  if (/https?:\/\//i.test(text)) return false;
  if ((text.match(new RegExp(AMOUNT, "g")) ?? []).length >= 2) return false;
  if (/\b(ingredients?|instructions?|method)\b/i.test(text)) return false;
  if (/^(heat|preheat|sear|boil|stir|toss|bake|roast|simmer|mix|whisk|add|cook|serve|season|pour|combine|melt|pat)\b/i.test(text)) return false;
  if (/,/.test(text) && text.split(",").length >= 3) return false;
  if (text.split(" ").length > 14) return false;
  return /[a-z]/i.test(text);
}

function isUsableDescription(value: string, title: string) {
  if (value.length < 24 || value.length > 320) return false;
  if (value.toLowerCase() === title.toLowerCase()) return false;
  if (/#\w+/.test(value) || /follow for more|link in bio/i.test(value)) return false;
  if ((value.match(new RegExp(`${AMOUNT}\\s*${UNIT}`, "gi")) ?? []).length >= 3) return false;
  if (/\bmade with\b/i.test(value) && value.length < 40) return false;
  if (/^(the\s+)?(best|easiest|ultimate|viral|perfect)\b/i.test(value) && value.split(" ").length <= 8) return false;
  return /[.!?]/.test(value) || value.split(" ").length >= 8;
}

function inferOverview(title: string, ingredients: SpokenIngredient[], steps: { title?: string; body: string }[]) {
  const featured = ingredients
    .map((item) => item.name.replace(/\(.*?\)/g, "").replace(/,.*$/, "").trim())
    .filter((name) => name.length > 2 && !/^(olive oil|kosher salt|salt|black pepper|pepper|water)$/i.test(name))
    .slice(0, 4);
  const flavor = featured.length ? featured.join(", ").replace(/, ([^,]*)$/, ", and $1") : "simple pantry ingredients";
  const finish = (steps.at(-1)?.title || steps.at(-1)?.body || "").replace(/\s+/g, " ").trim();
  const finishBit = finish && finish.length < 80 && !/^\d/.test(finish) ? ` ${sentence(finish)}` : "";
  const first = `${title} with ${flavor}.`;
  const second = finishBit || " A clear, cookable version of the dish from the original notes.";
  return `${first}${second}`.replace(/\s+/g, " ").trim().slice(0, 280);
}

function packedBlob(item: SpokenIngredient) {
  return [item.amount, item.unit, item.name, item.note].filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
}

function splitIngredientChunks(text: string) {
  const commaParts = splitCommaIngredients(text);
  if (commaParts.length > 1) return commaParts.flatMap((part) => splitMeasuredRuns(part));
  const dashed = splitDashedIngredients(text);
  if (dashed.length > 1) return dashed.flatMap((part) => splitMeasuredRuns(part));
  const semis = text.split(/\s*;\s+/).map((part) => part.trim()).filter(Boolean);
  if (semis.length > 1 && semis.filter(looksLikeIngredientChunk).length >= 2) {
    return semis.flatMap((part) => splitMeasuredRuns(part));
  }
  return splitMeasuredRuns(text);
}

function splitCommaIngredients(text: string) {
  const parts = splitOutsideParens(text, ",");
  if (parts.length < 2) return [text];
  const measuredFollowers = parts.slice(1).filter((part) => new RegExp(`^(?:${AMOUNT})\\b`, "i").test(part));
  if (measuredFollowers.length >= 1 && new RegExp(`(?:${AMOUNT})`, "i").test(parts[0] ?? "")) return parts;
  return [text];
}

function splitDashedIngredients(text: string) {
  const parts = text.split(/\s+[-–—]\s+/).map((part) => part.trim()).filter(Boolean);
  if (parts.length < 2) return [text];
  const measured = parts.filter((part) => new RegExp(`^(?:${AMOUNT})\\b`, "i").test(part) || looksLikeIngredientChunk(part));
  if (measured.length >= 2) return parts;
  return [text];
}

function splitMeasuredRuns(text: string) {
  const starts = measureStarts(text).filter((at, index, all) => {
    if (index === 0) return true;
    const before = text.slice(all[index - 1], at);
    return !/\bor\b/i.test(before);
  });
  if (starts.length < 2) return [text];
  const chunks: string[] = [];
  if (starts[0]! > 0) {
    const head = text.slice(0, starts[0]).trim();
    if (head && !isHeader(head)) chunks.push(head);
  }
  for (let i = 0; i < starts.length; i += 1) {
    const chunk = text.slice(starts[i], starts[i + 1] ?? text.length).replace(/^[,;:\-–—]\s*/, "").trim();
    if (chunk) chunks.push(...splitStepTail(chunk));
  }
  return chunks.length > 1 ? chunks : splitStepTail(text);
}

function splitStepTail(text: string) {
  const match = text.match(new RegExp(`^(.+?)\\s+((?:heat|preheat|sear|boil|stir|toss|bake|roast|simmer|mix|whisk|add|cook|serve|season|pour|combine|melt|pat)\\b.+)$`, "i"));
  if (!match) return [text];
  const head = (match[1] ?? "").trim();
  const tail = (match[2] ?? "").trim();
  if (!head || !tail || head.split(" ").length > 8) return [text];
  return [head, tail];
}

function splitBareCatalogNames(text: string) {
  if (/\bor\b/i.test(text) || isHeader(text) || isMostlyInstruction(text)) return [text];
  if (new RegExp(`^(?:${AMOUNT})\\b`, "i").test(text)) {
    const measured = text.match(new RegExp(`^((?:${AMOUNT})\\s*(?:${UNIT})?\\s+)(.+)$`, "i"));
    if (!measured) return [text];
    const rest = measured[2] ?? "";
    const names = catalogSplit(rest);
    if (names.length <= 1) return [text];
    return [`${measured[1]}${names[0]}`.trim(), ...names.slice(1)];
  }
  const names = catalogSplit(text);
  return names.length > 1 ? names : [text];
}

function catalogSplit(text: string) {
  const lower = text.toLowerCase();
  const extra = ["green onion", "green onions", "oyster sauce", "soy sauce", "sesame oil", "rice vinegar", "lime juice", "lemon juice", "red pepper flakes", "black pepper", "kosher salt", "sea salt", "salt", "pepper", "chicken thighs"];
  const names = [...CATALOG.map((item) => item.name.toLowerCase()), ...extra].sort((a, b) => b.length - a.length);
  const found: { name: string; at: number }[] = [];
  let rest = lower;
  for (const name of names) {
    const at = rest.indexOf(name);
    if (at < 0) continue;
    const before = at === 0 ? " " : rest[at - 1];
    const after = rest[at + name.length] ?? " ";
    if (/[a-z]/.test(before ?? "") || /[a-z]/.test(after)) continue;
    found.push({ name: text.slice(at, at + name.length), at });
    rest = `${rest.slice(0, at)}${" ".repeat(name.length)}${rest.slice(at + name.length)}`;
  }
  if (found.length < 2) return [text];
  let leftover = lower;
  for (const item of found) leftover = leftover.replace(item.name.toLowerCase(), " ");
  if (leftover.replace(/[^a-z]+/g, "").length > 2) return [text];
  return found.sort((a, b) => a.at - b.at).map((item) => item.name);
}

function isLikelyTitleLine(text: string) {
  if (new RegExp(`(?:${AMOUNT})`, "i").test(text)) return false;
  if (isHeader(text) || /^(for the|the)\b/i.test(text) && text.split(" ").length <= 6) return false;
  return text.split(" ").length <= 8 && !/[!?]/.test(text.replace(/\.$/, "")) && !/\b(cup|tbsp|tsp|oz|lb)\b/i.test(text);
}

function measureStarts(text: string) {
  const starts: number[] = [];
  const pattern = new RegExp(`(?:^|[^\\w./])(${AMOUNT})(?:\\s*${UNIT}|\\s+(?!${TIME})(?=[A-Za-z½¼¾]))`, "gi");
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) {
    const at = match.index + match[0].indexOf(match[1] ?? "");
    if (insideParens(text, at)) continue;
    if (starts.length && at - starts[starts.length - 1]! < 2) continue;
    starts.push(at);
  }
  return starts;
}

function looksLikeIngredientChunk(value: string) {
  const text = value.trim();
  if (!text || isHeader(text) || isMostlyInstruction(text)) return false;
  if (new RegExp(`^(?:${AMOUNT})\\b`, "i").test(text)) return true;
  if (new RegExp(`\\b${UNIT}`, "i").test(text)) return true;
  return /^[a-z][a-z0-9 &'’/-]{1,40}$/i.test(text) && text.split(" ").length <= 5 && !/[.!?]/.test(text);
}

function isHeader(text: string) {
  return /^(ingredients?|instructions?|directions?|method|steps|preparation)\s*:?\s*$/i.test(text);
}

function isMostlyInstruction(text: string) {
  if (/^(?:step\s*)?\d+\s*[.):]/.test(text)) return true;
  const measures = measureStarts(text).length;
  if (measures >= 2) return false;
  return /^(heat|preheat|sear|boil|stir|toss|bake|roast|simmer|mix|whisk|add|cook|serve|season|pour|combine|place|bring|let|remove|transfer|garnish|chop|slice|melt|pat)\b/i.test(text)
    && text.split(" ").length >= 6;
}

function splitOutsideParens(text: string, sep: string) {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (const char of text) {
    if (char === "(") depth += 1;
    if (char === ")") depth = Math.max(0, depth - 1);
    if (char === sep && depth === 0) {
      if (current.trim()) parts.push(current.trim());
      current = "";
      continue;
    }
    current += char;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function insideParens(text: string, index: number) {
  let depth = 0;
  for (let i = 0; i < index; i += 1) {
    if (text[i] === "(") depth += 1;
    else if (text[i] === ")") depth = Math.max(0, depth - 1);
  }
  return depth > 0;
}

function titleCaseTitle(value: string) {
  if (/[A-Z]/.test(value)) return value.replace(/\s+/g, " ").trim();
  return value
    .split(" ")
    .filter(Boolean)
    .map((word, index) => (index > 0 && /^(and|or|with|the|of|a|in)$/i.test(word) ? word.toLowerCase() : word.charAt(0).toUpperCase() + word.slice(1)))
    .join(" ");
}

function sentence(value: string) {
  const text = value.replace(/\s+/g, " ").trim().replace(/[.]+$/, "");
  if (!text) return "";
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
}

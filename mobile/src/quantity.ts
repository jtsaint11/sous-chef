const UNICODE: Record<string, number> = {
  "¼": 1 / 4,
  "½": 1 / 2,
  "¾": 3 / 4,
  "⅓": 1 / 3,
  "⅔": 2 / 3,
  "⅛": 1 / 8,
  "⅜": 3 / 8,
  "⅝": 5 / 8,
  "⅞": 7 / 8,
  "⅙": 1 / 6,
  "⅚": 5 / 6,
};

const FRACTIONS: [number, number][] = [
  [1, 8],
  [1, 6],
  [1, 4],
  [1, 3],
  [3, 8],
  [1, 2],
  [5, 8],
  [2, 3],
  [3, 4],
  [5, 6],
  [7, 8],
];

export type ParsedAmount = {
  value: number | null;
  max: number | null;
  rest: string;
};

export function clampScale(raw: unknown) {
  const n = typeof raw === "number" ? raw : Number(String(raw ?? "").trim());
  if (!Number.isFinite(n) || n <= 0) return 1;
  return Math.min(12, Math.max(0.25, Math.round(n * 100) / 100));
}

export function parseAmount(raw: string): ParsedAmount {
  const text = raw.trim();
  if (!text) return { value: null, max: null, rest: "" };
  const range = text.match(/^(.+?)\s*(?:-|–|—|to)\s*(.+)$/i);
  if (range) {
    const left = parseSingle(range[1] ?? "");
    const right = parseSingle(range[2] ?? "");
    if (left.value != null && right.value != null && !left.rest && !right.rest) {
      return { value: left.value, max: right.value, rest: "" };
    }
  }
  return parseSingle(text);
}

function parseSingle(raw: string): ParsedAmount {
  const text = raw.trim();
  if (!text) return { value: null, max: null, rest: "" };
  for (const [glyph, value] of Object.entries(UNICODE)) {
    if (text === glyph) return { value, max: null, rest: "" };
    if (text.startsWith(glyph)) {
      return { value, max: null, rest: text.slice(glyph.length).trim() };
    }
    const mixed = text.match(new RegExp(`^(\\d+)\\s*${glyph}(?:\\s+(.*))?$`));
    if (mixed) return { value: Number(mixed[1]) + value, max: null, rest: (mixed[2] ?? "").trim() };
  }
  const mixed = text.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)(?:\s+(.*))?$/);
  if (mixed) {
    const den = Number(mixed[3]);
    if (den) return { value: Number(mixed[1]) + Number(mixed[2]) / den, max: null, rest: (mixed[4] ?? "").trim() };
  }
  const fraction = text.match(/^(\d+)\s*\/\s*(\d+)(?:\s+(.*))?$/);
  if (fraction) {
    const den = Number(fraction[2]);
    if (den) return { value: Number(fraction[1]) / den, max: null, rest: (fraction[3] ?? "").trim() };
  }
  const decimal = text.match(/^(\d+(?:\.\d+)?)(?:\s+(.*))?$/);
  if (decimal) return { value: Number(decimal[1]), max: null, rest: (decimal[2] ?? "").trim() };
  return { value: null, max: null, rest: text };
}

export function formatQuantity(value: number) {
  if (!Number.isFinite(value)) return "";
  const sign = value < 0 ? "-" : "";
  const abs = Math.abs(value);
  if (abs < 0.02) return "0";
  const whole = Math.floor(abs + 1e-9);
  const frac = abs - whole;
  if (frac < 0.02) return `${sign}${whole}`;
  if (1 - frac < 0.02) return `${sign}${whole + 1}`;
  let best: [number, number] | null = null;
  let bestDiff = 0.045;
  for (const pair of FRACTIONS) {
    const diff = Math.abs(frac - pair[0] / pair[1]);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = pair;
    }
  }
  if (best) {
    const piece = `${best[0]}/${best[1]}`;
    return whole ? `${sign}${whole} ${piece}` : `${sign}${piece}`;
  }
  const eighths = Math.round(frac * 8);
  if (eighths <= 0) return `${sign}${whole}`;
  if (eighths >= 8) return `${sign}${whole + 1}`;
  const piece = eighths === 4 ? "1/2" : eighths === 2 ? "1/4" : eighths === 6 ? "3/4" : `${eighths}/8`;
  return whole ? `${sign}${whole} ${piece}` : `${sign}${piece}`;
}

export function scaleAmount(amount: string, scale: number) {
  const trimmed = amount.trim();
  if (!trimmed || scale === 1) return trimmed;
  const parsed = parseAmount(trimmed);
  if (parsed.value == null) return trimmed;
  const left = formatQuantity(parsed.value * scale);
  if (parsed.max != null) return `${left}-${formatQuantity(parsed.max * scale)}`;
  return left;
}

const UNCOUNTABLE = new Set([
  "garlic",
  "parsley",
  "thyme",
  "basil",
  "cilantro",
  "salt",
  "oil",
  "flour",
  "rice",
  "honey",
  "butter",
  "milk",
  "cream",
  "yogurt",
  "stock",
  "water",
  "sugar",
  "spinach",
  "kale",
  "corn",
  "okra",
  "cabbage",
  "tofu",
  "salmon",
  "shrimp",
  "fish",
  "beef",
  "pork",
  "paprika",
  "cumin",
  "oregano",
  "cinnamon",
  "flake",
  "flakes",
]);

export function displayName(name: string, quantity: string, unit = "") {
  if (unit.trim()) return name;
  const parsed = parseAmount(quantity);
  const n = parsed.max ?? parsed.value;
  if (n == null || Math.abs(n - 1) < 0.02) return name;
  const trimmed = name.trim();
  if (!trimmed || /[)s]$/i.test(trimmed)) return trimmed;
  const last = trimmed.split(/\s+/).pop()?.toLowerCase() ?? "";
  if (/\b(black|white) pepper\b/i.test(trimmed)) return trimmed;
  if (UNCOUNTABLE.has(last) || UNCOUNTABLE.has(trimmed.toLowerCase())) return trimmed;
  if (/[^aeiou]y$/i.test(trimmed)) return `${trimmed.slice(0, -1)}ies`;
  if (/(ch|sh|x|z)$/i.test(trimmed)) return `${trimmed}es`;
  return `${trimmed}s`;
}

export function scaleNote(note: string, scale: number) {
  const trimmed = note.trim();
  if (!trimmed || scale === 1) return trimmed;
  return trimmed.replace(/(^|;\s*)(\d+(?:\.\d+)?|\d+\s*\/\s*\d+|[½¼¾⅓⅔⅛⅜⅝⅞⅙⅚]|\d+[½¼¾⅓⅔⅛⅜⅝⅞⅙⅚])(?=\s*(?:tsp|tbsp|cups?|oz|lbs?|g|kg|ml|l)\b)/gi, (_, prefix: string, amount: string) => `${prefix}${scaleAmount(amount, scale)}`);
}

export function scaleIngredient<T extends { amount: string; unit: string; name: string; note: string }>(item: T, scale: number): T {
  const amount = scale === 1 ? item.amount : scaleAmount(item.amount, scale);
  return { ...item, amount, note: scaleNote(item.note, scale), name: displayName(item.name, amount, item.unit) };
}

export function ingredientParts(item: { amount: string; unit: string; name: string; note?: string }) {
  const qty = [item.amount, item.unit].filter(Boolean).join(" ");
  const parts = (item.note ?? "").split(";").map((part) => part.trim()).filter(Boolean);
  const dual = parts[0] ?? "";
  const looksDual = Boolean(dual && /^(?:\d|[½¼¾⅓⅔⅛⅜⅝⅞⅙⅚]|two |three |four )/i.test(dual) && /\b(tsp|tbsp|cups?|oz|lbs?|lb|g|kg|ml|l|cans?)\b/i.test(dual));
  const rest = looksDual ? parts.slice(1).join("; ") : (item.note ?? "").trim();
  const note = [looksDual ? dual : "", rest].filter(Boolean).join(" · ");
  return { qty, name: displayName(item.name, item.amount, item.unit), note };
}

export function ingredientLine(item: { amount: string; unit: string; name: string; note?: string }) {
  const qty = [item.amount, item.unit].filter(Boolean).join(" ");
  const parts = (item.note ?? "").split(";").map((part) => part.trim()).filter(Boolean);
  const dual = parts[0] ?? "";
  const looksDual = Boolean(dual && /^(?:\d|[½¼¾⅓⅔⅛⅜⅝⅞⅙⅚]|two |three |four )/i.test(dual) && /\b(tsp|tbsp|cups?|oz|lbs?|lb|g|kg|ml|l|cans?)\b/i.test(dual));
  const rest = looksDual ? parts.slice(1).join("; ") : (item.note ?? "");
  const dualText = looksDual ? ` (${dual})` : "";
  const restText = rest ? (looksDual ? `, ${rest}` : ` (${rest})`) : "";
  return `${qty}${dualText}${qty || dualText ? " " : ""}${displayName(item.name, item.amount, item.unit)}${restText}`.trim();
}

export function groupedIngredients<T extends { group?: string }>(items: T[]) {
  const groups: { name: string; items: T[] }[] = [];
  for (const item of items) {
    const name = item.group?.trim() ?? "";
    const last = groups[groups.length - 1];
    if (!last || last.name !== name) groups.push({ name, items: [item] });
    else last.items.push(item);
  }
  return groups;
}

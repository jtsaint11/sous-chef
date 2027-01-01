import { lookup } from "node:dns/promises";
import { captionFromSocialInput } from "./social-caption";
import { extractSocialLink } from "./social-import";

const BROWSER_HEADERS = {
  "user-agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
  accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
  "accept-language": "en-US,en;q=0.9",
};

export async function recipeTextFromLink(input: string) {
  const social = extractSocialLink(input);
  if (social) return (await captionFromSocialInput(input)).caption;
  const url = publicHttpUrl(input);
  if (!url) throw new Error("Paste a recipe link.");
  const page = await fetchPublicPage(url);
  const structured = recipeFromJsonLd(page.body);
  if (structured) return structured;
  const text = visibleText(page.body);
  if (text.length < 40) throw new Error("No recipe was found on that page.");
  return text.slice(0, 20_000);
}

export function recipeTextFromHtml(html: string) {
  return recipeFromJsonLd(html) || visibleText(html);
}

function publicHttpUrl(input: string) {
  const match = input.trim().match(/https?:\/\/[^\s<>"']+/i) ?? ( /^[\w.-]+\.[a-z]{2,}/i.test(input.trim()) ? [`https://${input.trim()}`] : null);
  if (!match) return "";
  try {
    const url = new URL(match[0]);
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    if (url.username || url.password) return "";
    return url.toString();
  } catch {
    return "";
  }
}

async function fetchPublicPage(raw: string) {
  let current = raw;
  for (let hop = 0; hop < 5; hop += 1) {
    const url = new URL(current);
    await assertPublicHost(url.hostname);
    const res = await fetch(url, {
      method: "GET",
      redirect: "manual",
      headers: BROWSER_HEADERS,
      signal: AbortSignal.timeout(12_000),
    });
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      if (!location) throw new Error("That page could not be opened.");
      current = new URL(location, url).toString();
      continue;
    }
    if (!res.ok) throw new Error("That page could not be opened.");
    const body = await res.text();
    return { url: url.toString(), body: body.slice(0, 1_500_000) };
  }
  throw new Error("That link redirected too many times.");
}

async function assertPublicHost(hostname: string) {
  if (!hostname || hostname === "localhost" || hostname.endsWith(".local")) {
    throw new Error("That link cannot be imported.");
  }
  const records = await lookup(hostname, { all: true });
  if (!records.length) throw new Error("That page could not be opened.");
  for (const record of records) {
    if (isPrivateAddress(record.address)) throw new Error("That link cannot be imported.");
  }
}

function isPrivateAddress(address: string) {
  if (address === "::1" || address.startsWith("fe80:") || address.startsWith("fc") || address.startsWith("fd")) return true;
  const parts = address.split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isFinite(part))) return false;
  const [a, b] = parts;
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}

function recipeFromJsonLd(html: string) {
  const blocks = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  for (const block of blocks) {
    const parsed = parseJson(block[1] ?? "");
    const recipe = findRecipe(parsed);
    if (recipe) return recipe;
  }
  return "";
}

function parseJson(raw: string) {
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

function findRecipe(value: unknown): string {
  if (!value) return "";
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findRecipe(item);
      if (found) return found;
    }
    return "";
  }
  if (typeof value !== "object") return "";
  const node = value as Record<string, unknown>;
  if (node["@graph"]) {
    const found = findRecipe(node["@graph"]);
    if (found) return found;
  }
  const types = Array.isArray(node["@type"]) ? node["@type"].map(String) : [String(node["@type"] ?? "")];
  if (!types.some((type) => type.toLowerCase() === "recipe")) return "";
  const ingredients = ingredientLines(node.recipeIngredient);
  const steps = instructionLines(node.recipeInstructions);
  if (ingredients.length < 1 || steps.length < 1) return "";
  const title = textOf(node.name) || "Untitled recipe";
  const description = textOf(node.description);
  const prep = textOf(node.prepTime);
  const cook = textOf(node.cookTime);
  const servings = textOf(node.recipeYield);
  return [
    title,
    description,
    prep ? `Prep time: ${prep}` : "",
    cook ? `Cook time: ${cook}` : "",
    servings ? `Servings: ${servings}` : "",
    "Ingredients",
    ...ingredients,
    "Method",
    ...steps,
  ]
    .filter(Boolean)
    .join("\n");
}

function ingredientLines(value: unknown): string[] {
  if (!value) return [];
  if (typeof value === "string") return value.split(/\n+/).map((line) => line.trim()).filter(Boolean);
  if (Array.isArray(value)) return value.flatMap((item) => ingredientLines(item));
  if (typeof value === "object") {
    const node = value as Record<string, unknown>;
    const heading = textOf(node.name);
    if (node.itemListElement || node.recipeIngredient) {
      return [heading, ...ingredientLines(node.itemListElement ?? node.recipeIngredient)].filter(Boolean);
    }
    const text = textOf(node.text) || heading;
    return text ? [text] : [];
  }
  return [];
}

function instructionLines(value: unknown): string[] {
  if (!value) return [];
  if (typeof value === "string") return value.split(/\n+/).map((line) => line.trim()).filter(Boolean);
  if (Array.isArray(value)) return value.flatMap((item, index) => numberedInstructions(item, index));
  if (typeof value === "object") {
    const node = value as Record<string, unknown>;
    const types = Array.isArray(node["@type"]) ? node["@type"].map(String) : [String(node["@type"] ?? "")];
    if (types.some((type) => type.toLowerCase() === "howtosection") || node.itemListElement) {
      const heading = textOf(node.name);
      return [heading, ...instructionLines(node.itemListElement)].filter(Boolean);
    }
    const name = textOf(node.name);
    const text = textOf(node.text);
    if (name && text && name !== text) return [`${name}. ${text}`];
    return text || name ? [text || name] : [];
  }
  return [];
}

function numberedInstructions(value: unknown, index: number) {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const node = value as Record<string, unknown>;
    const types = Array.isArray(node["@type"]) ? node["@type"].map(String) : [String(node["@type"] ?? "")];
    if (types.some((type) => type.toLowerCase() === "howtosection") || node.itemListElement) return instructionLines(value);
  }
  const lines = instructionLines(value);
  if (!lines.length) return [];
  if (/^(?:step\s*)?\d+\s*[.):]/i.test(lines[0] ?? "")) return lines;
  return [`${index + 1}. ${lines[0]}`, ...lines.slice(1)];
}

function textOf(value: unknown): string {
  if (typeof value === "string") return value.replace(/\s+/g, " ").trim();
  if (typeof value === "number") return String(value);
  if (Array.isArray(value)) return value.map((item) => textOf(item)).filter(Boolean).join(", ");
  if (value && typeof value === "object") return textOf((value as Record<string, unknown>).name ?? (value as Record<string, unknown>).text);
  return "";
}

function visibleText(html: string) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr|\/section|\/article)[^>]*>/gi, "\n")
    .replace(/<ol\b[^>]*>([\s\S]*?)<\/ol>/gi, (_, inner: string) => {
      let n = 0;
      return inner.replace(/<li[^>]*>/gi, () => `\n${++n}. `);
    })
    .replace(/<li[^>]*>/gi, "\n• ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .filter(Boolean)
    .join("\n")
    .trim();
}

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
  return text.slice(0, 12_000);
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
  const ingredients = listOf(node.recipeIngredient);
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
    "Steps",
    ...steps,
  ]
    .filter(Boolean)
    .join("\n");
}

function instructionLines(value: unknown): string[] {
  if (!value) return [];
  if (typeof value === "string") return value.split(/\n+/).map((line) => line.trim()).filter(Boolean);
  if (Array.isArray(value)) return value.flatMap((item) => instructionLines(item));
  if (typeof value === "object") {
    const node = value as Record<string, unknown>;
    if (node.itemListElement) return instructionLines(node.itemListElement);
    const text = textOf(node.text) || textOf(node.name);
    return text ? [text] : [];
  }
  return [];
}

function listOf(value: unknown) {
  if (!Array.isArray(value)) return typeof value === "string" && value.trim() ? [value.trim()] : [];
  return value.map((item) => textOf(item)).filter(Boolean);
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
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

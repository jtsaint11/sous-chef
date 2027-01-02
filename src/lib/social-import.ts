const ALLOWED_HOSTS = new Set([
  "instagram.com",
  "www.instagram.com",
  "m.instagram.com",
  "instagr.am",
  "www.instagr.am",
  "tiktok.com",
  "www.tiktok.com",
  "m.tiktok.com",
  "vm.tiktok.com",
  "vt.tiktok.com",
]);

const URL_IN_TEXT = /(?:https?:\/\/|www\.)[^\s<>"']+/gi;

export type SocialKind = "instagram" | "tiktok";

export type SocialLink = {
  kind: SocialKind;
  url: string;
  shortcode?: string;
};

export function extractSocialLink(input: string): SocialLink | null {
  const text = input.trim();
  if (!text) return null;
  const candidates: string[] = [...(text.match(URL_IN_TEXT) ?? [])];
  if (!candidates.length && /^(instagram\.com|instagr\.am|tiktok\.com|vm\.tiktok\.com|vt\.tiktok\.com|m\.tiktok\.com)\b/i.test(text)) {
    candidates.push(text.split(/\s/)[0] ?? text);
  }
  for (const raw of candidates) {
    const parsed = classifySocialUrl(raw);
    if (parsed) return parsed;
  }
  return classifySocialUrl(text);
}

export function classifySocialUrl(raw: string): SocialLink | null {
  const url = normalizeUrl(raw);
  if (!url) return null;
  const host = url.hostname.toLowerCase();
  if (!ALLOWED_HOSTS.has(host)) return null;
  if (host === "instagr.am" || host === "www.instagr.am" || host.endsWith("instagram.com")) {
    const shortcode = instagramShortcode(url);
    if (!shortcode && !isInstagramShortHost(host)) return null;
    return { kind: "instagram", url: url.toString(), shortcode: shortcode ?? undefined };
  }
  if (host.endsWith("tiktok.com")) {
    if (!isTikTokPost(url)) return null;
    return { kind: "tiktok", url: url.toString() };
  }
  return null;
}

export function isAllowedSocialHost(hostname: string) {
  return ALLOWED_HOSTS.has(hostname.toLowerCase());
}

export function assertSafeSocialUrl(raw: string) {
  const url = normalizeUrl(raw);
  if (!url) throw new Error("Paste an Instagram or TikTok link.");
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("Paste an Instagram or TikTok link.");
  if (url.username || url.password) throw new Error("That link is not allowed.");
  const host = url.hostname.toLowerCase();
  if (!isAllowedSocialHost(host) || isIpLiteral(host) || host === "localhost") {
    throw new Error("Only Instagram and TikTok links can be imported.");
  }
  return url;
}

export function decodeHtml(value: string) {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCharCode(parseInt(code, 16)));
}

export function stripInstagramWrapper(value: string) {
  const text = decodeHtml(value).replace(/\r/g, "").replace(/[^\S\n]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  const quoted = text.match(/likes?,\s*[\d,.]+[KMB]?\s+comments?\s+-\s+.+?:\s*[“"]([\s\S]+?)[”"]\s*$/i);
  if (quoted?.[1]) return quoted[1].trim();
  const plain = text.match(/likes?,\s*[\d,.]+[KMB]?\s+comments?\s+-\s+.+?:\s*([\s\S]+)$/i);
  if (plain?.[1]) return plain[1].replace(/^["“]|["”]$/g, "").trim();
  return text;
}

export function captionFromHtml(html: string, kind: SocialKind) {
  const chunks = [
    metaContent(html, "og:description"),
    metaContent(html, "description"),
    metaContent(html, "twitter:description"),
    jsonLdCaption(html),
    kind === "instagram" ? embedCaption(html) : "",
    kind === "instagram" ? instagramJsonCaption(html) : "",
    kind === "tiktok" ? tiktokJsonCaption(html) : "",
  ]
    .map((item) => (kind === "instagram" ? stripInstagramWrapper(item) : decodeHtml(item).replace(/\r/g, "").trim()))
    .filter((item) => item.length >= 8);
  return chunks.sort((a, b) => captionScore(b) - captionScore(a))[0] ?? "";
}

export function captionScore(text: string) {
  const lines = text.split(/\n/).filter((line) => line.trim()).length;
  const measures = (text.match(/\b\d+(?:[./]\d+)?\s*(?:cups?|tbsp|tsp|oz|lbs?|g|ml|cloves?)\b/gi) ?? []).length;
  const truncated = /\.\.\.\s*$/.test(text) ? -80 : 0;
  return text.length + lines * 48 + measures * 24 + truncated;
}

export function looksLikeMissingRecipe(caption: string) {
  const text = caption.toLowerCase();
  const tease = /comment\s+["']?recipe|link in bio|recipe in (the )?bio|dm me for the recipe|full recipe on my (site|blog)/i.test(text);
  const hasList = /(^|\n)\s*([-*]|\d+[.)])\s+\S+/.test(caption) || /\b(\d+\s*(cup|tbsp|tsp|oz|lb|g|ml)|ingredients?|instructions?)\b/i.test(caption);
  return caption.trim().length < 24 || (tease && !hasList);
}

export function recipeOnlyPayload(recipe: unknown) {
  const raw = JSON.stringify(recipe ?? {});
  return !/(thumbnail|imageUrl|videoUrl|coverUrl|display_url|mediaUrl|"image"|"video")/i.test(raw);
}

function normalizeUrl(raw: string) {
  const cleaned = raw.trim().replace(/[),.;]+$/, "");
  if (!cleaned) return null;
  try {
    return new URL(cleaned.includes("://") ? cleaned : `https://${cleaned}`);
  } catch {
    return null;
  }
}

function instagramShortcode(url: URL) {
  const parts = url.pathname.split("/").filter(Boolean);
  if (!parts.length) return null;
  if (["p", "reel", "reels", "tv"].includes(parts[0] ?? "") && parts[1]) return parts[1];
  if (isInstagramShortHost(url.hostname) && parts[0] && !["p", "reel", "reels", "tv"].includes(parts[0])) return parts[0];
  return null;
}

function isInstagramShortHost(host: string) {
  return host === "instagr.am" || host === "www.instagr.am";
}

function isTikTokPost(url: URL) {
  const host = url.hostname.toLowerCase();
  if (host === "vm.tiktok.com" || host === "vt.tiktok.com") return url.pathname.length > 1;
  if (/^\/t\/[^/]+/i.test(url.pathname)) return true;
  return /\/@[^/]+\/video\/\d+/i.test(url.pathname) || /\/video\/\d+/i.test(url.pathname) || /\/v\/\d+/i.test(url.pathname);
}

function isIpLiteral(host: string) {
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":");
}

function metaContent(html: string, name: string) {
  const property = new RegExp(`<meta[^>]+(?:property|name)=["']${name}["'][^>]+content=["']([^"']+)["']`, "i");
  const reverse = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${name}["']`, "i");
  return property.exec(html)?.[1] ?? reverse.exec(html)?.[1] ?? "";
}

function jsonLdCaption(html: string) {
  const blocks = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  for (const block of blocks) {
    try {
      const data = JSON.parse(block[1] ?? "") as { caption?: unknown; description?: unknown; articleBody?: unknown };
      const text = [data.caption, data.description, data.articleBody].find((item) => typeof item === "string" && item.trim());
      if (typeof text === "string") return text;
    } catch {
      // Ignore broken structured data and keep looking.
    }
  }
  return "";
}

function embedCaption(html: string) {
  const block = html.match(/class=["'][^"']*Caption[^"']*["'][^>]*>([\s\S]*?)<\/div>/i)?.[1] ?? "";
  return block
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/[^\S\n]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function instagramJsonCaption(html: string) {
  const patterns = [
    /"caption"\s*:\s*\{\s*"text"\s*:\s*("(?:\\.|[^"\\])*")/,
    /"edge_media_to_caption"\s*:\s*\{\s*"edges"\s*:\s*\[\s*\{\s*"node"\s*:\s*\{\s*"text"\s*:\s*("(?:\\.|[^"\\])*")/,
    /"caption"\s*:\s*("(?:\\.|[^"\\])*")/,
  ];
  for (const pattern of patterns) {
    const encoded = pattern.exec(html)?.[1];
    if (!encoded) continue;
    try {
      const text = JSON.parse(encoded) as unknown;
      if (typeof text === "string" && text.trim().length >= 8) return text;
    } catch {
      // Keep looking through the other caption shapes.
    }
  }
  return "";
}

function tiktokJsonCaption(html: string) {
  const hydration = html.match(/<script[^>]+id=["']__UNIVERSAL_DATA_FOR_REHYDRATION__["'][^>]*>([\s\S]*?)<\/script>/i)?.[1];
  const sigi = html.match(/<script[^>]+id=["']SIGI_STATE["'][^>]*>([\s\S]*?)<\/script>/i)?.[1];
  for (const raw of [hydration, sigi]) {
    if (!raw) continue;
    const desc = findDesc(raw);
    if (desc) return desc;
  }
  return "";
}

function findDesc(raw: string) {
  try {
    const data = JSON.parse(raw) as unknown;
    return walkDesc(data);
  } catch {
    const match = raw.match(/"desc"\s*:\s*"((?:\\.|[^"\\])*)"/);
    return match?.[1] ? JSON.parse(`"${match[1]}"`) as string : "";
  }
}

function walkDesc(value: unknown): string {
  if (!value || typeof value !== "object") return "";
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = walkDesc(item);
      if (found) return found;
    }
    return "";
  }
  const row = value as Record<string, unknown>;
  if (typeof row.desc === "string" && row.desc.trim().length >= 8) return row.desc;
  for (const item of Object.values(row)) {
    const found = walkDesc(item);
    if (found) return found;
  }
  return "";
}

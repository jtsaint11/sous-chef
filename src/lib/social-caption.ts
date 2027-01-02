import { lookup } from "node:dns/promises";
import { cleanSocialCaption } from "@/lib/recipe-split";
import {
  assertSafeSocialUrl,
  captionFromHtml,
  captionScore,
  classifySocialUrl,
  extractSocialLink,
  looksLikeMissingRecipe,
  type SocialLink,
} from "@/lib/social-import";

const BROWSER_HEADERS = {
  "user-agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
  accept: "text/html,application/json;q=0.9,*/*;q=0.8",
  "accept-language": "en-US,en;q=0.9",
};

export async function captionFromSocialInput(input: string) {
  const link = extractSocialLink(input);
  if (!link) throw new Error("Paste an Instagram or TikTok link.");
  const resolved = await resolveSocialLink(link);
  const caption = cleanSocialCaption(resolved.kind === "tiktok" ? await tiktokCaption(resolved) : await instagramCaption(resolved));
  if (!caption || looksLikeMissingRecipe(caption)) {
    throw new Error("No recipe was found in that post's caption. Paste the recipe text into Notes to Recipe instead.");
  }
  return { caption, kind: resolved.kind };
}

async function resolveSocialLink(link: SocialLink): Promise<SocialLink> {
  if (link.kind === "instagram" && link.shortcode) return link;
  if (link.kind === "tiktok" && /\/video\/\d+|\/v\/\d+/i.test(link.url)) return link;
  const landed = await safeFetch(link.url, "text/html");
  const classified = classifySocialUrl(landed.url) ?? link;
  if (classified.kind === "instagram" && !classified.shortcode) {
    throw new Error("That Instagram link does not point to a post.");
  }
  return classified;
}

async function tiktokCaption(link: SocialLink) {
  const [oembed, page] = await Promise.all([
    safeFetch(`https://www.tiktok.com/oembed?url=${encodeURIComponent(link.url)}`, "application/json").catch(() => null),
    safeFetch(link.url, "text/html").catch((error) => {
      if (error instanceof Error && /private|unavailable|not allowed|Instagram and TikTok/i.test(error.message)) throw error;
      return null;
    }),
  ]);
  const title = oembed ? oembedTitle(oembed.body) : "";
  const fromPage = page ? captionFromHtml(page.body, "tiktok") : "";
  return richestCaption([fromPage, title]);
}

async function instagramCaption(link: SocialLink) {
  const code = link.shortcode;
  if (!code) throw new Error("That Instagram link does not point to a post.");
  const [embed, page] = await Promise.all([
    safeFetch(`https://www.instagram.com/p/${encodeURIComponent(code)}/embed/captioned/`, "text/html").catch(() => null),
    safeFetch(`https://www.instagram.com/p/${encodeURIComponent(code)}/`, "text/html").catch(() => null),
  ]);
  const caption = richestCaption([
    embed ? captionFromHtml(embed.body, "instagram") : "",
    page ? captionFromHtml(page.body, "instagram") : "",
  ]);
  if (caption) return caption;
  throw new Error("That post is private or unavailable. Paste the recipe into Notes to Recipe instead.");
}

function oembedTitle(body: string) {
  try {
    const data = JSON.parse(body) as { title?: unknown };
    return typeof data.title === "string" ? data.title.trim() : "";
  } catch {
    return "";
  }
}

function richestCaption(values: string[]) {
  return values.filter((item) => item.trim().length >= 8).sort((a, b) => captionScore(b) - captionScore(a))[0] ?? "";
}

async function safeFetch(raw: string, accept: string) {
  let current = assertSafeSocialUrl(raw).toString();
  for (let hop = 0; hop < 6; hop += 1) {
    const url = assertSafeSocialUrl(current);
    await assertPublicHost(url.hostname);
    const res = await fetch(url, {
      method: "GET",
      redirect: "manual",
      headers: { ...BROWSER_HEADERS, accept },
      signal: AbortSignal.timeout(10_000),
    });
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      if (!location) throw new Error("That post is private or unavailable. Paste the recipe into Notes to Recipe instead.");
      current = new URL(location, url).toString();
      continue;
    }
    if (res.status === 404 || res.status === 401 || res.status === 403) {
      throw new Error("That post is private or unavailable. Paste the recipe into Notes to Recipe instead.");
    }
    if (!res.ok) throw new Error("Could not read that post. Paste the recipe into Notes to Recipe instead.");
    const body = await res.text();
    if (/login|sign up to see|this page isn't available|couldn't find this account/i.test(body) && body.length < 4000) {
      throw new Error("That post is private or unavailable. Paste the recipe into Notes to Recipe instead.");
    }
    return { url: url.toString(), body };
  }
  throw new Error("That link redirected too many times.");
}

async function assertPublicHost(hostname: string) {
  const records = await lookup(hostname, { all: true });
  if (!records.length) throw new Error("Could not read that post. Paste the recipe into Notes to Recipe instead.");
  for (const record of records) {
    if (isPrivateAddress(record.address)) throw new Error("Only Instagram and TikTok links can be imported.");
  }
}

function isPrivateAddress(address: string) {
  if (address === "::1" || address.startsWith("fe80:") || address.startsWith("fc") || address.startsWith("fd")) return true;
  const parts = address.split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isFinite(part))) return false;
  const [a, b] = parts;
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}

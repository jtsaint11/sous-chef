import { extractSocialLink } from "./social-import";
import { normalizeSourceUrl } from "./source-url";

export type RecipeSource = {
  sourceUrl: string;
  sourcePlatform: string;
  sourceCreatorName: string;
};

export function sourceFromUrl(raw: string): RecipeSource {
  const text = raw.trim();
  const social = extractSocialLink(text);
  if (social) {
    return {
      sourceUrl: normalizeSourceUrl(social.url) || social.url,
      sourcePlatform: social.kind === "instagram" ? "Instagram" : "TikTok",
      sourceCreatorName: creatorFromUrl(social.url),
    };
  }
  try {
    const match = text.match(/https?:\/\/[^\s<>"']+/i);
    const href = match ? match[0] : text.startsWith("http") ? text : "";
    if (!href) return { sourceUrl: "", sourcePlatform: "", sourceCreatorName: "" };
    const url = new URL(href);
    return {
      sourceUrl: normalizeSourceUrl(url.toString()) || url.toString(),
      sourcePlatform: "Web",
      sourceCreatorName: url.hostname.replace(/^www\./, ""),
    };
  } catch {
    return { sourceUrl: "", sourcePlatform: "", sourceCreatorName: "" };
  }
}

function creatorFromUrl(href: string) {
  try {
    const url = new URL(href);
    const parts = url.pathname.split("/").filter(Boolean);
    if (url.hostname.includes("tiktok")) {
      const handle = parts.find((part) => part.startsWith("@"));
      return handle ? handle.slice(1) : "";
    }
    if (parts[0] && !["p", "reel", "reels", "tv", "stories"].includes(parts[0])) return parts[0];
    return "";
  } catch {
    return "";
  }
}

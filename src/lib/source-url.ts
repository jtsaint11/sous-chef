import { extractSocialLink } from "./social-import";

const TRACKING = /^(utm_|fbclid$|gclid$|mc_|igsh$|igshid$|si$|feature$|pp$|ref$|ref_src$|ref_url$|_r$|_t$|is_from_webapp$|sender_device$|web_id$|checksum$|share_app_id$|share_link_id$|social_sharing$|tt_from$|enable_clips$|embed_source$)/i;

export function normalizeSourceUrl(raw: string) {
  const text = raw.trim();
  if (!text) return "";
  const social = extractSocialLink(text);
  const href = social?.url || firstHttpUrl(text);
  if (!href) return "";
  try {
    const url = new URL(href);
    url.hash = "";
    url.username = "";
    url.password = "";
    url.hostname = url.hostname.toLowerCase().replace(/^www\./, "");
    if (url.protocol === "http:") url.protocol = "https:";
    const kept = new URLSearchParams();
    for (const [key, value] of url.searchParams.entries()) {
      if (TRACKING.test(key)) continue;
      kept.append(key, value);
    }
    const query = kept.toString();
    url.search = query ? `?${query}` : "";
    let path = url.pathname.replace(/\/+$/, "");
    if (!path) path = "";
    if (social?.kind === "instagram" && social.shortcode) {
      const kind = instagramKind(url.pathname);
      return `https://instagram.com/${kind}/${social.shortcode}`;
    }
    if (social?.kind === "tiktok") {
      const video = tiktokVideoId(url);
      if (video) return `https://tiktok.com/video/${video}`;
    }
    return `https://${url.hostname}${path}${url.search}`;
  } catch {
    return "";
  }
}

function firstHttpUrl(text: string) {
  const match = text.match(/https?:\/\/[^\s<>"']+/i);
  if (match) return match[0].replace(/[),.;]+$/, "");
  if (/^[\w.-]+\.[a-z]{2,}/i.test(text)) return `https://${text.split(/\s/)[0]}`;
  return "";
}

function instagramKind(pathname: string) {
  const parts = pathname.split("/").filter(Boolean);
  if (parts[0] === "p" || parts[0] === "tv") return parts[0];
  return "reel";
}

function tiktokVideoId(url: URL) {
  const match = url.pathname.match(/\/video\/(\d+)/i) || url.pathname.match(/\/v\/(\d+)/i);
  return match?.[1] ?? "";
}

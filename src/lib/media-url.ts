export const MEDIA_CACHE = "sdr2";

export function cleanMediaUrl(url: string) {
  if (!url.startsWith("/api/media/")) return url;
  return url.split("?")[0] ?? url;
}

export function bustMedia(url: string) {
  const clean = cleanMediaUrl(url);
  if (!clean.startsWith("/api/media/")) return url;
  return `${clean}?v=${MEDIA_CACHE}`;
}

export function posterPath(url: string) {
  const match = /^\/api\/media\/(med_[a-f0-9]{32})(?:\?.*)?$/.exec(url);
  return match ? `/api/media/${match[1]}/poster` : "";
}

export function looksLikeVideo(url: string) {
  return /\.(mp4|mov|m4v|webm|3gp)(\?|$)/i.test(url);
}

export function mediaKey(url: string) {
  return cleanMediaUrl(url);
}

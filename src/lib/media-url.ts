export const MEDIA_CACHE = "sdr2";

export function bustMedia(url: string) {
  if (!url.startsWith("/api/media/") || /[?&]v=/.test(url)) return url;
  return `${url}${url.includes("?") ? "&" : "?"}v=${MEDIA_CACHE}`;
}

export function posterPath(url: string) {
  const match = /^\/api\/media\/(med_[a-f0-9]{32})(?:\?.*)?$/.exec(url);
  return match ? bustMedia(`/api/media/${match[1]}/poster`) : "";
}

export function looksLikeVideo(url: string) {
  return /\.(mp4|mov|m4v|webm|3gp)(\?|$)/i.test(url);
}

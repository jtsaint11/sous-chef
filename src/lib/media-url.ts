export function posterPath(url: string) {
  const match = /^\/api\/media\/(med_[a-f0-9]{32})$/.exec(url);
  return match ? `/api/media/${match[1]}/poster` : "";
}

export function looksLikeVideo(url: string) {
  return /\.(mp4|mov|m4v|webm|3gp)(\?|$)/i.test(url);
}

const players = new Set<HTMLVideoElement>();

export function registerStepVideo(video: HTMLVideoElement) {
  players.add(video);
  return () => {
    players.delete(video);
  };
}

export function claimStepVideo(active: HTMLVideoElement) {
  for (const video of players) {
    if (video !== active && !video.paused) video.pause();
  }
  if (typeof document === "undefined") return;
  for (const video of document.querySelectorAll("video")) {
    if (video !== active && !video.paused) video.pause();
  }
}

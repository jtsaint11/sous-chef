import type { VideoPlayer } from "expo-video";

const players = new Set<VideoPlayer>();

export function preparePlayer(player: VideoPlayer, loop = true, muted = true) {
  player.loop = loop;
  player.muted = muted;
  player.bufferOptions = {
    preferredForwardBufferDuration: 1,
    waitsToMinimizeStalling: false,
    minBufferForPlayback: 0.25,
  };
}

export function registerPlayer(player: VideoPlayer) {
  players.add(player);
  return () => {
    players.delete(player);
  };
}

export function claimPlayer(active: VideoPlayer) {
  for (const player of players) {
    if (player !== active && player.playing) player.pause();
  }
}

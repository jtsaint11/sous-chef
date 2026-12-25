import type { VideoPlayer } from "expo-video";

export function preparePlayer(player: VideoPlayer, loop = true) {
  player.loop = loop;
  player.muted = true;
  player.bufferOptions = {
    preferredForwardBufferDuration: 1,
    waitsToMinimizeStalling: false,
    minBufferForPlayback: 0.25,
  };
}

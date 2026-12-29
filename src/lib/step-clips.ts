import { clampFocal } from "@/lib/focal";
import type { StepClip } from "@/lib/types";

export function stepClips(step: {
  clips?: { videoUrl: string; posterUrl?: string | null; kind?: string; focalX?: number | null; focalY?: number | null }[];
  videoUrl?: string | null;
  posterUrl?: string | null;
}): StepClip[] {
  if (step.clips?.length) {
    return step.clips.map((clip) => ({
      videoUrl: clip.videoUrl,
      posterUrl: clip.posterUrl ?? null,
      kind: clip.kind === "image" ? "image" : "video",
      focalX: clampFocal(clip.focalX),
      focalY: clampFocal(clip.focalY),
    }));
  }
  if (step.videoUrl) {
    return [{ videoUrl: step.videoUrl, posterUrl: step.posterUrl ?? null, kind: "video", focalX: 50, focalY: 50 }];
  }
  return [];
}

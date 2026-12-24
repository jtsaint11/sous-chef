import type { StepClip } from "@/lib/types";

export function stepClips(step: {
  clips?: { videoUrl: string; posterUrl?: string | null; kind?: string }[];
  videoUrl?: string | null;
  posterUrl?: string | null;
}): StepClip[] {
  if (step.clips?.length) {
    return step.clips.map((clip) => ({
      videoUrl: clip.videoUrl,
      posterUrl: clip.posterUrl ?? null,
      kind: clip.kind === "image" ? "image" : "video",
    }));
  }
  if (step.videoUrl) return [{ videoUrl: step.videoUrl, posterUrl: step.posterUrl ?? null, kind: "video" }];
  return [];
}

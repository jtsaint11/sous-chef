import type { StepClip } from "@/lib/types";

export function stepClips(step: { clips?: StepClip[]; videoUrl?: string | null; posterUrl?: string | null }) {
  if (step.clips?.length) return step.clips;
  if (step.videoUrl) return [{ videoUrl: step.videoUrl, posterUrl: step.posterUrl ?? null }];
  return [];
}

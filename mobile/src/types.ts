export type Slide = { url: string; kind: "image" | "video"; alt?: string };
export type StepClip = { videoUrl: string; posterUrl?: string | null; kind?: "image" | "video"; focalX?: number; focalY?: number };

export type User = {
  id: string;
  username: string;
  displayName: string;
  role: "chef" | "home_cook";
  neighborhood: string;
  hue: number;
  bio: string;
  avatarUrl: string;
  isDemo: boolean;
  onboardingCompleted?: boolean;
};

export type FeedItem = {
  kind: "post" | "recipe";
  id: string;
  title: string;
  body: string;
  image: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  recipeSlug: string | null;
  remixed?: boolean;
  parentSlug?: string | null;
  parentTitle?: string | null;
  parentUsername?: string | null;
  remixCount?: number;
  likeCount: number;
  liked: boolean;
  bookmarked: boolean;
  commentCount: number;
  media: Slide[];
  createdAt?: string;
  tags?: string[];
  minutes?: number;
  prepMinutes?: number;
  cookMinutes?: number;
  servings?: number;
};

export type Recipe = {
  id: string;
  slug: string;
  title: string;
  description: string;
  image: string;
  prep: number;
  cook: number;
  servings: number;
  difficulty: string | null;
  tags: string[];
  media: Slide[];
  ingredients: { amount: string; unit: string; name: string; note: string; group?: string }[];
  steps: { title?: string; body: string; note?: string; timerSeconds: number | null; videoUrl?: string | null; posterUrl?: string | null; clips?: StepClip[] }[];
  comments: { id: string; body: string; displayName: string; username: string }[];
  likeCount: number;
  liked: boolean;
  bookmarked: boolean;
  isAuthor: boolean;
  author: { username: string; displayName: string; avatarUrl: string };
  blockedByMe: boolean;
  forkedFromId?: string | null;
  parent?: { slug: string; title: string; username: string; displayName: string } | null;
  remixes?: { id: string; slug: string; title: string; image: string; username: string; displayName: string }[];
  remixCount?: number;
  visibility?: "public" | "private";
  imported?: boolean;
  cookCount?: number;
  sourceUrl?: string;
  sourceCreatorName?: string;
  sourcePlatform?: string;
};

export type DraftSlide = { url: string; kind: "image" | "video"; local?: string };

export function clipsOf(step: {
  clips?: { videoUrl: string; posterUrl?: string | null; kind?: string; focalX?: number | null; focalY?: number | null }[];
  videoUrl?: string | null;
  posterUrl?: string | null;
}): StepClip[] {
  if (step.clips?.length) {
    return step.clips.map((clip) => ({
      videoUrl: clip.videoUrl,
      posterUrl: clip.posterUrl ?? null,
      kind: clip.kind === "image" ? "image" : "video",
      focalX: clip.focalX ?? 50,
      focalY: clip.focalY ?? 50,
    }));
  }
  if (step.videoUrl) return [{ videoUrl: step.videoUrl, posterUrl: step.posterUrl ?? null, kind: "video", focalX: 50, focalY: 50 }];
  return [];
}

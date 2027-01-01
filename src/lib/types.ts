export type Role = "chef" | "home_cook";

export type SessionUser = {
  id: string;
  username: string;
  displayName: string;
  role: Role;
  neighborhood: string;
  hue: number;
  bio: string;
  avatarUrl: string;
  isDemo: boolean;
  onboardingCompleted: boolean;
};

export type DemoCook = {
  username: string;
  displayName: string;
  role: Role;
  neighborhood: string;
  hue: number;
  bio: string;
  avatarUrl: string;
};

export type Slide = { url: string; kind: "image" | "video"; alt: string };

export type FeedItem = {
  kind: "post" | "recipe";
  id: string;
  createdAt: string;
  title: string;
  body: string;
  image: string;
  imageAlt: string;
  username: string;
  displayName: string;
  role: Role;
  neighborhood: string;
  hue: number;
  avatarUrl: string;
  recipeId: string | null;
  recipeTitle: string | null;
  recipeSlug: string | null;
  remixed: boolean;
  parentSlug: string | null;
  parentTitle: string | null;
  parentUsername: string | null;
  likeCount: number;
  commentCount: number;
  liked: boolean;
  latestComment: string | null;
  latestCommentAuthor: string | null;
  fire: number;
  need: number;
  kiss: number;
  myFire: boolean;
  myNeed: boolean;
  myKiss: boolean;
  bookmarked: boolean;
  tags: string[];
  minutes: number;
  prepMinutes: number;
  cookMinutes: number;
  servings: number;
  cookedCount: number;
  following: boolean;
  media: Slide[];
  reason: string;
  saveCount: number;
  remixCount: number;
};

export type Ingredient = {
  amount: string;
  unit: string;
  name: string;
  note: string;
  group?: string;
};

export type StepClip = {
  videoUrl: string;
  posterUrl: string | null;
  kind: "image" | "video";
  focalX: number;
  focalY: number;
};

export type Step = {
  body: string;
  timerSeconds: number | null;
  videoUrl: string | null;
  posterUrl: string | null;
  clips: StepClip[];
  title?: string;
  note?: string;
};

export type Comment = {
  id: string;
  body: string;
  createdAt: string;
  username: string;
  displayName: string;
  hue: number;
  avatarUrl: string;
  mine: boolean;
};

export type CookedCard = {
  id: string;
  notes: string;
  image: string;
  imageAlt: string;
  createdAt: string;
  username: string;
  displayName: string;
  hue: number;
  neighborhood: string;
};

export type LineageNode = {
  id: string;
  slug: string;
  title: string;
  forkedFromId: string | null;
  username: string;
  displayName: string;
  tweaks: string[];
};

export type RemixCard = {
  id: string;
  slug: string;
  title: string;
  image: string;
  imageAlt: string;
  username: string;
  displayName: string;
};

export type StorySlide = {
  id: string;
  kind: "post" | "recipe";
  image: string;
  imageAlt: string;
  title: string;
  href: string;
  recipeSlug: string | null;
};

export type StoryCook = {
  username: string;
  displayName: string;
  hue: number;
  avatarUrl: string;
  neighborhood: string;
  seen: boolean;
  slides: StorySlide[];
};

export type Kitchen = {
  xp: number;
  level: number;
  into: number;
  streak: number;
  badges: { id: string; name: string; hint: string; earned: boolean }[];
};

export type Rail = {
  podium: { title: string; image: string; votes: number; username: string; href: string }[];
  remixes: { slug: string; title: string; image: string; username: string }[];
  endsAt: string | null;
};

export type NotificationItem = {
  id: string;
  kind: string;
  href: string;
  mobileHref: string;
  message: string;
  createdAt: string;
  read: boolean;
  username: string | null;
  displayName: string | null;
  hue: number | null;
  avatarUrl: string | null;
  image: string | null;
};

export type ChallengeEntry = {
  id: string;
  title: string;
  image: string;
  imageAlt: string;
  notes: string;
  href: string;
  votes: number;
  voted: boolean;
  mine: boolean;
  username: string;
  displayName: string;
  hue: number;
  neighborhood: string;
};

export type Submittable = {
  kind: "recipe" | "post";
  id: string;
  title: string;
  image: string;
};

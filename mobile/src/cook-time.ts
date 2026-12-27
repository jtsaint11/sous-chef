export const MAX_COOK_MINUTES = 1440;
export const MAX_COOK_HOURS = 24;
export const UNDER_30_TAG = "under 30m";

export function clampCookMinutes(value: number) {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(MAX_COOK_MINUTES, Math.round(value)));
}

export function splitCookMinutes(total: number) {
  const minutes = clampCookMinutes(total);
  return { hours: Math.floor(minutes / 60), minutes: minutes % 60 };
}

export function joinCookMinutes(hours: number, minutes: number) {
  const nextHours = Math.max(0, Math.min(MAX_COOK_HOURS, Math.round(hours) || 0));
  const nextMinutes = nextHours >= MAX_COOK_HOURS ? 0 : Math.max(0, Math.min(59, Math.round(minutes) || 0));
  return clampCookMinutes(nextHours * 60 + nextMinutes);
}

export function formatCookTime(total: number) {
  const value = clampCookMinutes(total);
  if (value <= 0) return "Set time";
  const hours = Math.floor(value / 60);
  const minutes = value % 60;
  if (hours && minutes) return `${hours} hr ${minutes} min`;
  if (hours) return `${hours} hr`;
  return `${minutes} min`;
}

export function formatServings(count: number) {
  const value = Math.max(1, Math.min(50, Math.round(count) || 1));
  return value === 1 ? "1 serving" : `${value} servings`;
}

export function splitTags(value: string) {
  return value
    .split(",")
    .map((tag) => tag.trim().toLowerCase())
    .filter(Boolean);
}

export function visibleRecipeTags(tags: string[]) {
  return tags.filter((tag) => tag !== UNDER_30_TAG);
}

export function withQuickMealTag(tags: string[], prep: number, cook: number) {
  const unique: string[] = [];
  for (const tag of visibleRecipeTags(tags)) {
    if (!unique.includes(tag)) unique.push(tag);
  }
  const total = clampCookMinutes(prep) + clampCookMinutes(cook);
  if (total > 0 && total <= 30) {
    if (unique.length >= 8) unique.pop();
    unique.push(UNDER_30_TAG);
  }
  return unique.slice(0, 8);
}

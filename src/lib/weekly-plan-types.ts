export const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
export type Weekday = (typeof WEEKDAYS)[number];

export const MEAL_TYPES = ["breakfast", "lunch", "dinner", "snack", "prep", "custom"] as const;
export type MealType = (typeof MEAL_TYPES)[number];

export const MEAL_TYPE_LABELS: Record<MealType, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack: "Snack",
  prep: "Meal Prep",
  custom: "Custom",
};

export type ReminderPrefs = {
  enabled: boolean;
  time: string;
  timezone: string;
};

export type PlanCandidate = {
  id: string;
  slug: string;
  title: string;
  image: string;
  servings: number;
  minutes: number;
  username: string;
  own: boolean;
};

export type PlannedRecipe = {
  id: string;
  slug: string;
  title: string;
  image: string;
  servings: number;
  minutes: number;
  username: string;
};

export type PlannedMeal = {
  id: string;
  slot: number;
  weekday: Weekday | null;
  mealType: MealType;
  customMealType: string;
  mealLabel: string;
  servings: number;
  cooked: boolean;
  cookedAt: string | null;
  title: string;
  note: string;
  recipe: PlannedRecipe | null;
};

/** Existing This Week clients still read dinner-shaped rows. */
export type PlannedDinner = PlannedMeal;

export type ReminderNight = {
  dinnerId: string;
  mealId: string;
  date: string;
  weekday: Weekday;
  title: string;
  slug: string;
};

export type WeeklyPlan = {
  weekStart: string;
  weekEnd: string;
  today: string;
  todayWeekday: Weekday;
  meals: PlannedMeal[];
  dinners: PlannedMeal[];
  tonight: PlannedMeal | null;
  reminders: ReminderPrefs;
  reminderNights: ReminderNight[];
  candidates: PlanCandidate[];
};

export function mealTypeLabel(mealType: MealType, customMealType = "") {
  if (mealType === "custom") {
    const custom = customMealType.trim();
    return custom || MEAL_TYPE_LABELS.custom;
  }
  return MEAL_TYPE_LABELS[mealType] ?? MEAL_TYPE_LABELS.dinner;
}

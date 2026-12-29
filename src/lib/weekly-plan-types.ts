export const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
export type Weekday = (typeof WEEKDAYS)[number];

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

export type PlannedDinner = {
  id: string;
  slot: number;
  weekday: Weekday | null;
  servings: number;
  cooked: boolean;
  cookedAt: string | null;
  recipe: {
    id: string;
    slug: string;
    title: string;
    image: string;
    servings: number;
    minutes: number;
    username: string;
  };
};

export type ReminderNight = {
  dinnerId: string;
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
  dinners: PlannedDinner[];
  tonight: PlannedDinner | null;
  reminders: ReminderPrefs;
  reminderNights: ReminderNight[];
  candidates: PlanCandidate[];
};

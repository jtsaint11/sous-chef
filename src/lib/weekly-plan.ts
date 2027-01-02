import { one, sql, transaction } from "./db";
import { asFlag, asIso, asNum } from "./format";
import { addManualGroceryItem, addRecipeToGrocery } from "./grocery";
import { HttpError } from "./http";
import { recipeReadable } from "./visibility";
import type { SessionUser } from "./types";
import {
  MEAL_TYPES,
  WEEKDAYS,
  mealTypeLabel,
  type MealType,
  type PlanCandidate,
  type PlannedMeal,
  type ReminderNight,
  type ReminderPrefs,
  type Weekday,
  type WeeklyPlan,
} from "./weekly-plan-types";

export type { WeeklyPlan };

const DEFAULT_ZONE = "America/New_York";
const DEFAULT_TIME = "17:00";
const MEAL_TYPE_ORDER: Record<MealType, number> = {
  breakfast: 0,
  lunch: 1,
  dinner: 2,
  snack: 3,
  prep: 4,
  custom: 5,
};

export function isWeekday(value: unknown): value is Weekday {
  return typeof value === "string" && (WEEKDAYS as readonly string[]).includes(value);
}

export function isMealType(value: unknown): value is MealType {
  return typeof value === "string" && (MEAL_TYPES as readonly string[]).includes(value);
}

export function cleanTimezone(raw: unknown) {
  const zone = typeof raw === "string" ? raw.trim().slice(0, 80) : "";
  if (!zone) return DEFAULT_ZONE;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone }).format(new Date());
    return zone;
  } catch {
    return DEFAULT_ZONE;
  }
}

export function cleanReminderTime(raw: unknown) {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return DEFAULT_TIME;
  return value;
}

export function dateKeyInZone(date: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function weekdayFromKey(dateKey: string): Weekday {
  const [year, month, day] = dateKey.split("-").map(Number);
  return WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
}

export function addDays(dateKey: string, days: number) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + days));
  return next.toISOString().slice(0, 10);
}

export function weekStartSunday(dateKey: string) {
  const weekday = weekdayFromKey(dateKey);
  return addDays(dateKey, -WEEKDAYS.indexOf(weekday));
}

function dateForWeekday(weekStart: string, weekday: Weekday) {
  return addDays(weekStart, WEEKDAYS.indexOf(weekday));
}

function cleanText(raw: unknown, max: number) {
  return typeof raw === "string" ? raw.trim().slice(0, max) : "";
}

function parseWeekday(raw: unknown): Weekday | null {
  if (raw == null || raw === "" || raw === "week" || raw === "anytime") return null;
  if (!isWeekday(raw)) throw new HttpError(400, "Pick a day of the week.");
  return raw;
}

function parseMealType(raw: unknown, fallback: MealType = "dinner"): MealType {
  if (raw == null || raw === "") return fallback;
  const value = String(raw).trim().toLowerCase().replace(/\s+/g, "");
  if (value === "mealprep" || value === "meal-prep") return "prep";
  if (!isMealType(value)) throw new HttpError(400, "Pick a meal type.");
  return value;
}

function parseServings(raw: unknown, fallback: number) {
  if (raw == null || raw === "") return fallback;
  const next = Number(raw);
  if (!Number.isFinite(next) || next < 1 || next > 50) {
    throw new HttpError(400, "Servings should be between 1 and 50.");
  }
  return Math.round(next);
}

function mapMeal(row: Record<string, unknown>): PlannedMeal {
  const recipeId = row.recipe_id ? String(row.recipe_id) : "";
  const recipeServings = Math.max(1, asNum(row.recipe_servings) || 4);
  const chosen = row.servings == null ? recipeServings : Math.max(1, asNum(row.servings));
  const weekday = isWeekday(row.weekday) ? row.weekday : null;
  const mealType = isMealType(row.meal_type) ? row.meal_type : "dinner";
  const customMealType = String(row.custom_meal_type ?? "");
  const customTitle = String(row.custom_title ?? "").trim();
  const recipe = recipeId
    ? {
        id: recipeId,
        slug: String(row.slug ?? ""),
        title: String(row.title ?? "Recipe"),
        image: String(row.cover_url ?? ""),
        servings: recipeServings,
        minutes: asNum(row.minutes),
        username: String(row.username ?? ""),
      }
    : null;
  return {
    id: String(row.id),
    slot: asNum(row.slot) || 1,
    weekday,
    mealType,
    customMealType,
    mealLabel: mealTypeLabel(mealType, customMealType),
    servings: chosen,
    cooked: Boolean(row.cooked_at),
    cookedAt: row.cooked_at ? asIso(row.cooked_at) : null,
    title: recipe?.title || customTitle || "Meal",
    note: String(row.note ?? ""),
    recipe,
  };
}

function sortMeals(meals: PlannedMeal[]) {
  return [...meals].sort((a, b) => {
    const dayA = a.weekday ? WEEKDAYS.indexOf(a.weekday) : 7;
    const dayB = b.weekday ? WEEKDAYS.indexOf(b.weekday) : 7;
    if (dayA !== dayB) return dayA - dayB;
    const typeA = MEAL_TYPE_ORDER[a.mealType] ?? 9;
    const typeB = MEAL_TYPE_ORDER[b.mealType] ?? 9;
    if (typeA !== typeB) return typeA - typeB;
    return a.slot - b.slot;
  });
}

function pickTonight(meals: PlannedMeal[], todayWeekday: Weekday) {
  const today = meals.filter((meal) => meal.weekday === todayWeekday && !meal.cooked);
  if (!today.length) return null;
  return [...today].sort((a, b) => (MEAL_TYPE_ORDER[a.mealType] ?? 9) - (MEAL_TYPE_ORDER[b.mealType] ?? 9) || a.slot - b.slot)[0] ?? null;
}

async function reminderPrefs(userId: string): Promise<ReminderPrefs> {
  const row = await one<Record<string, unknown>>(
    `select enabled, reminder_time, timezone from cook_reminder_prefs where user_id = $1`,
    [userId],
  );
  return {
    enabled: row ? asFlag(row.enabled) : false,
    time: row ? cleanReminderTime(row.reminder_time) : DEFAULT_TIME,
    timezone: row ? cleanTimezone(row.timezone) : DEFAULT_ZONE,
  };
}

async function ensurePlan(userId: string, weekStart: string) {
  const existing = await one<{ id: string }>(
    `select id from weekly_plans where user_id = $1 and week_start = $2::date`,
    [userId, weekStart],
  );
  if (existing) return existing.id;
  const id = crypto.randomUUID();
  await sql(
    `insert into weekly_plans (id, user_id, week_start) values ($1,$2,$3::date)
     on conflict (user_id, week_start) do nothing`,
    [id, userId, weekStart],
  );
  const saved = await one<{ id: string }>(
    `select id from weekly_plans where user_id = $1 and week_start = $2::date`,
    [userId, weekStart],
  );
  if (!saved) throw new HttpError(500, "Could not open this week's plan.");
  return saved.id;
}

async function mealRows(userId: string, weekStart: string) {
  return sql<Record<string, unknown>>(
    `select d.id, d.slot, d.weekday, d.servings, d.cooked_at, d.recipe_id,
        d.meal_type, d.custom_meal_type, d.custom_title, d.note,
        r.slug, r.title, r.cover_url, r.servings as recipe_servings,
        coalesce(r.prep_minutes + r.cook_minutes, 0) as minutes,
        u.username
     from weekly_plan_dinners d
     join weekly_plans p on p.id = d.plan_id
     left join recipes r on r.id = d.recipe_id
     left join users u on u.id = r.author_id
     where d.user_id = $1 and p.week_start = $2::date
     order by d.slot, d.created_at`,
    [userId, weekStart],
  );
}

export async function listPlanCandidates(user: SessionUser): Promise<PlanCandidate[]> {
  const rows = await sql<Record<string, unknown>>(
    `select distinct r.id, r.slug, r.title, r.cover_url, r.servings,
        coalesce(r.prep_minutes + r.cook_minutes, 0) as minutes,
        u.username,
        (r.author_id = $1) as own
     from recipes r
     join users u on u.id = r.author_id
     where ${cookbookRecipeSql("r", "$1")}
     order by own desc, r.title`,
    [user.id],
  );
  return rows.map((row) => ({
    id: String(row.id),
    slug: String(row.slug),
    title: String(row.title),
    image: String(row.cover_url ?? ""),
    servings: Math.max(1, asNum(row.servings) || 4),
    minutes: asNum(row.minutes),
    username: String(row.username ?? ""),
    own: asFlag(row.own),
  }));
}

function cookbookRecipeSql(alias: string, viewerParam: string) {
  return `${recipeReadable(alias, viewerParam)}
       and coalesce(${alias}.hidden, false) = false
       and (
         ${alias}.author_id = ${viewerParam}
         or exists (
           select 1 from bookmarks b
           where b.user_id = ${viewerParam} and b.target_type = 'recipe' and b.target_id = ${alias}.id
         )
         or exists (
           select 1 from collection_items i
           join collections c on c.id = i.collection_id
           where c.user_id = ${viewerParam} and i.target_type = 'recipe' and i.target_id = ${alias}.id
         )
       )`;
}

function recipeLookupKey(body: Record<string, unknown>) {
  for (const raw of [body.recipeId, body.recipe_id, body.slug, body.recipeSlug]) {
    if (raw == null) continue;
    const value = String(raw).trim();
    if (value) return value;
  }
  return "";
}

async function readableCandidate(user: SessionUser, recipeKey: string) {
  const row = await one<Record<string, unknown>>(
    `select r.id, r.servings, r.title from recipes r
     where (r.id = $1 or r.slug = $1) and ${cookbookRecipeSql("r", "$2")}
     order by case when r.id = $1 then 0 else 1 end
     limit 1`,
    [recipeKey, user.id],
  );
  if (!row) throw new HttpError(404, "Save that recipe to your cookbook first.");
  return { id: String(row.id), servings: Math.max(1, asNum(row.servings) || 4), title: String(row.title ?? "Recipe") };
}

function reminderNights(weekStart: string, today: string, meals: PlannedMeal[]): ReminderNight[] {
  return meals
    .filter((meal) => meal.weekday && !meal.cooked)
    .map((meal) => {
      const weekday = meal.weekday as Weekday;
      return {
        dinnerId: meal.id,
        mealId: meal.id,
        date: dateForWeekday(weekStart, weekday),
        weekday,
        title: meal.title,
        slug: meal.recipe?.slug ?? "",
      };
    })
    .filter((night) => night.date >= today);
}

function planPayload(
  weekStart: string,
  today: string,
  meals: PlannedMeal[],
  prefs: ReminderPrefs,
  zone: string,
  candidates: PlanCandidate[],
): WeeklyPlan {
  const todayWeekday = weekdayFromKey(today);
  const sorted = sortMeals(meals);
  return {
    weekStart,
    weekEnd: addDays(weekStart, 6),
    today,
    todayWeekday,
    meals: sorted,
    dinners: sorted,
    tonight: pickTonight(sorted, todayWeekday),
    reminders: { ...prefs, timezone: zone },
    reminderNights: prefs.enabled ? reminderNights(weekStart, today, sorted) : [],
    candidates,
  };
}

export async function getWeeklyPlan(user: SessionUser, timezone?: string): Promise<WeeklyPlan> {
  const prefs = await reminderPrefs(user.id);
  const zone = cleanTimezone(timezone || prefs.timezone);
  const today = dateKeyInZone(new Date(), zone);
  const weekStart = weekStartSunday(today);
  await ensurePlan(user.id, weekStart);
  const meals = (await mealRows(user.id, weekStart)).map(mapMeal);
  return planPayload(weekStart, today, meals, prefs, zone, await listPlanCandidates(user));
}

function nextSlot(meals: PlannedMeal[]) {
  return meals.reduce((max, meal) => Math.max(max, meal.slot), 0) + 1;
}

type MealInput = {
  recipeId: string | null;
  customTitle: string;
  note: string;
  weekday: Weekday | null;
  mealType: MealType;
  customMealType: string;
  servings: number;
};

async function parseMealInput(user: SessionUser, body: Record<string, unknown>, current?: PlannedMeal): Promise<MealInput> {
  const recipeKeyPresent = "recipeId" in body || "recipe_id" in body || "slug" in body || "recipeSlug" in body;
  const recipeRaw = recipeKeyPresent ? recipeLookupKey(body) : current?.recipe?.id ?? "";
  const explicitEmptyRecipe =
    (body.recipeId === null || body.recipeId === "") &&
    (body.recipe_id == null || body.recipe_id === "") &&
    (body.slug == null || body.slug === "") &&
    (body.recipeSlug == null || body.recipeSlug === "");
  const wantsCustom = explicitEmptyRecipe || (!recipeRaw && (body.title != null || body.customTitle != null || current?.recipe == null));
  let recipeId: string | null = recipeRaw || null;
  let customTitle = current?.recipe ? "" : current?.title ?? "";
  let servingsFallback = current?.servings ?? 4;

  if (recipeId && !wantsCustom) {
    const recipe = await readableCandidate(user, recipeId);
    recipeId = recipe.id;
    servingsFallback = current?.recipe?.id === recipe.id ? current.servings : recipe.servings;
    customTitle = "";
  } else {
    recipeId = null;
    customTitle = cleanText(body.title ?? body.customTitle, 80) || customTitle;
    if (!customTitle) throw new HttpError(400, "Add a recipe or a meal title.");
  }

  const weekday = "weekday" in body ? parseWeekday(body.weekday) : current?.weekday ?? null;
  const mealType = "mealType" in body || "meal_type" in body ? parseMealType(body.mealType ?? body.meal_type, current?.mealType ?? "dinner") : current?.mealType ?? "dinner";
  let customMealType = current?.customMealType ?? "";
  if ("customMealType" in body || "custom_meal_type" in body) {
    customMealType = cleanText(body.customMealType ?? body.custom_meal_type, 40);
  }
  if (mealType === "custom" && !customMealType) throw new HttpError(400, "Name that custom meal type.");
  if (mealType !== "custom") customMealType = "";
  const note = "note" in body ? cleanText(body.note, 240) : current?.note ?? "";
  const servings = parseServings(body.servings, servingsFallback);
  return { recipeId, customTitle, note, weekday, mealType, customMealType, servings };
}

export async function addMeal(user: SessionUser, body: Record<string, unknown>, timezone?: string) {
  const input = await parseMealInput(user, body);
  const plan = await getWeeklyPlan(user, timezone);
  const slot = nextSlot(plan.meals);
  const planId = await ensurePlan(user.id, plan.weekStart);
  await sql(
    `insert into weekly_plan_dinners
      (id, plan_id, user_id, recipe_id, slot, weekday, servings, meal_type, custom_meal_type, custom_title, note)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
    [
      crypto.randomUUID(),
      planId,
      user.id,
      input.recipeId,
      slot,
      input.weekday,
      input.servings,
      input.mealType,
      input.customMealType,
      input.customTitle,
      input.note,
    ],
  );
  await sql(`update weekly_plans set updated_at = now() where id = $1`, [planId]);
  return getWeeklyPlan(user, timezone);
}

export async function addDinner(user: SessionUser, body: Record<string, unknown>, timezone?: string) {
  return addMeal(user, { mealType: "dinner", ...body }, timezone);
}

async function ownedMeal(userId: string, mealId: string) {
  const row = await one<Record<string, unknown>>(
    `select d.*, p.week_start from weekly_plan_dinners d
     join weekly_plans p on p.id = d.plan_id
     where d.id = $1 and d.user_id = $2`,
    [mealId, userId],
  );
  if (!row) throw new HttpError(404, "That meal is gone.");
  return row;
}

export async function patchMeal(user: SessionUser, mealId: string, body: Record<string, unknown>, timezone?: string) {
  await ownedMeal(user.id, mealId);
  const plan = await getWeeklyPlan(user, timezone);
  const current = plan.meals.find((meal) => meal.id === mealId);
  if (!current) throw new HttpError(404, "That meal is gone.");
  const input = await parseMealInput(user, body, current);
  const recipeChanged = (current.recipe?.id ?? null) !== input.recipeId;
  await sql(
    `update weekly_plan_dinners
     set recipe_id = $3, weekday = $4, servings = $5, meal_type = $6, custom_meal_type = $7,
         custom_title = $8, note = $9,
         cooked_at = case when $10 then null else cooked_at end,
         cook_event_id = case when $10 then null else cook_event_id end
     where id = $1 and user_id = $2`,
    [
      mealId,
      user.id,
      input.recipeId,
      input.weekday,
      input.servings,
      input.mealType,
      input.customMealType,
      input.customTitle,
      input.note,
      recipeChanged,
    ],
  );
  if (typeof body.cooked === "boolean") {
    if (body.cooked) {
      await sql(
        `update weekly_plan_dinners set cooked_at = coalesce(cooked_at, now()) where id = $1 and user_id = $2`,
        [mealId, user.id],
      );
    } else {
      await sql(
        `update weekly_plan_dinners set cooked_at = null, cook_event_id = null where id = $1 and user_id = $2`,
        [mealId, user.id],
      );
    }
  }
  return getWeeklyPlan(user, timezone);
}

export async function patchDinner(user: SessionUser, dinnerId: string, body: Record<string, unknown>, timezone?: string) {
  return patchMeal(user, dinnerId, body, timezone);
}

export async function removeMeal(user: SessionUser, mealId: string, timezone?: string) {
  await ownedMeal(user.id, mealId);
  await sql(`delete from weekly_plan_dinners where id = $1 and user_id = $2`, [mealId, user.id]);
  return getWeeklyPlan(user, timezone);
}

export async function removeDinner(user: SessionUser, dinnerId: string, timezone?: string) {
  return removeMeal(user, dinnerId, timezone);
}

export async function saveReminderPrefs(user: SessionUser, body: Record<string, unknown>, timezone?: string) {
  const current = await reminderPrefs(user.id);
  const enabled = typeof body.enabled === "boolean" ? body.enabled : current.enabled;
  const time = body.time != null || body.reminderTime != null ? cleanReminderTime(body.time ?? body.reminderTime) : current.time;
  const zone = cleanTimezone(body.timezone ?? timezone ?? current.timezone);
  await sql(
    `insert into cook_reminder_prefs (user_id, enabled, reminder_time, timezone, updated_at)
     values ($1,$2,$3,$4, now())
     on conflict (user_id) do update
       set enabled = excluded.enabled, reminder_time = excluded.reminder_time, timezone = excluded.timezone, updated_at = now()`,
    [user.id, enabled, time, zone],
  );
  return getWeeklyPlan(user, zone);
}

async function addMealItemsToGrocery(user: SessionUser, meal: PlannedMeal) {
  if (meal.recipe) {
    const scale = meal.recipe.servings > 0 ? meal.servings / meal.recipe.servings : 1;
    return addRecipeToGrocery(user, { recipeId: meal.recipe.id, slug: meal.recipe.slug, scale });
  }
  const list = await addManualGroceryItem(user, { name: meal.title });
  return { ...list, added: 1, merged: 0, message: "Added 1 item" };
}

export async function addMealToGrocery(user: SessionUser, mealId: string, timezone?: string) {
  const plan = await getWeeklyPlan(user, timezone);
  const meal = plan.meals.find((item) => item.id === mealId);
  if (!meal) throw new HttpError(404, "That meal is gone.");
  const result = await addMealItemsToGrocery(user, meal);
  return {
    ...plan,
    grocery: { added: result.added, merged: result.merged, message: result.message },
  };
}

export async function addWeekToGrocery(user: SessionUser, timezone?: string) {
  const plan = await getWeeklyPlan(user, timezone);
  if (!plan.meals.length) throw new HttpError(400, "Add a meal before filling the grocery list.");
  let added = 0;
  let merged = 0;
  for (const meal of plan.meals) {
    const result = await addMealItemsToGrocery(user, meal);
    added += result.added;
    merged += result.merged;
  }
  const total = added + merged;
  return {
    ...plan,
    grocery: { added, merged, message: merged ? `Added ${total} items · merged ${merged}` : `Added ${total} items` },
  };
}

export async function markDinnerCooked(
  user: SessionUser,
  input: { dinnerId?: string; mealId?: string; recipeId?: string; cookEventId?: string | null },
  timezone?: string,
) {
  const plan = await getWeeklyPlan(user, timezone);
  const mealId = input.mealId || input.dinnerId;
  const meal = mealId
    ? plan.meals.find((item) => item.id === mealId)
    : plan.meals.find((item) => item.recipe?.id === input.recipeId && !item.cooked) ??
      plan.meals.find((item) => item.recipe?.id === input.recipeId);
  if (!meal) return plan;
  if (meal.cooked) return plan;
  await sql(
    `update weekly_plan_dinners
     set cooked_at = now(), cook_event_id = coalesce($3, cook_event_id)
     where id = $1 and user_id = $2 and cooked_at is null`,
    [meal.id, user.id, input.cookEventId ?? null],
  );
  return getWeeklyPlan(user, timezone);
}

export const markMealCooked = markDinnerCooked;

export async function markRecipeCookedThisWeek(userId: string, recipeId: string, cookEventId?: string | null) {
  const prefs = await reminderPrefs(userId);
  const today = dateKeyInZone(new Date(), prefs.timezone);
  const weekStart = weekStartSunday(today);
  const row = await one<{ id: string }>(
    `select d.id
     from weekly_plan_dinners d
     join weekly_plans p on p.id = d.plan_id
     where d.user_id = $1
       and d.recipe_id = $2
       and d.cooked_at is null
       and p.week_start = $3::date
     order by d.slot, d.created_at
     limit 1`,
    [userId, recipeId, weekStart],
  );
  if (!row) return;
  await sql(
    `update weekly_plan_dinners
     set cooked_at = now(), cook_event_id = coalesce($2, cook_event_id)
     where id = $1 and cooked_at is null`,
    [row.id, cookEventId ?? null],
  );
}

export async function replaceWeekMeals(user: SessionUser, body: Record<string, unknown>, timezone?: string) {
  const raw = Array.isArray(body.meals) ? body.meals : Array.isArray(body.dinners) ? body.dinners : null;
  if (!raw) throw new HttpError(400, "Send the meals for this week.");
  const plan = await getWeeklyPlan(user, timezone);
  const planId = await ensurePlan(user.id, plan.weekStart);
  const prepared: MealInput[] = [];
  for (const item of raw) {
    const row = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
    prepared.push(await parseMealInput(user, { mealType: row.mealType ?? "dinner", ...row }));
  }
  await transaction(async (query) => {
    await query(`delete from weekly_plan_dinners where plan_id = $1 and user_id = $2`, [planId, user.id]);
    for (const [index, meal] of prepared.entries()) {
      await query(
        `insert into weekly_plan_dinners
          (id, plan_id, user_id, recipe_id, slot, weekday, servings, meal_type, custom_meal_type, custom_title, note)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
        [
          crypto.randomUUID(),
          planId,
          user.id,
          meal.recipeId,
          index + 1,
          meal.weekday,
          meal.servings,
          meal.mealType,
          meal.customMealType,
          meal.customTitle,
          meal.note,
        ],
      );
    }
    await query(`update weekly_plans set updated_at = now() where id = $1`, [planId]);
  });
  if (body.reminders && typeof body.reminders === "object") {
    return saveReminderPrefs(user, body.reminders as Record<string, unknown>, timezone);
  }
  return getWeeklyPlan(user, timezone);
}

export async function replaceWeekDinners(user: SessionUser, body: Record<string, unknown>, timezone?: string) {
  return replaceWeekMeals(user, body, timezone);
}

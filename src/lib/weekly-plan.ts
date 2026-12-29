import { one, sql, transaction } from "./db";
import { asFlag, asIso, asNum } from "./format";
import { addRecipeToGrocery } from "./grocery";
import { HttpError } from "./http";
import { recipeReadable } from "./visibility";
import type { SessionUser } from "./types";
import {
  WEEKDAYS,
  type PlanCandidate,
  type PlannedDinner,
  type ReminderNight,
  type ReminderPrefs,
  type Weekday,
  type WeeklyPlan,
} from "./weekly-plan-types";

export type { WeeklyPlan };

const DEFAULT_ZONE = "America/New_York";
const DEFAULT_TIME = "17:00";

export function isWeekday(value: unknown): value is Weekday {
  return typeof value === "string" && (WEEKDAYS as readonly string[]).includes(value);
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

function mapDinner(row: Record<string, unknown>): PlannedDinner {
  const recipeServings = Math.max(1, asNum(row.recipe_servings) || 4);
  const chosen = row.servings == null ? recipeServings : Math.max(1, asNum(row.servings));
  const weekday = isWeekday(row.weekday) ? row.weekday : null;
  return {
    id: String(row.id),
    slot: asNum(row.slot),
    weekday,
    servings: chosen,
    cooked: Boolean(row.cooked_at),
    cookedAt: row.cooked_at ? asIso(row.cooked_at) : null,
    recipe: {
      id: String(row.recipe_id),
      slug: String(row.slug ?? ""),
      title: String(row.title ?? "Recipe"),
      image: String(row.cover_url ?? ""),
      servings: recipeServings,
      minutes: asNum(row.minutes),
      username: String(row.username ?? ""),
    },
  };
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

async function dinnerRows(userId: string, weekStart: string) {
  return sql<Record<string, unknown>>(
    `select d.id, d.slot, d.weekday, d.servings, d.cooked_at, d.recipe_id,
        r.slug, r.title, r.cover_url, r.servings as recipe_servings,
        coalesce(r.prep_minutes + r.cook_minutes, 0) as minutes,
        u.username
     from weekly_plan_dinners d
     join weekly_plans p on p.id = d.plan_id
     join recipes r on r.id = d.recipe_id
     join users u on u.id = r.author_id
     where d.user_id = $1 and p.week_start = $2::date
     order by d.slot`,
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
     where ${recipeReadable("r", "$1")}
       and coalesce(r.hidden, false) = false
       and (
         r.author_id = $1
         or exists (
           select 1 from bookmarks b
           where b.user_id = $1 and b.target_type = 'recipe' and b.target_id = r.id
         )
       )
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

async function readableCandidate(user: SessionUser, recipeId: string) {
  const row = await one<Record<string, unknown>>(
    `select r.id, r.servings from recipes r
     where r.id = $1 and ${recipeReadable("r", "$2")} and coalesce(r.hidden, false) = false
       and (
         r.author_id = $2
         or exists (
           select 1 from bookmarks b
           where b.user_id = $2 and b.target_type = 'recipe' and b.target_id = r.id
         )
       )`,
    [recipeId, user.id],
  );
  if (!row) throw new HttpError(404, "Save that recipe to your cookbook first.");
  return { id: String(row.id), servings: Math.max(1, asNum(row.servings) || 4) };
}

function reminderNights(weekStart: string, today: string, dinners: PlannedDinner[]): ReminderNight[] {
  return dinners
    .filter((dinner) => dinner.weekday && !dinner.cooked)
    .map((dinner) => {
      const weekday = dinner.weekday as Weekday;
      return {
        dinnerId: dinner.id,
        date: dateForWeekday(weekStart, weekday),
        weekday,
        title: dinner.recipe.title,
        slug: dinner.recipe.slug,
      };
    })
    .filter((night) => night.date >= today);
}

export async function getWeeklyPlan(user: SessionUser, timezone?: string): Promise<WeeklyPlan> {
  const prefs = await reminderPrefs(user.id);
  const zone = cleanTimezone(timezone || prefs.timezone);
  const today = dateKeyInZone(new Date(), zone);
  const weekStart = weekStartSunday(today);
  await ensurePlan(user.id, weekStart);
  const dinners = (await dinnerRows(user.id, weekStart)).map(mapDinner);
  const todayWeekday = weekdayFromKey(today);
  const tonight =
    dinners.find((dinner) => dinner.weekday === todayWeekday && !dinner.cooked) ??
    null;
  return {
    weekStart,
    weekEnd: addDays(weekStart, 6),
    today,
    todayWeekday,
    dinners,
    tonight,
    reminders: { ...prefs, timezone: zone },
    reminderNights: prefs.enabled ? reminderNights(weekStart, today, dinners) : [],
    candidates: await listPlanCandidates(user),
  };
}

function nextSlot(dinners: PlannedDinner[]) {
  for (const slot of [1, 2, 3]) {
    if (!dinners.some((dinner) => dinner.slot === slot)) return slot;
  }
  return 0;
}

export async function addDinner(user: SessionUser, body: Record<string, unknown>, timezone?: string) {
  const recipeId = String(body.recipeId ?? "").trim();
  if (!recipeId) throw new HttpError(400, "Choose a recipe for this week.");
  const recipe = await readableCandidate(user, recipeId);
  const weekday = body.weekday == null || body.weekday === "" || body.weekday === "week" ? null : body.weekday;
  if (weekday != null && !isWeekday(weekday)) throw new HttpError(400, "Pick a day of the week.");
  const servingsRaw = body.servings == null || body.servings === "" ? recipe.servings : Number(body.servings);
  if (!Number.isFinite(servingsRaw) || servingsRaw < 1 || servingsRaw > 50) {
    throw new HttpError(400, "Servings should be between 1 and 50.");
  }
  const plan = await getWeeklyPlan(user, timezone);
  if (plan.dinners.length >= 3) throw new HttpError(400, "This week already has three dinners.");
  if (plan.dinners.some((dinner) => dinner.recipe.id === recipe.id)) {
    throw new HttpError(400, "That dinner is already on this week's plan.");
  }
  if (weekday && plan.dinners.some((dinner) => dinner.weekday === weekday)) {
    throw new HttpError(400, "That night already has a dinner.");
  }
  const slot = nextSlot(plan.dinners);
  const planId = await ensurePlan(user.id, plan.weekStart);
  await sql(
    `insert into weekly_plan_dinners (id, plan_id, user_id, recipe_id, slot, weekday, servings)
     values ($1,$2,$3,$4,$5,$6,$7)`,
    [crypto.randomUUID(), planId, user.id, recipe.id, slot, weekday, Math.round(servingsRaw)],
  );
  await sql(`update weekly_plans set updated_at = now() where id = $1`, [planId]);
  return getWeeklyPlan(user, timezone);
}

async function ownedDinner(userId: string, dinnerId: string) {
  const row = await one<Record<string, unknown>>(
    `select d.*, p.week_start from weekly_plan_dinners d
     join weekly_plans p on p.id = d.plan_id
     where d.id = $1 and d.user_id = $2`,
    [dinnerId, userId],
  );
  if (!row) throw new HttpError(404, "That dinner is gone.");
  return row;
}

export async function patchDinner(user: SessionUser, dinnerId: string, body: Record<string, unknown>, timezone?: string) {
  const current = await ownedDinner(user.id, dinnerId);
  const plan = await getWeeklyPlan(user, timezone);
  let recipeId = String(current.recipe_id);
  if (body.recipeId != null && String(body.recipeId).trim()) {
    const recipe = await readableCandidate(user, String(body.recipeId).trim());
    if (plan.dinners.some((dinner) => dinner.id !== dinnerId && dinner.recipe.id === recipe.id)) {
      throw new HttpError(400, "That dinner is already on this week's plan.");
    }
    recipeId = recipe.id;
  }
  let weekday: Weekday | null = isWeekday(current.weekday) ? current.weekday : null;
  if ("weekday" in body) {
    if (body.weekday == null || body.weekday === "" || body.weekday === "week") weekday = null;
    else if (isWeekday(body.weekday)) weekday = body.weekday;
    else throw new HttpError(400, "Pick a day of the week.");
    if (weekday && plan.dinners.some((dinner) => dinner.id !== dinnerId && dinner.weekday === weekday)) {
      throw new HttpError(400, "That night already has a dinner.");
    }
  }
  let servings = current.servings == null ? null : asNum(current.servings);
  if (body.servings != null && body.servings !== "") {
    const next = Number(body.servings);
    if (!Number.isFinite(next) || next < 1 || next > 50) throw new HttpError(400, "Servings should be between 1 and 50.");
    servings = Math.round(next);
  }
  await sql(
    `update weekly_plan_dinners
     set recipe_id = $3, weekday = $4, servings = $5, cooked_at = case when recipe_id = $3 then cooked_at else null end,
         cook_event_id = case when recipe_id = $3 then cook_event_id else null end
     where id = $1 and user_id = $2`,
    [dinnerId, user.id, recipeId, weekday, servings],
  );
  return getWeeklyPlan(user, timezone);
}

export async function removeDinner(user: SessionUser, dinnerId: string, timezone?: string) {
  await ownedDinner(user.id, dinnerId);
  await sql(`delete from weekly_plan_dinners where id = $1 and user_id = $2`, [dinnerId, user.id]);
  return getWeeklyPlan(user, timezone);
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

export async function addWeekToGrocery(user: SessionUser, timezone?: string) {
  const plan = await getWeeklyPlan(user, timezone);
  if (!plan.dinners.length) throw new HttpError(400, "Pick a dinner before filling the grocery list.");
  let added = 0;
  let merged = 0;
  for (const dinner of plan.dinners) {
    const scale = dinner.recipe.servings > 0 ? dinner.servings / dinner.recipe.servings : 1;
    const result = await addRecipeToGrocery(user, { recipeId: dinner.recipe.id, slug: dinner.recipe.slug, scale });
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
  input: { dinnerId?: string; recipeId?: string; cookEventId?: string | null },
  timezone?: string,
) {
  const plan = await getWeeklyPlan(user, timezone);
  const dinner = input.dinnerId
    ? plan.dinners.find((item) => item.id === input.dinnerId)
    : plan.dinners.find((item) => item.recipe.id === input.recipeId);
  if (!dinner) return plan;
  if (dinner.cooked) return plan;
  await sql(
    `update weekly_plan_dinners
     set cooked_at = now(), cook_event_id = coalesce($3, cook_event_id)
     where id = $1 and user_id = $2 and cooked_at is null`,
    [dinner.id, user.id, input.cookEventId ?? null],
  );
  return getWeeklyPlan(user, timezone);
}

export async function markRecipeCookedThisWeek(userId: string, recipeId: string, cookEventId?: string | null) {
  const prefs = await reminderPrefs(userId);
  const today = dateKeyInZone(new Date(), prefs.timezone);
  const weekStart = weekStartSunday(today);
  await sql(
    `update weekly_plan_dinners d
     set cooked_at = now(), cook_event_id = coalesce($4, d.cook_event_id)
     from weekly_plans p
     where d.plan_id = p.id
       and d.user_id = $1
       and d.recipe_id = $2
       and d.cooked_at is null
       and p.week_start = $3::date`,
    [userId, recipeId, weekStart, cookEventId ?? null],
  );
}

export async function replaceWeekDinners(user: SessionUser, body: Record<string, unknown>, timezone?: string) {
  const raw = Array.isArray(body.dinners) ? body.dinners : null;
  if (!raw) throw new HttpError(400, "Send the dinners for this week.");
  if (raw.length > 3) throw new HttpError(400, "Pick up to three dinners.");
  const plan = await getWeeklyPlan(user, timezone);
  const planId = await ensurePlan(user.id, plan.weekStart);
  const seenRecipes = new Set<string>();
  const seenDays = new Set<string>();
  const prepared: { recipeId: string; weekday: Weekday | null; servings: number; slot: number }[] = [];
  for (const [index, item] of raw.entries()) {
    const row = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
    const recipe = await readableCandidate(user, String(row.recipeId ?? "").trim());
    if (seenRecipes.has(recipe.id)) throw new HttpError(400, "Each dinner can appear once this week.");
    seenRecipes.add(recipe.id);
    const weekday = row.weekday == null || row.weekday === "" || row.weekday === "week" ? null : row.weekday;
    if (weekday != null && !isWeekday(weekday)) throw new HttpError(400, "Pick a day of the week.");
    if (weekday) {
      if (seenDays.has(weekday)) throw new HttpError(400, "That night already has a dinner.");
      seenDays.add(weekday);
    }
    const servings = row.servings == null || row.servings === "" ? recipe.servings : Number(row.servings);
    if (!Number.isFinite(servings) || servings < 1 || servings > 50) {
      throw new HttpError(400, "Servings should be between 1 and 50.");
    }
    prepared.push({ recipeId: recipe.id, weekday, servings: Math.round(servings), slot: index + 1 });
  }
  await transaction(async (query) => {
    await query(`delete from weekly_plan_dinners where plan_id = $1 and user_id = $2`, [planId, user.id]);
    for (const dinner of prepared) {
      await query(
        `insert into weekly_plan_dinners (id, plan_id, user_id, recipe_id, slot, weekday, servings)
         values ($1,$2,$3,$4,$5,$6,$7)`,
        [crypto.randomUUID(), planId, user.id, dinner.recipeId, dinner.slot, dinner.weekday, dinner.servings],
      );
    }
    await query(`update weekly_plans set updated_at = now() where id = $1`, [planId]);
  });
  if (body.reminders && typeof body.reminders === "object") {
    return saveReminderPrefs(user, body.reminders as Record<string, unknown>, timezone);
  }
  return getWeeklyPlan(user, timezone);
}

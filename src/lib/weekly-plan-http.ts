import { completeCookEvent } from "./actions";
import { getCurrentUser } from "./auth";
import { readJson } from "./body";
import { assertSameOrigin, HttpError } from "./http";
import {
  addDinner,
  addMeal,
  addMealToGrocery,
  addWeekToGrocery,
  getWeeklyPlan,
  markDinnerCooked,
  patchDinner,
  patchMeal,
  removeDinner,
  removeMeal,
  replaceWeekDinners,
  replaceWeekMeals,
  saveReminderPrefs,
} from "./weekly-plan";

async function requireUser(req: Request, sameOrigin: boolean) {
  if (sameOrigin) assertSameOrigin(req);
  const user = await getCurrentUser();
  if (!user) throw new HttpError(401, "Sign in first.");
  return user;
}

async function bodyOf(req: Request) {
  const body = (await readJson(req, 40_000, "That request is too large.")) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") throw new HttpError(400, "That didn't look right.");
  return body;
}

function timezoneOf(req: Request, body?: Record<string, unknown>) {
  const url = new URL(req.url);
  return String(body?.timezone ?? url.searchParams.get("tz") ?? "").trim();
}

export async function weeklyPlanGet(req: Request, sameOrigin: boolean) {
  const user = await requireUser(req, sameOrigin);
  return getWeeklyPlan(user, timezoneOf(req));
}

export async function weeklyPlanPut(req: Request, sameOrigin: boolean) {
  const user = await requireUser(req, sameOrigin);
  const body = await bodyOf(req);
  const tz = timezoneOf(req, body);
  if (body.reminders && typeof body.reminders === "object" && !Array.isArray(body.meals) && !Array.isArray(body.dinners)) {
    return saveReminderPrefs(user, body.reminders as Record<string, unknown>, tz);
  }
  if (Array.isArray(body.meals)) return replaceWeekMeals(user, body, tz);
  if (Array.isArray(body.dinners)) return replaceWeekDinners(user, body, tz);
  if (body.enabled != null || body.time != null || body.reminderTime != null) {
    return saveReminderPrefs(user, body, tz);
  }
  throw new HttpError(400, "Send meals or reminder preferences.");
}

export async function weeklyPlanAddMeal(req: Request, sameOrigin: boolean) {
  const user = await requireUser(req, sameOrigin);
  const body = await bodyOf(req);
  return addMeal(user, body, timezoneOf(req, body));
}

export async function weeklyPlanAddDinner(req: Request, sameOrigin: boolean) {
  const user = await requireUser(req, sameOrigin);
  const body = await bodyOf(req);
  return addDinner(user, body, timezoneOf(req, body));
}

export async function weeklyPlanPatchMeal(req: Request, id: string, sameOrigin: boolean) {
  const user = await requireUser(req, sameOrigin);
  const body = await bodyOf(req);
  return patchMeal(user, id, body, timezoneOf(req, body));
}

export async function weeklyPlanPatchDinner(req: Request, id: string, sameOrigin: boolean) {
  const user = await requireUser(req, sameOrigin);
  const body = await bodyOf(req);
  return patchDinner(user, id, body, timezoneOf(req, body));
}

export async function weeklyPlanDeleteMeal(req: Request, id: string, sameOrigin: boolean) {
  const user = await requireUser(req, sameOrigin);
  return removeMeal(user, id, timezoneOf(req));
}

export async function weeklyPlanDeleteDinner(req: Request, id: string, sameOrigin: boolean) {
  const user = await requireUser(req, sameOrigin);
  return removeDinner(user, id, timezoneOf(req));
}

export async function weeklyPlanGrocery(req: Request, sameOrigin: boolean) {
  const user = await requireUser(req, sameOrigin);
  return addWeekToGrocery(user, timezoneOf(req));
}

export async function weeklyPlanMealGrocery(req: Request, id: string, sameOrigin: boolean) {
  const user = await requireUser(req, sameOrigin);
  return addMealToGrocery(user, id, timezoneOf(req));
}

export async function weeklyPlanCooked(req: Request, sameOrigin: boolean) {
  const user = await requireUser(req, sameOrigin);
  const body = await bodyOf(req);
  const recipeId = String(body.recipeId ?? "").trim();
  const mealId = String(body.mealId ?? body.dinnerId ?? "").trim();
  const tz = timezoneOf(req, body);
  let cookEventId: string | null = null;
  if (mealId) {
    const plan = await getWeeklyPlan(user, tz);
    const meal = plan.meals.find((item) => item.id === mealId);
    if (!meal) throw new HttpError(404, "That meal is gone.");
    if (meal.recipe) {
      const result = await completeCookEvent(user, meal.recipe.id, String(body.source ?? "private").slice(0, 40) || "private");
      cookEventId = result.id;
    }
    return markDinnerCooked(user, { mealId, cookEventId }, tz);
  }
  if (recipeId) {
    const result = await completeCookEvent(user, recipeId, String(body.source ?? "private").slice(0, 40) || "private");
    cookEventId = result.id;
    return markDinnerCooked(user, { recipeId, cookEventId }, tz);
  }
  throw new HttpError(400, "Choose the meal you cooked.");
}

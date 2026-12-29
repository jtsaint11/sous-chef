import { getCurrentUser } from "./auth";
import { readJson } from "./body";
import { assertSameOrigin, HttpError } from "./http";
import {
  addDinner,
  addWeekToGrocery,
  getWeeklyPlan,
  markDinnerCooked,
  patchDinner,
  removeDinner,
  replaceWeekDinners,
  saveReminderPrefs,
} from "./weekly-plan";
import { completeCookEvent } from "./actions";

async function requireUser(req: Request, sameOrigin: boolean) {
  if (sameOrigin) assertSameOrigin(req);
  const user = await getCurrentUser();
  if (!user) throw new HttpError(401, "Sign in first.");
  return user;
}

async function bodyOf(req: Request) {
  const body = (await readJson(req, 20_000, "That request is too large.")) as Record<string, unknown> | null;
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
  if (body.reminders && typeof body.reminders === "object" && !Array.isArray(body.dinners)) {
    return saveReminderPrefs(user, body.reminders as Record<string, unknown>, tz);
  }
  if (Array.isArray(body.dinners)) return replaceWeekDinners(user, body, tz);
  if (body.enabled != null || body.time != null || body.reminderTime != null) {
    return saveReminderPrefs(user, body, tz);
  }
  throw new HttpError(400, "Send dinners or reminder preferences.");
}

export async function weeklyPlanAddDinner(req: Request, sameOrigin: boolean) {
  const user = await requireUser(req, sameOrigin);
  const body = await bodyOf(req);
  return addDinner(user, body, timezoneOf(req, body));
}

export async function weeklyPlanPatchDinner(req: Request, id: string, sameOrigin: boolean) {
  const user = await requireUser(req, sameOrigin);
  const body = await bodyOf(req);
  return patchDinner(user, id, body, timezoneOf(req, body));
}

export async function weeklyPlanDeleteDinner(req: Request, id: string, sameOrigin: boolean) {
  const user = await requireUser(req, sameOrigin);
  return removeDinner(user, id, timezoneOf(req));
}

export async function weeklyPlanGrocery(req: Request, sameOrigin: boolean) {
  const user = await requireUser(req, sameOrigin);
  return addWeekToGrocery(user, timezoneOf(req));
}

export async function weeklyPlanCooked(req: Request, sameOrigin: boolean) {
  const user = await requireUser(req, sameOrigin);
  const body = await bodyOf(req);
  const recipeId = String(body.recipeId ?? "").trim();
  const dinnerId = String(body.dinnerId ?? "").trim();
  let cookEventId: string | null = null;
  if (recipeId) {
    const result = await completeCookEvent(user, recipeId, String(body.source ?? "private").slice(0, 40) || "private");
    cookEventId = result.id;
  } else if (dinnerId) {
    const plan = await getWeeklyPlan(user, timezoneOf(req, body));
    const dinner = plan.dinners.find((item) => item.id === dinnerId);
    if (!dinner) throw new HttpError(404, "That dinner is gone.");
    const result = await completeCookEvent(user, dinner.recipe.id, String(body.source ?? "private").slice(0, 40) || "private");
    cookEventId = result.id;
  } else {
    throw new HttpError(400, "Choose the dinner you cooked.");
  }
  return markDinnerCooked(user, { dinnerId: dinnerId || undefined, recipeId: recipeId || undefined, cookEventId }, timezoneOf(req, body));
}

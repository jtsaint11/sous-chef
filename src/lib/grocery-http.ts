import { getCurrentUser } from "./auth";
import { readJson } from "./body";
import {
  addManualGroceryItem,
  addRecipeToGrocery,
  clearAllGrocery,
  clearCheckedGrocery,
  deleteGroceryItem,
  listGrocery,
  patchGroceryItem,
} from "./grocery";
import { assertSameOrigin, HttpError } from "./http";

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

export async function groceryGet(req: Request, sameOrigin: boolean) {
  const user = await requireUser(req, sameOrigin);
  return listGrocery(user.id);
}

export async function groceryAddRecipe(req: Request, sameOrigin: boolean) {
  const user = await requireUser(req, sameOrigin);
  return addRecipeToGrocery(user, await bodyOf(req));
}

export async function groceryAddItem(req: Request, sameOrigin: boolean) {
  const user = await requireUser(req, sameOrigin);
  return addManualGroceryItem(user, await bodyOf(req));
}

export async function groceryPatchItem(req: Request, id: string, sameOrigin: boolean) {
  const user = await requireUser(req, sameOrigin);
  return patchGroceryItem(user, id, await bodyOf(req));
}

export async function groceryDeleteItem(req: Request, id: string, sameOrigin: boolean) {
  const user = await requireUser(req, sameOrigin);
  return deleteGroceryItem(user, id);
}

export async function groceryClearChecked(req: Request, sameOrigin: boolean) {
  const user = await requireUser(req, sameOrigin);
  return clearCheckedGrocery(user);
}

export async function groceryClearAll(req: Request, sameOrigin: boolean) {
  const user = await requireUser(req, sameOrigin);
  return clearAllGrocery(user);
}

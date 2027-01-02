import { classifyAisle, AISLES, isAisle } from "./aisle";
import { one, sql, transaction, type Querier } from "./db";
import { asFlag, asIso } from "./format";
import type { GroceryItem, GroceryList } from "./grocery-types";
import { HttpError } from "./http";
import { recipeReadable } from "./visibility";
import {
  clampScale,
  displayName,
  displayUnit,
  mergeCompatible,
  normalizeName,
  parseManualItem,
  scaleAmount,
  unitsCompatible,
} from "./quantity";
import type { SessionUser } from "./types";

export type { GroceryItem, GroceryList };

function asStringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((item) => String(item)).filter(Boolean);
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value) as unknown;
      return Array.isArray(parsed) ? parsed.map((item) => String(item)).filter(Boolean) : [];
    } catch {
      return [];
    }
  }
  return [];
}

function mapItem(row: Record<string, unknown>): GroceryItem {
  const aisle = String(row.aisle ?? "Other");
  return {
    id: String(row.id),
    ingredientName: String(row.ingredient_name ?? ""),
    normalizedName: String(row.normalized_name ?? ""),
    quantity: String(row.quantity ?? ""),
    unit: String(row.unit ?? ""),
    aisle: isAisle(aisle) ? aisle : "Other",
    checked: asFlag(row.checked),
    sourceRecipeIds: asStringArray(row.source_recipe_ids),
    sourceRecipeTitles: asStringArray(row.source_recipe_titles),
    createdAt: asIso(row.created_at),
    updatedAt: asIso(row.updated_at),
  };
}

function groupList(items: GroceryItem[]): GroceryList {
  const open = items.filter((item) => !item.checked);
  const checked = items.filter((item) => item.checked);
  const groups = AISLES.map((aisle) => ({ aisle, items: open.filter((item) => item.aisle === aisle) })).filter(
    (group) => group.items.length > 0,
  );
  const sources: { id: string; title: string }[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    item.sourceRecipeIds.forEach((id, index) => {
      if (!id || seen.has(id)) return;
      seen.add(id);
      sources.push({ id, title: item.sourceRecipeTitles[index] || "Recipe" });
    });
  }
  return { items, groups, checked, sources };
}

export async function listGrocery(userId: string, query: Querier = sql): Promise<GroceryList> {
  const rows = await query<Record<string, unknown>>(
    `select * from grocery_items where user_id = $1 order by checked, aisle, created_at, ingredient_name`,
    [userId],
  );
  return groupList(rows.map(mapItem));
}

function mergeSources(ids: string[], titles: string[], recipeId: string, recipeTitle: string) {
  if (!recipeId) return { ids, titles };
  if (ids.includes(recipeId)) return { ids, titles };
  return { ids: [...ids, recipeId], titles: [...titles, recipeTitle] };
}

async function findMatch(query: Querier, userId: string, normalized: string, unit: string) {
  const rows = await query<Record<string, unknown>>(
    `select * from grocery_items where user_id = $1 and normalized_name = $2 order by created_at`,
    [userId, normalized],
  );
  return rows.map(mapItem).find((item) => unitsCompatible(item.unit, unit)) ?? null;
}

async function insertItem(
  query: Querier,
  input: {
    userId: string;
    name: string;
    quantity: string;
    unit: string;
    recipeId?: string;
    recipeTitle?: string;
  },
) {
  const name = input.name.trim().slice(0, 160);
  if (name.length < 1) throw new HttpError(400, "Add an ingredient name.");
  const normalized = normalizeName(name) || name.toLowerCase();
  const quantity = input.quantity.trim().slice(0, 40);
  const unit = displayUnit(input.unit, quantity).slice(0, 24);
  const existing = await findMatch(query, input.userId, normalized, unit);
  if (existing) {
    const merged =
      existing.quantity && quantity && unitsCompatible(existing.unit, unit)
        ? mergeCompatible(existing.quantity, existing.unit, quantity, unit)
        : null;
    const mergedQty = merged?.quantity || existing.quantity || quantity;
    const nextUnit = merged?.unit || displayUnit(existing.unit || unit, mergedQty);
    const sources = mergeSources(existing.sourceRecipeIds, existing.sourceRecipeTitles, input.recipeId ?? "", input.recipeTitle ?? "");
    await query(
      `update grocery_items
       set ingredient_name = $6, quantity = $2, unit = $3, checked = false, source_recipe_ids = $4::jsonb, source_recipe_titles = $5::jsonb, updated_at = now()
       where id = $1`,
      [existing.id, mergedQty, nextUnit, JSON.stringify(sources.ids), JSON.stringify(sources.titles), displayName(existing.ingredientName, mergedQty, nextUnit)],
    );
    return { merged: true as const, id: existing.id };
  }
  const id = crypto.randomUUID();
  const sources = mergeSources([], [], input.recipeId ?? "", input.recipeTitle ?? "");
  await query(
    `insert into grocery_items
      (id, user_id, ingredient_name, normalized_name, quantity, unit, aisle, checked, source_recipe_ids, source_recipe_titles)
     values ($1,$2,$3,$4,$5,$6,$7,false,$8::jsonb,$9::jsonb)`,
    [id, input.userId, displayName(name, quantity, unit), normalized, quantity, unit, classifyAisle(name), JSON.stringify(sources.ids), JSON.stringify(sources.titles)],
  );
  return { merged: false as const, id };
}

async function recipeForGrocery(user: SessionUser, slug: string, recipeId: string) {
  const row = slug
    ? await one<Record<string, unknown>>(
        `select r.id, r.slug, r.title, r.hidden from recipes r
         where r.slug = $1 and ${recipeReadable("r", "$2")}`,
        [slug, user.id],
      )
    : recipeId
      ? await one<Record<string, unknown>>(
          `select r.id, r.slug, r.title, r.hidden from recipes r
           where r.id = $1 and ${recipeReadable("r", "$2")}`,
          [recipeId, user.id],
        )
      : null;
  if (!row || asFlag(row.hidden)) return null;
  const ingredients = await sql<{ amount: string; unit: string; name: string }>(
    `select amount, unit, name from ingredients where recipe_id = $1 order by position`,
    [String(row.id)],
  );
  return {
    id: String(row.id),
    slug: String(row.slug),
    title: String(row.title ?? "Recipe"),
    ingredients,
  };
}

export async function addRecipeToGrocery(user: SessionUser, body: Record<string, unknown>) {
  const slug = String(body.slug ?? body.recipeSlug ?? "").trim();
  const recipeId = String(body.recipeId ?? "").trim();
  const scale = clampScale(body.scale ?? 1);
  const recipe = await recipeForGrocery(user, slug, recipeId);
  if (!recipe) throw new HttpError(404, "That recipe is gone.");
  let added = 0;
  let merged = 0;
  const list = await transaction(async (query) => {
    for (const item of recipe.ingredients) {
      const result = await insertItem(query, {
        userId: user.id,
        name: item.name,
        quantity: scaleAmount(item.amount, scale),
        unit: item.unit,
        recipeId: recipe.id,
        recipeTitle: recipe.title,
      });
      if (result.merged) merged += 1;
      else added += 1;
    }
    return listGrocery(user.id, query);
  });
  const total = added + merged;
  return {
    ...list,
    added,
    merged,
    message: merged
      ? `Added ${total} ${total === 1 ? "item" : "items"} · merged ${merged}`
      : `Added ${total} ${total === 1 ? "item" : "items"}`,
  };
}

export async function addManualGroceryItem(user: SessionUser, body: Record<string, unknown>) {
  const raw = String(body.text ?? body.ingredientName ?? body.name ?? "").trim();
  const parsed = parseManualItem(raw);
  const name = String(body.ingredientName ?? body.name ?? parsed.name).trim() || parsed.name;
  const quantity = String(body.quantity ?? parsed.quantity).trim();
  const unit = String(body.unit ?? parsed.unit).trim();
  if (!name) throw new HttpError(400, "Type an item to add.");
  await insertItem(sql, { userId: user.id, name, quantity, unit });
  return listGrocery(user.id);
}

export async function patchGroceryItem(user: SessionUser, id: string, body: Record<string, unknown>) {
  const row = await one<Record<string, unknown>>(`select * from grocery_items where id = $1 and user_id = $2`, [id, user.id]);
  if (!row) throw new HttpError(404, "That item is gone.");
  const current = mapItem(row);
  const checked = typeof body.checked === "boolean" ? body.checked : current.checked;
  const name =
    body.ingredientName != null || body.name != null
      ? String(body.ingredientName ?? body.name)
          .trim()
          .slice(0, 160)
      : current.ingredientName;
  const quantity = body.quantity != null ? String(body.quantity).trim().slice(0, 40) : current.quantity;
  const unit = body.unit != null ? String(body.unit).trim().slice(0, 24) : current.unit;
  if (!name) throw new HttpError(400, "Keep a name on that item.");
  await sql(
    `update grocery_items
     set ingredient_name = $3, normalized_name = $4, quantity = $5, unit = $6, aisle = $7, checked = $8, updated_at = now()
     where id = $1 and user_id = $2`,
    [id, user.id, name, normalizeName(name) || name.toLowerCase(), quantity, displayUnit(unit, quantity), classifyAisle(name), checked],
  );
  return listGrocery(user.id);
}

export async function deleteGroceryItem(user: SessionUser, id: string) {
  await sql(`delete from grocery_items where id = $1 and user_id = $2`, [id, user.id]);
  return listGrocery(user.id);
}

export async function clearCheckedGrocery(user: SessionUser) {
  await sql(`delete from grocery_items where user_id = $1 and checked = true`, [user.id]);
  return listGrocery(user.id);
}

export async function clearAllGrocery(user: SessionUser) {
  await sql(`delete from grocery_items where user_id = $1`, [user.id]);
  return listGrocery(user.id);
}

import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { closeDb, one, sql } from "../src/lib/db";
import { HttpError } from "../src/lib/http";
import { ensureSeeded, resetSeedCache } from "../src/lib/seed";
import type { SessionUser } from "../src/lib/types";
import {
  addDinner,
  addMeal,
  addMealToGrocery,
  addWeekToGrocery,
  getWeeklyPlan,
  markDinnerCooked,
  patchMeal,
  removeMeal,
  replaceWeekMeals,
} from "../src/lib/weekly-plan";

const user: SessionUser = {
  id: "user_week_planner",
  username: "week_planner",
  displayName: "Week Planner",
  role: "home_cook",
  neighborhood: "Hyde Park",
  hue: 22,
  bio: "",
  avatarUrl: "",
  isDemo: false,
  onboardingCompleted: true,
};

async function insertUser() {
  await sql(
    `insert into users (id, email, username, password_hash, display_name, role, neighborhood, hue, is_demo)
     values ($1,$2,$3,'!',$4,$5,$6,$7,false)
     on conflict (id) do nothing`,
    [user.id, `${user.username}@example.test`, user.username, user.displayName, user.role, user.neighborhood, user.hue],
  );
}

async function saveRecipe(recipeId: string) {
  await sql(
    `insert into bookmarks (user_id, target_type, target_id)
     values ($1, 'recipe', $2)
     on conflict do nothing`,
    [user.id, recipeId],
  );
}

before(async () => {
  await ensureSeeded();
  await insertUser();
  await saveRecipe("recipe_roast");
  await saveRecipe("recipe_pepper");
  await saveRecipe("recipe_bowl");
  await saveRecipe("recipe_gumbo");
  await saveRecipe("recipe_salad");
});

after(async () => {
  await sql(`delete from weekly_plans where user_id = $1`, [user.id]).catch(() => undefined);
  await sql(`delete from grocery_items where user_id = $1`, [user.id]).catch(() => undefined);
  await sql(`delete from bookmarks where user_id = $1`, [user.id]).catch(() => undefined);
  await sql(`delete from recipes where id in ('recipe_own_public', 'recipe_own_private')`).catch(() => undefined);
  await sql(`delete from users where id = $1`, [user.id]).catch(() => undefined);
  await closeDb();
  resetSeedCache();
});

async function resetPlan() {
  await sql(`delete from weekly_plan_dinners where user_id = $1`, [user.id]);
}

describe("weekly meal planner", () => {
  test("keeps existing dinner rows and defaults them to dinner", async () => {
    const plan = await getWeeklyPlan(user, "America/New_York");
    await resetPlan();
    const planId = await one<{ id: string }>(`select id from weekly_plans where user_id = $1 and week_start = $2::date`, [
      user.id,
      plan.weekStart,
    ]);
    assert.ok(planId);
    await sql(
      `insert into weekly_plan_dinners (id, plan_id, user_id, recipe_id, slot, weekday, servings)
       values ('legacy_dinner', $1, $2, 'recipe_roast', 1, 'wed', 4)`,
      [planId.id, user.id],
    );
    const next = await getWeeklyPlan(user, "America/New_York");
    const meal = next.meals.find((item) => item.id === "legacy_dinner");
    assert.ok(meal);
    assert.equal(meal.mealType, "dinner");
    assert.equal(meal.weekday, "wed");
    assert.equal(meal.recipe?.id, "recipe_roast");
    assert.equal(meal.title, "Skillet Roast Chicken");
    assert.equal(next.dinners.length, next.meals.length);
  });

  test("adds more than three meals across days and meal types, including a custom meal", async () => {
    await resetPlan();
    await addMeal(user, { recipeId: "recipe_roast", weekday: "mon", mealType: "breakfast" }, "America/New_York");
    await addMeal(user, { recipeId: "recipe_pepper", weekday: "mon", mealType: "lunch" }, "America/New_York");
    await addMeal(user, { recipeId: "recipe_bowl", weekday: "tue", mealType: "dinner" }, "America/New_York");
    await addMeal(user, { recipeId: "recipe_salad", weekday: "wed", mealType: "snack" }, "America/New_York");
    await addMeal(user, { recipeId: "recipe_gumbo", weekday: "thu", mealType: "prep" }, "America/New_York");
    const plan = await addMeal(
      user,
      { title: "Sheet-pan nachos", note: "Use the leftover beans", weekday: null, mealType: "custom", customMealType: "Game night" },
      "America/New_York",
    );
    assert.equal(plan.meals.length, 6);
    assert.equal(plan.meals.filter((meal) => meal.weekday === "mon").length, 2);
    const custom = plan.meals.find((meal) => meal.title === "Sheet-pan nachos");
    assert.ok(custom);
    assert.equal(custom.recipe, null);
    assert.equal(custom.mealLabel, "Game night");
    assert.equal(custom.weekday, null);
    assert.equal(custom.note, "Use the leftover beans");
  });

  test("edits day and meal type, marks cooked, and persists after reload", async () => {
    await resetPlan();
    await addMeal(user, { recipeId: "recipe_pepper", weekday: "mon", mealType: "lunch" }, "America/New_York");
    let plan = await getWeeklyPlan(user, "America/New_York");
    const lunch = plan.meals.find((meal) => meal.recipe?.id === "recipe_pepper");
    assert.ok(lunch);
    plan = await patchMeal(user, lunch.id, { weekday: "fri", mealType: "dinner" }, "America/New_York");
    const moved = plan.meals.find((meal) => meal.id === lunch.id);
    assert.equal(moved?.weekday, "fri");
    assert.equal(moved?.mealType, "dinner");
    plan = await markDinnerCooked(user, { mealId: lunch.id }, "America/New_York");
    assert.equal(plan.meals.find((meal) => meal.id === lunch.id)?.cooked, true);
    const reloaded = await getWeeklyPlan(user, "America/New_York");
    assert.equal(reloaded.meals.length, plan.meals.length);
    assert.equal(reloaded.meals.find((meal) => meal.id === lunch.id)?.cooked, true);
    assert.equal(reloaded.meals.find((meal) => meal.id === lunch.id)?.weekday, "fri");
  });

  test("adds recipe ingredients and custom meal titles to the grocery list", async () => {
    await resetPlan();
    await addMeal(user, { recipeId: "recipe_roast", weekday: "mon", mealType: "dinner" }, "America/New_York");
    await addMeal(user, { title: "Sheet-pan nachos", weekday: null, mealType: "snack" }, "America/New_York");
    const plan = await getWeeklyPlan(user, "America/New_York");
    const recipeMeal = plan.meals.find((meal) => meal.recipe?.id === "recipe_roast");
    const custom = plan.meals.find((meal) => meal.title === "Sheet-pan nachos");
    assert.ok(recipeMeal);
    assert.ok(custom);
    const oneMeal = await addMealToGrocery(user, recipeMeal.id, "America/New_York");
    assert.ok((oneMeal.grocery?.added ?? 0) + (oneMeal.grocery?.merged ?? 0) > 0);
    const customGrocery = await addMealToGrocery(user, custom.id, "America/New_York");
    assert.equal(customGrocery.grocery?.added, 1);
    const week = await addWeekToGrocery(user, "America/New_York");
    assert.ok((week.grocery?.added ?? 0) + (week.grocery?.merged ?? 0) > 0);
    const grocery = await one<{ n: number }>(`select count(*)::int as n from grocery_items where user_id = $1`, [user.id]);
    assert.ok((grocery?.n ?? 0) > 0);
  });

  test("replaces a week with an unlimited meal list and still accepts legacy dinner adds", async () => {
    await resetPlan();
    const plan = await replaceWeekMeals(
      user,
      {
        meals: [
          { recipeId: "recipe_roast", weekday: "sun", mealType: "breakfast" },
          { recipeId: "recipe_pepper", weekday: "sun", mealType: "lunch" },
          { recipeId: "recipe_bowl", weekday: "sun", mealType: "dinner" },
          { title: "Yogurt parfait", weekday: "sat", mealType: "snack" },
        ],
      },
      "America/New_York",
    );
    assert.equal(plan.meals.length, 4);
    const afterLegacy = await addDinner(user, { recipeId: "recipe_gumbo", weekday: "sat" }, "America/New_York");
    assert.equal(afterLegacy.meals.length, 5);
    const gumbo = afterLegacy.meals.find((meal) => meal.recipe?.id === "recipe_gumbo");
    assert.equal(gumbo?.mealType, "dinner");
    const removed = await removeMeal(user, gumbo!.id, "America/New_York");
    assert.equal(removed.meals.length, 4);
  });

  test("rejects a custom meal without a title", async () => {
    await resetPlan();
    await assert.rejects(
      () => addMeal(user, { mealType: "lunch", weekday: "mon" }, "America/New_York"),
      (error: unknown) => {
        assert.ok(error instanceof HttpError);
        assert.equal(error.status, 400);
        return true;
      },
    );
  });

  test("adds picker recipes that are owned public, owned private, or saved, by id or slug", async () => {
    await resetPlan();
    await sql(
      `insert into recipes (id, author_id, slug, title, description, cover_url, image_alt, visibility)
       values
         ('recipe_own_public', $1, 'own-public-pasta', 'Own Public Pasta', 'Weeknight pasta.', '/images/roast-chicken.jpg', 'Pasta', 'public'),
         ('recipe_own_private', $1, 'own-private-stew', 'Own Private Stew', 'Family stew.', '/images/pepper-chicken.jpg', 'Stew', 'private')
       on conflict (id) do nothing`,
      [user.id],
    );
    await saveRecipe("recipe_gumbo");

    const listed = await getWeeklyPlan(user, "America/New_York");
    const ids = new Set(listed.candidates.map((candidate) => candidate.id));
    assert.equal(ids.has("recipe_own_public"), true);
    assert.equal(ids.has("recipe_own_private"), true);
    assert.equal(ids.has("recipe_gumbo"), true);

    let plan = await addMeal(user, { recipeId: "recipe_own_public", mealType: "dinner", weekday: "mon" }, "America/New_York");
    plan = await addMeal(user, { recipeId: "own-private-stew", mealType: "lunch", weekday: "tue" }, "America/New_York");
    plan = await addMeal(user, { slug: "ybor-shrimp-gumbo", mealType: "snack", weekday: "wed" }, "America/New_York");
    plan = await addMeal(user, { recipe_id: "recipe_own_private", mealType: "breakfast", weekday: "thu" }, "America/New_York");

    const titles = plan.meals.map((meal) => meal.title).sort();
    assert.deepEqual(titles, ["Own Private Stew", "Own Private Stew", "Own Public Pasta", "Sunday Shrimp Gumbo"].sort());
    assert.equal(plan.meals.find((meal) => meal.recipe?.id === "recipe_own_public")?.recipe?.slug, "own-public-pasta");
    assert.equal(plan.meals.find((meal) => meal.weekday === "tue")?.recipe?.id, "recipe_own_private");
    assert.equal(plan.meals.find((meal) => meal.recipe?.id === "recipe_gumbo")?.title, "Sunday Shrimp Gumbo");

    const reloaded = await getWeeklyPlan(user, "America/New_York");
    assert.equal(reloaded.meals.length, 4);
    await sql(`delete from recipes where id in ('recipe_own_public', 'recipe_own_private')`);
  });
});

import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { deletePost, deleteRecipe } from "../src/lib/content-delete";
import { closeDb, one, sql } from "../src/lib/db";
import { HttpError } from "../src/lib/http";
import { ensureSeeded, resetSeedCache } from "../src/lib/seed";
import type { SessionUser } from "../src/lib/types";

const owner: SessionUser = {
  id: "user_delete_owner",
  username: "delete_owner",
  displayName: "Delete Owner",
  role: "home_cook",
  neighborhood: "Hyde Park",
  hue: 18,
  bio: "",
  avatarUrl: "",
  isDemo: false,
  onboardingCompleted: true,
};

const other: SessionUser = {
  ...owner,
  id: "user_delete_other",
  username: "delete_other",
  displayName: "Delete Other",
};

async function insertUser(user: SessionUser) {
  await sql(
    `insert into users (id, email, username, password_hash, display_name, role, neighborhood, hue, is_demo)
     values ($1,$2,$3,'!',$4,$5,$6,$7,false)
     on conflict (id) do nothing`,
    [user.id, `${user.username}@example.test`, user.username, user.displayName, user.role, user.neighborhood, user.hue],
  );
}

async function count(table: string, where: string, params: unknown[]) {
  const row = await one<{ n: number }>(`select count(*)::int as n from ${table} where ${where}`, params);
  return row?.n ?? 0;
}

before(async () => {
  await ensureSeeded();
  await insertUser(owner);
  await insertUser(other);
});

after(async () => {
  await sql(`delete from recipes where author_id in ($1, $2)`, [owner.id, other.id]).catch(() => undefined);
  await sql(`delete from posts where author_id in ($1, $2)`, [owner.id, other.id]).catch(() => undefined);
  await sql(`delete from grocery_items where user_id in ($1, $2)`, [owner.id, other.id]).catch(() => undefined);
  await sql(`delete from users where id in ($1, $2)`, [owner.id, other.id]).catch(() => undefined);
  await closeDb();
  resetSeedCache();
});

describe("owner-only recipe delete", () => {
  test("rejects a non-owner and leaves the recipe in place", async () => {
    await sql(
      `insert into recipes (id, author_id, slug, title, description, cover_url, image_alt)
       values ('recipe_keep', $1, 'keep-this-recipe', 'Keep This Recipe', 'Stay.', '/images/roast-chicken.jpg', 'Keep')
       on conflict (id) do nothing`,
      [owner.id],
    );
    await assert.rejects(() => deleteRecipe(other, "keep-this-recipe"), (error: unknown) => {
      assert.ok(error instanceof HttpError);
      assert.equal(error.status, 403);
      return true;
    });
    assert.equal(await count("recipes", "id = $1", ["recipe_keep"]), 1);
  });

  test("lets the owner delete a recipe and cleans related records without breaking remixes", async () => {
    await sql(
      `insert into recipes (id, author_id, slug, title, description, cover_url, image_alt, root_id)
       values ('recipe_gone', $1, 'gone-recipe', 'Gone Recipe', 'Delete me.', '/images/roast-chicken.jpg', 'Gone', 'recipe_gone')`,
      [owner.id],
    );
    await sql(
      `insert into recipes (id, author_id, slug, title, description, cover_url, image_alt, forked_from_id, root_id)
       values ('recipe_remix_keep', $1, 'remix-keep', 'Remix Keep', 'Stay remixed.', '/images/pepper-chicken.jpg', 'Remix', 'recipe_gone', 'recipe_gone')`,
      [other.id],
    );
    await sql(`insert into ingredients (id, recipe_id, position, name) values ('ing_gone', 'recipe_gone', 1, 'salt')`);
    await sql(`insert into steps (id, recipe_id, position, body) values ('step_gone', 'recipe_gone', 1, 'Season.')`);
    await sql(`insert into step_clips (id, step_id, position, video_url) values ('clip_gone', 'step_gone', 1, '/media/roast-glide.mp4')`);
    await sql(`insert into recipe_tags (recipe_id, tag) values ('recipe_gone', 'test')`);
    await sql(
      `insert into gallery (id, target_type, target_id, position, url, kind, alt)
       values ('gal_gone', 'recipe', 'recipe_gone', 1, '/images/roast-chicken.jpg', 'image', 'Gone')`,
    );
    await sql(
      `insert into comments (id, author_id, target_type, target_id, body)
       values ('comment_gone', $1, 'recipe', 'recipe_gone', 'Looks good.')`,
      [other.id],
    );
    await sql(`insert into likes (user_id, target_type, target_id) values ($1, 'recipe', 'recipe_gone')`, [other.id]);
    await sql(`insert into bookmarks (user_id, target_type, target_id) values ($1, 'recipe', 'recipe_gone')`, [other.id]);
    await sql(
      `insert into grocery_items (id, user_id, ingredient_name, normalized_name, source_recipe_ids, source_recipe_titles)
       values ('groc_gone', $1, 'salt', 'salt', $2::jsonb, $3::jsonb)`,
      [owner.id, JSON.stringify(["recipe_gone"]), JSON.stringify(["Gone Recipe"])],
    );
    await sql(
      `insert into grocery_items (id, user_id, ingredient_name, normalized_name, source_recipe_ids, source_recipe_titles)
       values ('groc_keep', $1, 'pepper', 'pepper', $2::jsonb, $3::jsonb)`,
      [owner.id, JSON.stringify(["recipe_gone", "recipe_keep"]), JSON.stringify(["Gone Recipe", "Keep This Recipe"])],
    );
    await sql(
      `insert into posts (id, author_id, recipe_id, photo_url, image_alt, notes)
       values ('post_of_gone', $1, 'recipe_gone', '/images/roast-chicken.jpg', 'Plate', 'Cooked it.')`,
      [other.id],
    );

    const result = await deleteRecipe(owner, "gone-recipe");
    assert.equal(result.ok, true);
    assert.equal(await count("recipes", "id = $1", ["recipe_gone"]), 0);
    assert.equal(await count("ingredients", "recipe_id = $1", ["recipe_gone"]), 0);
    assert.equal(await count("steps", "recipe_id = $1", ["recipe_gone"]), 0);
    assert.equal(await count("step_clips", "id = $1", ["clip_gone"]), 0);
    assert.equal(await count("gallery", "target_type = 'recipe' and target_id = $1", ["recipe_gone"]), 0);
    assert.equal(await count("comments", "target_type = 'recipe' and target_id = $1", ["recipe_gone"]), 0);
    assert.equal(await count("likes", "target_type = 'recipe' and target_id = $1", ["recipe_gone"]), 0);
    assert.equal(await count("bookmarks", "target_type = 'recipe' and target_id = $1", ["recipe_gone"]), 0);
    assert.equal(await count("grocery_items", "id = $1", ["groc_gone"]), 0);

    const keptGrocery = await one<{ source_recipe_ids: unknown }>(`select source_recipe_ids from grocery_items where id = 'groc_keep'`);
    assert.ok(keptGrocery);
    const remaining = Array.isArray(keptGrocery.source_recipe_ids)
      ? keptGrocery.source_recipe_ids
      : JSON.parse(String(keptGrocery.source_recipe_ids));
    assert.deepEqual(remaining, ["recipe_keep"]);

    const remix = await one<{ forked_from_id: string | null; root_id: string | null }>(
      `select forked_from_id, root_id from recipes where id = 'recipe_remix_keep'`,
    );
    assert.ok(remix);
    assert.equal(remix.forked_from_id, null);
    assert.equal(remix.root_id, null);

    const plate = await one<{ recipe_id: string | null }>(`select recipe_id from posts where id = 'post_of_gone'`);
    assert.ok(plate);
    assert.equal(plate.recipe_id, null);
  });
});

describe("owner-only post delete", () => {
  test("rejects a non-owner and leaves the plate in place", async () => {
    await sql(
      `insert into posts (id, author_id, photo_url, image_alt, notes)
       values ('post_keep', $1, '/images/roast-chicken.jpg', 'Keep plate', 'Stay.')
       on conflict (id) do nothing`,
      [owner.id],
    );
    await assert.rejects(() => deletePost(other, "post_keep"), (error: unknown) => {
      assert.ok(error instanceof HttpError);
      assert.equal(error.status, 403);
      return true;
    });
    assert.equal(await count("posts", "id = $1", ["post_keep"]), 1);
  });

  test("lets the owner delete a plate and cleans related records", async () => {
    await sql(
      `insert into posts (id, author_id, photo_url, image_alt, notes)
       values ('post_gone', $1, '/images/plated-salmon.jpg', 'Gone plate', 'Delete me.')`,
      [owner.id],
    );
    await sql(
      `insert into gallery (id, target_type, target_id, position, url, kind, alt)
       values ('gal_post_gone', 'post', 'post_gone', 1, '/images/plated-salmon.jpg', 'image', 'Gone plate')`,
    );
    await sql(
      `insert into comments (id, author_id, target_type, target_id, body)
       values ('comment_post_gone', $1, 'post', 'post_gone', 'Beautiful.')`,
      [other.id],
    );
    await sql(`insert into likes (user_id, target_type, target_id) values ($1, 'post', 'post_gone')`, [other.id]);
    await sql(`insert into bookmarks (user_id, target_type, target_id) values ($1, 'post', 'post_gone')`, [other.id]);
    await sql(
      `insert into collection_items (collection_id, target_type, target_id)
       select id, 'post', 'post_gone' from collections where user_id = 'user_maya' limit 1`,
    );

    const result = await deletePost(owner, "post_gone");
    assert.equal(result.ok, true);
    assert.equal(await count("posts", "id = $1", ["post_gone"]), 0);
    assert.equal(await count("gallery", "target_type = 'post' and target_id = $1", ["post_gone"]), 0);
    assert.equal(await count("comments", "target_type = 'post' and target_id = $1", ["post_gone"]), 0);
    assert.equal(await count("likes", "target_type = 'post' and target_id = $1", ["post_gone"]), 0);
    assert.equal(await count("bookmarks", "target_type = 'post' and target_id = $1", ["post_gone"]), 0);
    assert.equal(await count("collection_items", "target_type = 'post' and target_id = $1", ["post_gone"]), 0);
  });

  test("returns 404 when the plate is already gone", async () => {
    await assert.rejects(() => deletePost(owner, "post_gone"), (error: unknown) => {
      assert.ok(error instanceof HttpError);
      assert.equal(error.status, 404);
      return true;
    });
  });
});

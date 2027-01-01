import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { signUpUser } from "../src/lib/auth";
import { closeDb, one, sql } from "../src/lib/db";
import { HttpError } from "../src/lib/http";
import { ensureSeeded, resetSeedCache } from "../src/lib/seed";

const stamp = Date.now().toString(36);
const createdUsernames: string[] = [];

function unique(prefix: string) {
  return `${prefix}_${stamp}`.slice(0, 20);
}

async function readUser(username: string) {
  return one<{
    display_name: string;
    first_name: string;
    last_name: string;
    neighborhood: string;
    role: string;
    bio: string;
  }>(
    `select display_name, first_name, last_name, neighborhood, role, bio from users where username = $1`,
    [username],
  );
}

before(async () => {
  await ensureSeeded();
});

after(async () => {
  for (const username of createdUsernames) {
    await sql(`delete from users where username = $1`, [username]).catch(() => undefined);
  }
  await closeDb();
  resetSeedCache();
});

describe("sign up", () => {
  test("creates an account from first name, last name, username, email, and password without a neighborhood", async () => {
    const username = unique("ada_sign");
    createdUsernames.push(username);
    const token = await signUpUser({
      firstName: "  Ada  ",
      lastName: " Lovelace ",
      username,
      email: `${username}@example.test`,
      password: "kitchen-pass",
    });
    assert.match(token, /^[a-f0-9]{64}$/);
    const user = await readUser(username);
    assert.ok(user);
    assert.equal(user.first_name, "Ada");
    assert.equal(user.last_name, "Lovelace");
    assert.equal(user.display_name, "Ada Lovelace");
    assert.equal(user.neighborhood, "");
    assert.equal(user.role, "home_cook");
    assert.equal(user.bio, "");
  });

  test("rejects a missing first name", async () => {
    await assert.rejects(
      () =>
        signUpUser({
          firstName: "   ",
          lastName: "Lovelace",
          username: unique("nofirst"),
          email: `${unique("nofirst")}@example.test`,
          password: "kitchen-pass",
        }),
      (error: unknown) => {
        assert.ok(error instanceof HttpError);
        assert.equal(error.status, 400);
        assert.match(error.message, /first and last name/i);
        return true;
      },
    );
  });

  test("rejects a missing last name", async () => {
    await assert.rejects(
      () =>
        signUpUser({
          firstName: "Ada",
          lastName: "",
          username: unique("nolast"),
          email: `${unique("nolast")}@example.test`,
          password: "kitchen-pass",
        }),
      (error: unknown) => {
        assert.ok(error instanceof HttpError);
        assert.equal(error.status, 400);
        assert.match(error.message, /first and last name/i);
        return true;
      },
    );
  });
});

import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cache } from "react";
import { io } from "next/cache";
import { cookies, headers } from "next/headers";
import { one, sql, transaction } from "./db";
import { ensureSeeded } from "./seed";
import { asFlag, asNum, asRole } from "./format";
import { HttpError } from "./http";
import type { SessionUser } from "./types";

export const NEIGHBORHOODS = [
  "Seminole Heights",
  "Hyde Park",
  "Ybor City",
  "West Tampa",
  "St. Pete",
  "Tampa Heights",
  "Davis Islands",
  "Channelside",
  "South Tampa",
  "Gulfport",
];

export const COOKIE = "chef_session";

const ready = cache(async () => {
  // PGlite reads the clock while it runs, and that has to happen on the request,
  // not while Next is prerendering the shell.
  await io();
  await ensureSeeded();
  return sessionToken();
});

async function sessionToken() {
  const headerList = await headers();
  const auth = headerList.get("authorization") ?? "";
  const bearer = /^Bearer ([a-f0-9]{64})$/i.exec(auth.trim());
  if (bearer) return bearer[1].toLowerCase();
  const jar = await cookies();
  return jar.get(COOKIE)?.value ?? "";
}

export async function currentSessionToken() {
  await prepareDb();
  return ready();
}

export async function prepareDb() {
  await ready();
}

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 32).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const actual = Buffer.from(hash, "hex");
  const expected = scryptSync(password, salt, 32);
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}

function mapUser(row: Record<string, unknown>): SessionUser {
  return {
    id: String(row.id),
    username: String(row.username),
    displayName: String(row.display_name),
    role: asRole(row.role),
    neighborhood: String(row.neighborhood ?? "").trim(),
    hue: Number(row.hue),
    bio: String(row.bio ?? ""),
    avatarUrl: String(row.avatar_url ?? ""),
    isDemo: asFlag(row.is_demo),
    onboardingCompleted: row.onboarding_completed == null ? true : asFlag(row.onboarding_completed),
  };
}

export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const token = await ready();
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  const row = await one<Record<string, unknown>>(
    `select id, username, display_name, role, neighborhood, hue, bio, avatar_url, is_demo, onboarding_completed
     from users u
     where exists (
       select 1 from sessions s
       where s.user_id = u.id and s.token = $1 and s.expires_at > now()
     )`,
    [token],
  );
  return row ? mapUser(row) : null;
});

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("hex");
  await sql(
    `insert into sessions (token, user_id, expires_at) values ($1, $2, now() + interval '30 days')`,
    [token, userId],
  );
  return token;
}

export async function destroySession(token: string | undefined) {
  if (token && /^[a-f0-9]{64}$/.test(token)) {
    await sql(`delete from sessions where token = $1`, [token]);
  }
}

export async function signUpUser(input: {
  email: string;
  password: string;
  username: string;
  displayName?: string;
  firstName?: string;
  lastName?: string;
  neighborhood?: string;
  role?: string;
  bio?: string;
}) {
  await ensureSeeded();
  const email = input.email.trim().toLowerCase();
  const username = input.username.trim().toLowerCase();
  const firstName = (input.firstName ?? "").trim().replace(/\s+/g, " ");
  const lastName = (input.lastName ?? "").trim().replace(/\s+/g, " ");
  const displayName = firstName && lastName ? `${firstName} ${lastName}` : (input.displayName ?? "").trim().replace(/\s+/g, " ");
  const neighborhoodRaw = (input.neighborhood ?? "").trim();
  const neighborhood = NEIGHBORHOODS.includes(neighborhoodRaw) ? neighborhoodRaw : "";
  const bio = (input.bio ?? "").trim();
  const role = input.role === "chef" ? "chef" : "home_cook";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) {
    throw new HttpError(400, "Enter a real email address.");
  }
  if (!/^[a-z0-9_]{3,20}$/.test(username)) {
    throw new HttpError(400, "Usernames are 3–20 characters: letters, numbers, and underscores.");
  }
  if (!firstName || !lastName) {
    throw new HttpError(400, "Add your first and last name.");
  }
  if (firstName.length > 40 || lastName.length > 40) {
    throw new HttpError(400, "Keep each name under 40 characters.");
  }
  if (displayName.length < 2 || displayName.length > 60) {
    throw new HttpError(400, "Add a name people will recognize.");
  }
  if (bio.length > 400) throw new HttpError(400, "Keep the bio under 400 characters.");
  if (input.password.length < 8 || input.password.length > 72) {
    throw new HttpError(400, "Use a password between 8 and 72 characters.");
  }
  const count = await one<{ n: number }>("select count(*)::int as n from users");
  if (asNum(count?.n) >= 300) throw new HttpError(400, "This beta table is full for now.");
  const passwordHash = hashPassword(input.password);
  const hue = (username.charCodeAt(0) * 17 + username.charCodeAt(1)) % 360;
  try {
    await sql(
      `insert into users (id, email, username, password_hash, display_name, first_name, last_name, bio, role, neighborhood, hue, is_demo, onboarding_completed)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,false,false)`,
      [crypto.randomUUID(), email, username, passwordHash, displayName, firstName, lastName, bio, role, neighborhood, hue],
    );
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === "23505" || (error instanceof Error && /unique|duplicate/i.test(error.message))) {
      throw new HttpError(400, "That email or username is already at the table.");
    }
    throw error;
  }
  const created = await one<{ id: string }>(`select id from users where email = $1`, [email]);
  if (!created) throw new HttpError(500, "Could not create that account.");
  return createSession(created.id);
}

export async function signInUser(emailRaw: string, password: string) {
  await prepareDb();
  const email = emailRaw.trim().toLowerCase();
  const attempt = await one<Record<string, unknown>>(
    `select failures, locked_until from login_attempts where email = $1`,
    [email],
  );
  const lockedUntil = attempt?.locked_until ? new Date(String(attempt.locked_until)).getTime() : 0;
  if (lockedUntil > Date.now()) {
    throw new HttpError(429, "Too many tries. Wait a few minutes and try again.");
  }
  const priorFailures = lockedUntil > 0 ? 0 : asNum(attempt?.failures);
  if (priorFailures > 0) {
    await new Promise((resolve) => setTimeout(resolve, Math.min(priorFailures, 5) * 400));
  }
  const row = await one<Record<string, unknown>>(
    `select id, password_hash, is_demo from users where email = $1`,
    [email],
  );
  if (row && asFlag(row.is_demo)) {
    throw new HttpError(400, "Seeded cooks use the demo switcher. Create an account for email sign-in.");
  }
  if (!row || !verifyPassword(password, String(row.password_hash))) {
    const failures = Math.min(priorFailures + 1, 20);
    const lock = failures >= 5 ? new Date(Date.now() + 15 * 60 * 1000).toISOString() : null;
    await sql(
      `insert into login_attempts (email, failures, locked_until, updated_at)
       values ($1, $2, $3, now())
       on conflict (email) do update set failures = $2, locked_until = $3, updated_at = now()`,
      [email, failures, lock],
    );
    throw new HttpError(401, "Email or password doesn't match.");
  }
  await sql(`delete from login_attempts where email = $1`, [email]);
  return createSession(String(row.id));
}

export async function deleteAccount(user: SessionUser) {
  await prepareDb();
  if (user.isDemo) throw new HttpError(400, "Demo cooks stay at the table. Create your own account to delete it.");
  const row = await one<{ email: string }>(`select email from users where id = $1`, [user.id]);
  if (!row) throw new HttpError(404, "That account is already gone.");
  await transaction(async (query) => {
    await query(
      `delete from gallery
       where (target_type = 'recipe' and target_id in (select id from recipes where author_id = $1))
          or (target_type = 'post' and target_id in (select id from posts where author_id = $1))`,
      [user.id],
    );
    await query(`delete from users where id = $1`, [user.id]);
    await query(`delete from login_attempts where email = $1`, [row.email]);
    await query(
      `delete from conversations c
       where not exists (select 1 from conversation_members m where m.conversation_id = c.id)`,
    );
  });
  return { ok: true };
}

export async function switchDemo(username: string) {
  await prepareDb();
  if (!/^[a-z0-9_]{3,20}$/.test(username)) throw new HttpError(404, "That demo cook isn't available.");
  const row = await one<{ id: string }>(
    `select id from users where username = $1 and is_demo = true`,
    [username],
  );
  if (!row) throw new HttpError(404, "That demo cook isn't available.");
  return createSession(row.id);
}

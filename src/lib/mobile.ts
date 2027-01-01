import { NextResponse } from "next/server";
import { getCurrentUser } from "./auth";
import { readJson } from "./body";
import { one } from "./db";
import { asFlag } from "./format";
import { HttpError, jsonError } from "./http";
import type { SessionUser } from "./types";

export async function mobileRoute(run: () => Promise<unknown>, status = 200) {
  try {
    return NextResponse.json(await run(), { status });
  } catch (error) {
    return jsonError(error);
  }
}

export async function requireMobileUser() {
  const user = await getCurrentUser();
  if (!user) throw new HttpError(401, "Sign in first.");
  return user;
}

export async function optionalMobileUser() {
  return getCurrentUser();
}

export async function mobileBody(req: Request, max = 200_000) {
  const body = (await readJson(req, max, "That request is too large.")) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") throw new HttpError(400, "That didn't look right.");
  return body;
}

export async function userFromToken(token: string) {
  const row = await one<Record<string, unknown>>(
    `select u.id, u.username, u.display_name, u.role, u.neighborhood, u.hue, u.bio, u.avatar_url, u.is_demo, u.onboarding_completed
     from sessions s join users u on u.id = s.user_id
     where s.token = $1 and s.expires_at > now()`,
    [token],
  );
  if (!row) throw new HttpError(401, "Sign in first.");
  return {
    id: String(row.id),
    username: String(row.username),
    displayName: String(row.display_name),
    role: row.role === "chef" ? ("chef" as const) : ("home_cook" as const),
    neighborhood: String(row.neighborhood ?? "").trim(),
    hue: Number(row.hue),
    bio: String(row.bio ?? ""),
    avatarUrl: String(row.avatar_url ?? ""),
    isDemo: asFlag(row.is_demo),
    onboardingCompleted: row.onboarding_completed == null ? true : asFlag(row.onboarding_completed),
  };
}

export function publicUser(user: SessionUser) {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    role: user.role,
    neighborhood: user.neighborhood,
    hue: user.hue,
    bio: user.bio,
    avatarUrl: user.avatarUrl,
    isDemo: user.isDemo,
    onboardingCompleted: user.onboardingCompleted,
  };
}

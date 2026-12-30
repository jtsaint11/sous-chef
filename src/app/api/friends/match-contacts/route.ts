import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { readJson } from "@/lib/body";
import { cleanHashes, matchContactHashes } from "@/lib/friends";
import { assertSameOrigin, HttpError, jsonError } from "@/lib/http";

const recent = new Map<string, number[]>();

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await getCurrentUser();
    if (!user) throw new HttpError(401, "Sign in first.");
    if (!withinBudget(user.id)) throw new HttpError(429, "Wait a moment before checking contacts again.");
    const body = (await readJson(req, 200_000, "That request is too large.")) as { hashes?: unknown } | null;
    const hashes = cleanHashes(body?.hashes);
    const people = await matchContactHashes(user.id, hashes);
    return NextResponse.json({ people });
  } catch (error) {
    return jsonError(error);
  }
}

function withinBudget(userId: string) {
  const now = Date.now();
  const stamps = (recent.get(userId) ?? []).filter((at) => now - at < 60_000);
  if (stamps.length >= 8) {
    recent.set(userId, stamps);
    return false;
  }
  stamps.push(now);
  recent.set(userId, stamps);
  return true;
}

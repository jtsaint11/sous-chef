import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { readJson } from "@/lib/body";
import { cleanHashes, matchContactHashes } from "@/lib/friends";
import { assertSameOrigin, HttpError, jsonError } from "@/lib/http";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await getCurrentUser();
    if (!user) throw new HttpError(401, "Sign in first.");
    const body = (await readJson(req, 200_000, "That request is too large.")) as { hashes?: unknown } | null;
    const hashes = cleanHashes(body?.hashes);
    const people = await matchContactHashes(user.id, hashes);
    return NextResponse.json({ people });
  } catch (error) {
    return jsonError(error);
  }
}

import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createBite, getBiteTray } from "@/lib/bites";
import { readJson } from "@/lib/body";
import { assertSameOrigin, HttpError, jsonError } from "@/lib/http";

export async function GET() {
  try {
    const user = await getCurrentUser();
    return NextResponse.json(await getBiteTray(user));
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await getCurrentUser();
    if (!user) throw new HttpError(401, "Sign in first.");
    const body = (await readJson(req, 8_000, "That request is too large.")) as Record<string, unknown> | null;
    if (!body) throw new HttpError(400, "That didn't look right.");
    return NextResponse.json(await createBite(user, body));
  } catch (error) {
    return jsonError(error);
  }
}

import { NextResponse } from "next/server";
import { performAction } from "@/lib/actions";
import { getCurrentUser } from "@/lib/auth";
import { readJson } from "@/lib/body";
import { assertSameOrigin, HttpError, jsonError } from "@/lib/http";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await getCurrentUser();
    if (!user) throw new HttpError(401, "Sign in first.");
    const body = (await readJson(req, 200_000, "That request is too large.")) as Record<string, unknown> | null;
    if (!body || typeof body !== "object") throw new HttpError(400, "That didn't look right.");
    return NextResponse.json(await performAction(user, body));
  } catch (error) {
    return jsonError(error);
  }
}

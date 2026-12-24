import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { COOKIE, signInUser } from "@/lib/auth";
import { readJson } from "@/lib/body";
import { assertSameOrigin, HttpError, jsonError, sessionCookieFor } from "@/lib/http";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const body = (await readJson(req, 20_000, "That request is too large.")) as { email?: string; password?: string } | null;
    if (!body) throw new HttpError(400, "That didn't look right.");
    const token = await signInUser(body.email ?? "", body.password ?? "");
    const jar = await cookies();
    jar.set(COOKIE, token, sessionCookieFor(req));
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}

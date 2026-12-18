import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { COOKIE, destroySession, switchDemo } from "@/lib/auth";
import { readJson } from "@/lib/body";
import { assertSameOrigin, jsonError, sessionCookie } from "@/lib/http";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const body = (await readJson(req, 5_000, "That request is too large.")) as { username?: string } | null;
    const jar = await cookies();
    const previous = jar.get(COOKIE)?.value;
    const token = await switchDemo(body?.username ?? "");
    if (previous && previous !== token) await destroySession(previous);
    jar.set(COOKIE, token, sessionCookie);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}

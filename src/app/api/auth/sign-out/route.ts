import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { COOKIE, destroySession } from "@/lib/auth";
import { assertSameOrigin, jsonError, sessionCookieFor } from "@/lib/http";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const jar = await cookies();
    await destroySession(jar.get(COOKIE)?.value);
    jar.set(COOKIE, "", { ...sessionCookieFor(req), maxAge: 0 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}

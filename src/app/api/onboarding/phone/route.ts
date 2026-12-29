import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { readJson } from "@/lib/body";
import { sql } from "@/lib/db";
import { assertSameOrigin, HttpError, jsonError } from "@/lib/http";
import { pepperPhoneHash } from "@/lib/phone-pepper";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await getCurrentUser();
    if (!user) throw new HttpError(401, "Sign in first.");
    const body = (await readJson(req, 2_000, "That request is too large.")) as { hash?: unknown } | null;
    const hash = typeof body?.hash === "string" ? body.hash.trim().toLowerCase() : "";
    if (!/^[a-f0-9]{64}$/.test(hash)) throw new HttpError(400, "That phone number could not be saved.");
    await sql(`update users set phone_hash = $2 where id = $1`, [user.id, await pepperPhoneHash(hash)]);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}

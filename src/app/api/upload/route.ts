import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { readJson } from "@/lib/body";
import { sql } from "@/lib/db";
import { assertSameOrigin, HttpError, jsonError } from "@/lib/http";
import { VIDEO_MAX } from "@/lib/media-type";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await getCurrentUser();
    if (!user) throw new HttpError(401, "Sign in first.");
    const body = (await readJson(req, 8_000, "That request is too large.")) as { name?: unknown; size?: unknown } | null;
    const size = typeof body?.size === "number" ? Math.floor(body.size) : 0;
    if (size <= 0) throw new HttpError(400, "That video file is empty.");
    if (size > VIDEO_MAX) throw new HttpError(400, "That video is over 250 MB. Trim it and try again.");
    await sql(`delete from uploads where owner_id = $1`, [user.id]);
    const id = `upl_${randomBytes(16).toString("hex")}`;
    await sql(
      `insert into uploads (id, owner_id, size, received, bytes) values ($1,$2,$3,0,''::bytea)`,
      [id, user.id, size],
    );
    return NextResponse.json({ id });
  } catch (error) {
    return jsonError(error);
  }
}

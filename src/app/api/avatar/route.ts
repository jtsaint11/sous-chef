import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { readBounded } from "@/lib/body";
import { sql, transaction } from "@/lib/db";
import { assertSameOrigin, HttpError, jsonError } from "@/lib/http";
import { photoFromUpload } from "@/lib/media-edit";
import { sniffMedia } from "@/lib/media-type";

const MAX = 25_000_000;

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await getCurrentUser();
    if (!user) throw new HttpError(401, "Sign in first.");
    const bytes = await readBounded(req, MAX, "Use a photo under 25 MB.");
    const sniffed = sniffMedia(bytes.subarray(0, 64));
    if (!sniffed || !sniffed.startsWith("image/") || sniffed === "image/gif") throw new HttpError(400, "Use a JPEG, PNG, WebP, or HEIC photo.");
    const photo = await photoFromUpload(bytes, sniffed);
    const url = `/api/avatar/${encodeURIComponent(user.id)}?v=${Date.now()}`;
    await transaction(async (query) => {
      await query(
        `insert into avatars (user_id, mime, bytes, updated_at) values ($1,$2,$3, now())
         on conflict (user_id) do update set mime = excluded.mime, bytes = excluded.bytes, updated_at = now()`,
        [user.id, photo.mime, photo.bytes],
      );
      await query(`update users set avatar_url = $2 where id = $1`, [user.id, url]);
    });
    return NextResponse.json({ url });
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await getCurrentUser();
    if (!user) throw new HttpError(401, "Sign in first.");
    await sql(`delete from avatars where user_id = $1`, [user.id]);
    await sql(`update users set avatar_url = '' where id = $1`, [user.id]);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}

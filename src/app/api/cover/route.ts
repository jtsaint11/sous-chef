import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { readBounded } from "@/lib/body";
import { sql, transaction } from "@/lib/db";
import { assertSameOrigin, HttpError, jsonError } from "@/lib/http";

const MAX = 3_500_000;

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await getCurrentUser();
    if (!user) throw new HttpError(401, "Sign in first.");
    const bytes = await readBounded(req, MAX, "That header photo couldn't be saved. Try another photo.");
    const mime = sniff(bytes);
    if (!mime) throw new HttpError(400, "Use a JPEG, PNG, or WebP photo.");
    const url = `/api/cover/${encodeURIComponent(user.id)}?v=${Date.now()}`;
    await transaction(async (query) => {
      await query(
        `insert into covers (user_id, mime, bytes, updated_at) values ($1,$2,$3, now())
         on conflict (user_id) do update set mime = excluded.mime, bytes = excluded.bytes, updated_at = now()`,
        [user.id, mime, bytes],
      );
      await query(`update users set cover_url = $2 where id = $1`, [user.id, url]);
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
    await sql(`delete from covers where user_id = $1`, [user.id]);
    await sql(`update users set cover_url = null where id = $1`, [user.id]);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}

function sniff(buf: Uint8Array) {
  if (buf.length < 16 || buf.length > MAX) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "image/png";
  if (buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 && buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50) {
    return "image/webp";
  }
  return null;
}

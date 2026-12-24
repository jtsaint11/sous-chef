import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { readBounded } from "@/lib/body";
import { one, sql, transaction } from "@/lib/db";
import { toBytes } from "@/lib/bytes";
import { asNum } from "@/lib/format";
import { assertSameOrigin, HttpError, jsonError } from "@/lib/http";
import { CHUNK_MAX, sniffMedia } from "@/lib/media-type";
import { ensurePoster } from "@/lib/poster";

export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(req);
    const user = await getCurrentUser();
    if (!user) throw new HttpError(401, "Sign in first.");
    const { id } = await ctx.params;
    if (!/^upl_[a-f0-9]{32}$/.test(id)) throw new HttpError(404, "That upload isn't here.");
    const offset = Number(req.headers.get("x-upload-offset") ?? "");
    if (!Number.isInteger(offset) || offset < 0) throw new HttpError(400, "The video upload got out of order. Start again.");
    const chunk = await readBounded(req, CHUNK_MAX, "That piece of the video is too large. Try again.");
    if (chunk.byteLength === 0) throw new HttpError(400, "That piece of the video was empty.");
    const received = await transaction(async (query) => {
      const rows = await query<{ received: number }>(
        `update uploads
         set bytes = bytes || $2, received = received + $3
         where id = $1 and owner_id = $4 and received = $5 and received + $3 <= size
         returning received`,
        [id, chunk, chunk.byteLength, user.id, offset],
      );
      return rows[0]?.received ?? null;
    });
    if (received == null) {
      const row = await one<{ received: number }>(`select received from uploads where id = $1 and owner_id = $2`, [id, user.id]);
      if (!row) throw new HttpError(404, "That upload expired. Start the video again.");
      throw new HttpError(409, "The video upload got out of order. Start again.");
    }
    return NextResponse.json({ received: asNum(received) });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(_req);
    const user = await getCurrentUser();
    if (!user) throw new HttpError(401, "Sign in first.");
    const { id } = await ctx.params;
    if (!/^upl_[a-f0-9]{32}$/.test(id)) throw new HttpError(404, "That upload isn't here.");
    const row = await one<{ received: number; size: number; head: unknown }>(
      `select received, size, substring(bytes from 1 for 64) as head from uploads where id = $1 and owner_id = $2`,
      [id, user.id],
    );
    if (!row) throw new HttpError(404, "That upload expired. Start the video again.");
    if (asNum(row.received) !== asNum(row.size)) throw new HttpError(400, "The video upload was incomplete. Try again.");
    const mime = sniffMedia(toBytes(row.head));
    if (!mime || !mime.startsWith("video/")) {
      await sql(`delete from uploads where id = $1 and owner_id = $2`, [id, user.id]);
      throw new HttpError(400, "This video format isn't supported. Use a MOV, MP4, M4V, WebM, or 3GP file.");
    }
    const videos = await one<{ n: number }>(`select count(*)::int as n from media where owner_id = $1 and mime like 'video/%'`, [user.id]);
    if (asNum(videos?.n) >= 8) throw new HttpError(400, "That's enough video for this beta. Remove one before adding another.");
    const mine = await one<{ n: number }>(`select count(*)::int as n from media where owner_id = $1`, [user.id]);
    if (asNum(mine?.n) >= 40) throw new HttpError(400, "You've uploaded enough files for this beta.");
    const total = await one<{ n: number }>("select count(*)::int as n from media");
    if (asNum(total?.n) >= 400) throw new HttpError(400, "The kitchen is full of uploads for now.");
    const mediaId = `med_${randomBytes(16).toString("hex")}`;
    const saved = await sql(
      `insert into media (id, owner_id, mime, bytes)
       select $1, owner_id, $2, bytes from uploads
       where id = $3 and owner_id = $4 and received = size
       returning id`,
      [mediaId, mime, id, user.id],
    );
    await sql(`delete from uploads where id = $1 and owner_id = $2`, [id, user.id]);
    if (!saved.length) throw new HttpError(400, "The video upload was incomplete. Try again.");
    await ensurePoster(mediaId);
    return NextResponse.json({ id: mediaId, url: `/api/media/${mediaId}`, mime });
  } catch (error) {
    return jsonError(error);
  }
}

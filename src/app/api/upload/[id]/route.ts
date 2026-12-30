import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { readBounded } from "@/lib/body";
import { one, sql, transaction } from "@/lib/db";
import { toBytes } from "@/lib/bytes";
import { asNum } from "@/lib/format";
import { assertSameOrigin, HttpError, jsonError } from "@/lib/http";
import { CHUNK_MAX, PHOTO_MAX, sniffMedia } from "@/lib/media-type";
import { ensurePlayable, ensurePoster } from "@/lib/poster";
import { bakePhoto, bakeVideo, photoFromUpload, posterAt } from "@/lib/media-edit";
import { parseEdits } from "@/lib/media-edits";
import { guardUploadedVideo, parseVideoPurpose } from "@/lib/video-guard";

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
      const upload = await query<{ received: number; size: number }>(
        `select received, size from uploads where id = $1 and owner_id = $2`,
        [id, user.id],
      );
      const row = upload[0];
      if (!row) return null;
      if (asNum(row.received) === offset + chunk.byteLength) return asNum(row.received);
      if (asNum(row.received) !== offset || offset + chunk.byteLength > asNum(row.size)) return null;
      await query(
        `insert into upload_chunks (upload_id, start_offset, bytes) values ($1,$2,$3)
         on conflict (upload_id, start_offset) do update set bytes = excluded.bytes`,
        [id, offset, chunk],
      );
      const updated = await query<{ received: number }>(
        `update uploads set received = $2 where id = $1 and owner_id = $3 and received = $4 returning received`,
        [id, offset + chunk.byteLength, user.id, offset],
      );
      return updated[0]?.received ?? null;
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
    const finished = await readFinish(_req);
    const edits = parseEdits(finished.edits) ?? parseEdits({ muted: true });
    const user = await getCurrentUser();
    if (!user) throw new HttpError(401, "Sign in first.");
    const { id } = await ctx.params;
    if (!/^upl_[a-f0-9]{32}$/.test(id)) throw new HttpError(404, "That upload isn't here.");
    const row = await one<{ received: number; size: number }>(
      `select received, size from uploads where id = $1 and owner_id = $2`,
      [id, user.id],
    );
    if (!row) throw new HttpError(404, "That upload expired. Start the upload again.");
    if (asNum(row.received) !== asNum(row.size)) throw new HttpError(400, "The upload was incomplete. Try again.");
    const parts = await sql<{ start_offset: number; bytes: unknown }>(
      `select start_offset, bytes from upload_chunks where upload_id = $1 order by start_offset`,
      [id],
    );
    const bytes = joinChunks(parts, asNum(row.size));
    const mime = sniffMedia(bytes.subarray(0, 64));
    if (finished.target === "avatar" || finished.target === "cover") {
      return finishProfilePhoto(user.id, id, bytes, finished.target);
    }
    if (mime?.startsWith("image/")) {
      return finishPhoto(user.id, id, bytes, mime, edits);
    }
    if (!mime || !mime.startsWith("video/")) {
      await sql(`delete from uploads where id = $1 and owner_id = $2`, [id, user.id]);
      throw new HttpError(400, "This video format isn't supported. Use a MOV, MP4, M4V, WebM, or 3GP file.");
    }
    const videos = await one<{ n: number }>(`select count(*)::int as n from media where owner_id = $1 and mime like 'video/%'`, [user.id]);
    if (asNum(videos?.n) >= 80) throw new HttpError(400, "That's enough video for this kitchen. Remove one before adding another.");
    const mine = await one<{ n: number }>(`select count(*)::int as n from media where owner_id = $1`, [user.id]);
    if (asNum(mine?.n) >= 200) throw new HttpError(400, "You've uploaded enough files for this kitchen.");
    const total = await one<{ n: number }>("select count(*)::int as n from media");
    if (asNum(total?.n) >= 2000) throw new HttpError(400, "The kitchen is full of uploads for now.");
    const mediaId = `med_${randomBytes(16).toString("hex")}`;
    const edited = await bakeVideo(bytes, mime, edits);
    const guarded = await guardUploadedVideo(edited ?? bytes, edited ? "video/mp4" : mime, finished.purpose);
    const stored = guarded.bytes;
    const storedMime = guarded.mime;
    await sql(`insert into media (id, owner_id, mime, bytes) values ($1,$2,$3,$4)`, [mediaId, user.id, storedMime, stored]);
    await sql(`delete from uploads where id = $1 and owner_id = $2`, [id, user.id]);
    if (edits && (edits.coverSec > 0 || edited)) {
      const coverAt = edited ? Math.max(0, edits.coverSec - edits.trimStart) : edits.coverSec;
      const poster = await posterAt(stored, storedMime, coverAt || 0.1);
      if (poster) await sql(`update media set poster = $2 where id = $1`, [mediaId, poster]);
    }
    await ensurePoster(mediaId);
    await ensurePlayable(mediaId);
    return NextResponse.json({ id: mediaId, url: `/api/media/${mediaId}`, mime: storedMime });
  } catch (error) {
    return jsonError(error);
  }
}

async function readFinish(req: Request) {
  const type = req.headers.get("content-type") ?? "";
  if (!type.includes("application/json")) return { edits: null, target: "media" as const, purpose: "hero" as const };
  const body = (await req.json().catch(() => null)) as { edits?: unknown; target?: unknown; purpose?: unknown } | null;
  const target = body?.target === "avatar" || body?.target === "cover" ? body.target : "media";
  return { edits: body?.edits ?? null, target, purpose: parseVideoPurpose(body?.purpose) };
}

async function finishPhoto(userId: string, uploadId: string, incoming: Uint8Array, mimeIn: string, edits: ReturnType<typeof parseEdits>) {
  if (incoming.byteLength > PHOTO_MAX) throw new HttpError(400, "Use a photo under 25 MB.");
  const baked = await bakePhoto(incoming, mimeIn, edits);
  const mine = await one<{ n: number }>(`select count(*)::int as n from media where owner_id = $1`, [userId]);
  if (asNum(mine?.n) >= 200) throw new HttpError(400, "You've uploaded enough files for this kitchen.");
  const total = await one<{ n: number }>("select count(*)::int as n from media");
  if (asNum(total?.n) >= 400) throw new HttpError(400, "The kitchen is full of photos for now.");
  const mediaId = `med_${randomBytes(16).toString("hex")}`;
  await sql(`insert into media (id, owner_id, mime, bytes) values ($1,$2,$3,$4)`, [mediaId, userId, baked.mime, baked.bytes]);
  await sql(`delete from uploads where id = $1 and owner_id = $2`, [uploadId, userId]);
  return NextResponse.json({ id: mediaId, url: `/api/media/${mediaId}`, mime: baked.mime });
}

async function finishProfilePhoto(userId: string, uploadId: string, bytes: Uint8Array, target: "avatar" | "cover") {
  if (bytes.byteLength > PHOTO_MAX) throw new HttpError(400, "Use a photo under 25 MB.");
  const sniffed = sniffMedia(bytes.subarray(0, 64));
  if (!sniffed || !sniffed.startsWith("image/") || sniffed === "image/gif") {
    await sql(`delete from uploads where id = $1 and owner_id = $2`, [uploadId, userId]);
    throw new HttpError(400, "Use a JPEG, PNG, WebP, or HEIC photo.");
  }
  const photo = await photoFromUpload(bytes, sniffed);
  const mime = photo.mime;
  const stored = photo.bytes;
  if (target === "avatar") {
    const url = `/api/avatar/${encodeURIComponent(userId)}?v=${Date.now()}`;
    await sql(
      `insert into avatars (user_id, mime, bytes, updated_at) values ($1,$2,$3, now())
       on conflict (user_id) do update set mime = excluded.mime, bytes = excluded.bytes, updated_at = now()`,
      [userId, mime, stored],
    );
    await sql(`update users set avatar_url = $2 where id = $1`, [userId, url]);
    await sql(`delete from uploads where id = $1 and owner_id = $2`, [uploadId, userId]);
    return NextResponse.json({ url });
  }
  const url = `/api/cover/${encodeURIComponent(userId)}?v=${Date.now()}`;
  await sql(
    `insert into covers (user_id, mime, bytes, updated_at) values ($1,$2,$3, now())
     on conflict (user_id) do update set mime = excluded.mime, bytes = excluded.bytes, updated_at = now()`,
    [userId, mime, stored],
  );
  await sql(`update users set cover_url = $2 where id = $1`, [userId, url]);
  await sql(`delete from uploads where id = $1 and owner_id = $2`, [uploadId, userId]);
  return NextResponse.json({ url });
}

function joinChunks(parts: { start_offset: number; bytes: unknown }[], size: number) {
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const part of parts) {
    const chunk = toBytes(part.bytes);
    if (asNum(part.start_offset) !== offset) throw new HttpError(400, "The upload was incomplete. Try again.");
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  if (offset !== size) throw new HttpError(400, "The upload was incomplete. Try again.");
  return bytes;
}

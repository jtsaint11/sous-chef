import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { readBounded } from "@/lib/body";
import { one, sql } from "@/lib/db";
import { asNum } from "@/lib/format";
import { assertSameOrigin, HttpError, jsonError } from "@/lib/http";
import { PHOTO_MAX, sniffMedia } from "@/lib/media-type";
import { ensurePlayable, ensurePoster } from "@/lib/poster";
import { bakePhoto, bakeVideo } from "@/lib/media-edit";
import { parseEdits } from "@/lib/media-edits";
import { guardUploadedVideo, parseVideoPurpose } from "@/lib/video-guard";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await getCurrentUser();
    if (!user) throw new HttpError(401, "Sign in first.");
    const bytesIn = await readBounded(req, 30_000_000, "Use a photo under 25 MB or a video under 28 MB.");
    const type = req.headers.get("content-type") ?? "";
    const form = await new Request("http://sous.local/upload", {
      method: "POST",
      headers: { "content-type": type },
      body: bytesIn,
    }).formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new HttpError(400, "Choose a photo or video.");
    if (file.size <= 0 || file.size > 28_000_000) throw new HttpError(400, "Use a photo under 25 MB. Videos upload in smaller pieces and can be up to 250 MB.");
    const incoming = new Uint8Array(await file.arrayBuffer());
    const mimeIn = sniffMedia(incoming);
    if (!mimeIn) throw new HttpError(400, "Use a JPEG, PNG, WebP, HEIC, MOV, MP4, M4V, WebM, or 3GP file.");
    const edits = parseEdits(form.get("edits")) ?? parseEdits({ muted: true });
    const purpose = parseVideoPurpose(form.get("purpose"));
    const baked = mimeIn.startsWith("image/")
      ? await bakePhoto(incoming, mimeIn, edits)
      : { bytes: (await bakeVideo(incoming, mimeIn, edits)) ?? incoming, mime: mimeIn };
    const guarded = mimeIn.startsWith("video/") ? await guardUploadedVideo(baked.bytes, baked.bytes !== incoming ? "video/mp4" : baked.mime, purpose) : baked;
    const bytes = guarded.bytes;
    const mime = guarded.mime;
    if (mime.startsWith("image/") && file.size > PHOTO_MAX) throw new HttpError(400, "Use a photo under 25 MB.");
    if (mime.startsWith("video/")) {
      const videos = await one<{ n: number }>(`select count(*)::int as n from media where owner_id = $1 and mime like 'video/%'`, [user.id]);
      if (asNum(videos?.n) >= 80) throw new HttpError(400, "That's enough video for this kitchen. Remove one before adding another.");
    }
    const mine = await one<{ n: number }>(`select count(*)::int as n from media where owner_id = $1`, [user.id]);
    if (asNum(mine?.n) >= 200) throw new HttpError(400, "You've uploaded enough files for this kitchen.");
    const total = await one<{ n: number }>("select count(*)::int as n from media");
    if (asNum(total?.n) >= 400) throw new HttpError(400, "The kitchen is full of photos for now.");
    const id = `med_${randomBytes(16).toString("hex")}`;
    await sql(`insert into media (id, owner_id, mime, bytes) values ($1,$2,$3,$4)`, [id, user.id, mime, bytes]);
    if (mime.startsWith("video/")) {
      await ensurePoster(id);
      await ensurePlayable(id);
    }
    return NextResponse.json({ id, url: `/api/media/${id}` });
  } catch (error) {
    return jsonError(error);
  }
}

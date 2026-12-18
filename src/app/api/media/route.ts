import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { readBounded } from "@/lib/body";
import { one, sql } from "@/lib/db";
import { asNum } from "@/lib/format";
import { assertSameOrigin, HttpError, jsonError } from "@/lib/http";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await getCurrentUser();
    if (!user) throw new HttpError(401, "Sign in first.");
    const bytesIn = await readBounded(req, 30_000_000, "Use a photo under 4.5 MB or a video under 28 MB.");
    const type = req.headers.get("content-type") ?? "";
    const form = await new Request("http://sous.local/upload", {
      method: "POST",
      headers: { "content-type": type },
      body: bytesIn,
    }).formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new HttpError(400, "Choose a photo.");
    if (file.size <= 0 || file.size > 28_000_000) throw new HttpError(400, "Use a photo under 4.5 MB or a video under 28 MB.");
    const bytes = new Uint8Array(await file.arrayBuffer());
    const mime = sniff(bytes);
    if (!mime) throw new HttpError(400, "Use a JPEG, PNG, WebP, MP4, or WebM file.");
    if (mime.startsWith("image/") && file.size > 4_500_000) throw new HttpError(400, "Use a photo under 4.5 MB.");
    if (mime.startsWith("video/")) {
      const videos = await one<{ n: number }>(`select count(*)::int as n from media where owner_id = $1 and mime like 'video/%'`, [user.id]);
      if (asNum(videos?.n) >= 8) throw new HttpError(400, "That's enough video for this beta.");
    }
    const mine = await one<{ n: number }>(`select count(*)::int as n from media where owner_id = $1`, [user.id]);
    if (asNum(mine?.n) >= 40) throw new HttpError(400, "You've uploaded enough photos for this beta.");
    const total = await one<{ n: number }>("select count(*)::int as n from media");
    if (asNum(total?.n) >= 400) throw new HttpError(400, "The kitchen is full of photos for now.");
    const id = `med_${randomBytes(16).toString("hex")}`;
    await sql(`insert into media (id, owner_id, mime, bytes) values ($1,$2,$3,$4)`, [id, user.id, mime, bytes]);
    return NextResponse.json({ id, url: `/api/media/${id}` });
  } catch (error) {
    return jsonError(error);
  }
}

function sniff(buf: Uint8Array) {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.length > 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "image/png";
  if (
    buf.length > 12 &&
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return "image/webp";
  }
  if (buf.length > 12 && buf[4] === 0x66 && buf[5] === 0x74 && buf[6] === 0x79 && buf[7] === 0x70) return "video/mp4";
  if (buf.length > 4 && buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return "video/webm";
  return null;
}

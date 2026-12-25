import { one } from "@/lib/db";
import { prepareDb } from "@/lib/auth";
import { toBytes } from "@/lib/bytes";
import { ensurePlayable } from "@/lib/poster";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const loaded = await loadMeta(ctx);
  if (!loaded) return new Response("Not found", { status: 404 });
  const { id, mime, size, ready } = loaded;
  const etag = `"${id}-${size}"`;
  const rangeHeader = req.headers.get("range");
  if (!rangeHeader && req.headers.get("if-none-match") === etag) {
    return new Response(null, { status: 304, headers: cacheHeaders(mime, size, etag, ready) });
  }
  const range = parseRange(rangeHeader, size);
  if (rangeHeader && !range) {
    return new Response(null, {
      status: 416,
      headers: { "content-range": `bytes */${size}`, "accept-ranges": "bytes" },
    });
  }
  const start = range?.start ?? 0;
  const end = range?.end ?? size - 1;
  const length = end - start + 1;
  const row = await one<{ bytes: unknown }>(
    `select substring(bytes from $2::int for $3::int) as bytes from media where id = $1`,
    [id, start + 1, length],
  );
  const bytes = toBytes(row?.bytes);
  if (bytes.byteLength === 0) return new Response("Not found", { status: 404 });
  const headers = cacheHeaders(mime, bytes.byteLength, etag, ready);
  if (range) headers.set("content-range", `bytes ${start}-${start + bytes.byteLength - 1}/${size}`);
  return new Response(new Uint8Array(bytes), { status: range ? 206 : 200, headers });
}

export async function HEAD(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const loaded = await loadMeta(ctx);
  if (!loaded) return new Response(null, { status: 404 });
  const etag = `"${loaded.id}-${loaded.size}"`;
  const range = parseRange(req.headers.get("range"), loaded.size);
  if (req.headers.has("range") && !range) {
    return new Response(null, { status: 416, headers: { "content-range": `bytes */${loaded.size}`, "accept-ranges": "bytes" } });
  }
  const headers = cacheHeaders(loaded.mime, range ? range.end - range.start + 1 : loaded.size, etag, loaded.ready);
  if (range) headers.set("content-range", `bytes ${range.start}-${range.end}/${loaded.size}`);
  return new Response(null, { status: range ? 206 : 200, headers });
}

async function loadMeta(ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!/^med_[a-f0-9]{32}$/.test(id)) return null;
  await prepareDb();
  const before = await one<{ mime: string }>(`select mime from media where id = $1`, [id]);
  if (before?.mime.startsWith("video/")) await ensurePlayable(id);
  const meta = await one<{ mime: string; size: number; playback_ready: boolean }>(
    `select mime, octet_length(bytes)::int as size, playback_ready from media where id = $1`,
    [id],
  );
  if (!meta || meta.size <= 0) return null;
  const video = meta.mime.startsWith("video/");
  return { id, mime: meta.mime, size: Number(meta.size), ready: !video || (meta.playback_ready && meta.mime === "video/mp4") };
}

function cacheHeaders(mime: string, length: number, etag: string, ready = true) {
  return new Headers({
    "content-type": mime,
    "content-length": String(length),
    "accept-ranges": "bytes",
    "cache-control": ready ? "public, max-age=300, must-revalidate" : "no-store",
    etag,
    "x-content-type-options": "nosniff",
  });
}

function parseRange(header: string | null, size: number): { start: number; end: number } | null {
  if (!header) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim().split(",")[0] ?? "");
  if (!match) return null;
  const startRaw = match[1] ?? "";
  const endRaw = match[2] ?? "";
  if (startRaw === "" && endRaw === "") return null;
  if (startRaw === "") {
    const suffix = Number(endRaw);
    if (!Number.isFinite(suffix) || suffix <= 0) return null;
    const length = Math.min(size, suffix);
    return { start: size - length, end: size - 1 };
  }
  const start = Number(startRaw);
  const end = endRaw === "" ? size - 1 : Number(endRaw);
  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start >= size || end < start) return null;
  return { start, end: Math.min(end, size - 1) };
}

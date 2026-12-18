import { one } from "@/lib/db";
import { prepareDb } from "@/lib/auth";
import { toBytes } from "@/lib/bytes";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!/^med_[a-f0-9]{32}$/.test(id)) return new Response("Not found", { status: 404 });
  await prepareDb();
  const meta = await one<{ mime: string; size: number }>(
    `select mime, octet_length(bytes)::int as size from media where id = $1`,
    [id],
  );
  if (!meta || meta.size <= 0) return new Response("Not found", { status: 404 });
  const size = Number(meta.size);
  const range = parseRange(req.headers.get("range"), size);
  if (req.headers.has("range") && !range) {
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
  const headers = new Headers({
    "content-type": meta.mime,
    "content-length": String(bytes.byteLength),
    "accept-ranges": "bytes",
    "cache-control": "public, max-age=3600",
    "x-content-type-options": "nosniff",
  });
  if (range) headers.set("content-range", `bytes ${start}-${start + bytes.byteLength - 1}/${size}`);
  return new Response(new Uint8Array(bytes), { status: range ? 206 : 200, headers });
}

export async function HEAD(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const res = await GET(req, ctx);
  return new Response(null, { status: res.status, headers: res.headers });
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

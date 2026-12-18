import { one } from "@/lib/db";
import { prepareDb } from "@/lib/auth";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!/^med_[a-f0-9]{32}$/.test(id)) return new Response("Not found", { status: 404 });
  await prepareDb();
  const row = await one<{ mime: string; bytes: unknown }>(`select mime, bytes from media where id = $1`, [id]);
  if (!row) return new Response("Not found", { status: 404 });
  const bytes = toBytes(row.bytes);
  if (bytes.byteLength === 0) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(bytes), {
    headers: {
      "content-type": row.mime,
      "cache-control": "public, max-age=31536000, immutable",
      "x-content-type-options": "nosniff",
    },
  });
}

function toBytes(value: unknown): Uint8Array {
  if (value instanceof Uint8Array) return value;
  if (typeof value === "string") {
    const hex = value.startsWith("\\x") ? value.slice(2) : value;
    return Uint8Array.from(Buffer.from(hex, "hex"));
  }
  if (Array.isArray(value)) return Uint8Array.from(value as number[]);
  if (value && typeof value === "object" && Array.isArray((value as { data?: unknown }).data)) {
    return Uint8Array.from((value as { data: number[] }).data);
  }
  return new Uint8Array();
}

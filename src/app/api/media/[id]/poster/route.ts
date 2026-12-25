import { prepareDb } from "@/lib/auth";
import { ensurePoster } from "@/lib/poster";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!/^med_[a-f0-9]{32}$/.test(id)) return new Response("Not found", { status: 404 });
  await prepareDb();
  const poster = await ensurePoster(id);
  if (!poster) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(poster), {
    headers: {
      "content-type": "image/jpeg",
      "content-length": String(poster.byteLength),
      "cache-control": "public, max-age=300, must-revalidate",
      etag: `"${id}-poster-${poster.byteLength}"`,
      "x-content-type-options": "nosniff",
    },
  });
}

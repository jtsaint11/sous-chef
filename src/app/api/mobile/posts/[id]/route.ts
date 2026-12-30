import { getPost } from "@/lib/data";
import { HttpError } from "@/lib/http";
import { mobileRoute, optionalMobileUser } from "@/lib/mobile";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return mobileRoute(async () => {
    const { id } = await ctx.params;
    if (!/^[a-z0-9_]{1,80}$/.test(id)) throw new HttpError(404, "That plate is gone.");
    const user = await optionalMobileUser();
    const post = await getPost(id, user);
    if (!post) throw new HttpError(404, "That plate is gone.");
    return { post };
  });
}

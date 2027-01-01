import { deletePost } from "@/lib/content-delete";
import { getPost } from "@/lib/data";
import { HttpError } from "@/lib/http";
import { mobileRoute, optionalMobileUser, requireMobileUser } from "@/lib/mobile";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return mobileRoute(async () => {
    const { id } = await ctx.params;
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) throw new HttpError(404, "That plate is gone.");
    const user = await optionalMobileUser();
    const post = await getPost(id, user);
    if (!post) throw new HttpError(404, "That plate is gone.");
    return { post };
  });
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return mobileRoute(async () => {
    const user = await requireMobileUser();
    const { id } = await ctx.params;
    return deletePost(user, id);
  });
}

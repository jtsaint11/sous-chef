import { deleteBite } from "@/lib/bites";
import { mobileRoute, requireMobileUser } from "@/lib/mobile";

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return mobileRoute(async () => {
    const user = await requireMobileUser();
    const { id } = await ctx.params;
    return deleteBite(user, id);
  });
}

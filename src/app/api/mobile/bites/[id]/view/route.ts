import { viewBite } from "@/lib/bites";
import { mobileRoute, requireMobileUser } from "@/lib/mobile";

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return mobileRoute(async () => {
    const user = await requireMobileUser();
    const { id } = await ctx.params;
    return viewBite(user, id);
  });
}

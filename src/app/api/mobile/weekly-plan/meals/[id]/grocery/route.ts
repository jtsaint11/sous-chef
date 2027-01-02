import { weeklyPlanMealGrocery } from "@/lib/weekly-plan-http";
import { mobileRoute } from "@/lib/mobile";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return mobileRoute(async () => {
    const { id } = await ctx.params;
    return weeklyPlanMealGrocery(req, id, false);
  });
}

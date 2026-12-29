import { weeklyPlanDeleteDinner, weeklyPlanPatchDinner } from "@/lib/weekly-plan-http";
import { mobileRoute } from "@/lib/mobile";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return mobileRoute(async () => {
    const { id } = await ctx.params;
    return weeklyPlanPatchDinner(req, id, false);
  });
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return mobileRoute(async () => {
    const { id } = await ctx.params;
    return weeklyPlanDeleteDinner(req, id, false);
  });
}

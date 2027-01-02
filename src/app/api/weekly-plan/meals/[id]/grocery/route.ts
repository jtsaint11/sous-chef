import { NextResponse } from "next/server";
import { weeklyPlanMealGrocery } from "@/lib/weekly-plan-http";
import { jsonError } from "@/lib/http";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    return NextResponse.json(await weeklyPlanMealGrocery(req, id, true));
  } catch (error) {
    return jsonError(error);
  }
}

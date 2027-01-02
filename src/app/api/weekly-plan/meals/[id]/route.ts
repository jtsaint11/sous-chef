import { NextResponse } from "next/server";
import { weeklyPlanDeleteMeal, weeklyPlanPatchMeal } from "@/lib/weekly-plan-http";
import { jsonError } from "@/lib/http";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    return NextResponse.json(await weeklyPlanPatchMeal(req, id, true));
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    return NextResponse.json(await weeklyPlanDeleteMeal(req, id, true));
  } catch (error) {
    return jsonError(error);
  }
}

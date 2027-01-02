import { NextResponse } from "next/server";
import { weeklyPlanAddMeal } from "@/lib/weekly-plan-http";
import { jsonError } from "@/lib/http";

export async function POST(req: Request) {
  try {
    return NextResponse.json(await weeklyPlanAddMeal(req, true));
  } catch (error) {
    return jsonError(error);
  }
}

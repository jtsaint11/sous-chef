import { NextResponse } from "next/server";
import { weeklyPlanAddDinner } from "@/lib/weekly-plan-http";
import { jsonError } from "@/lib/http";

export async function POST(req: Request) {
  try {
    return NextResponse.json(await weeklyPlanAddDinner(req, true));
  } catch (error) {
    return jsonError(error);
  }
}

import { NextResponse } from "next/server";
import { weeklyPlanCooked } from "@/lib/weekly-plan-http";
import { jsonError } from "@/lib/http";

export async function POST(req: Request) {
  try {
    return NextResponse.json(await weeklyPlanCooked(req, true));
  } catch (error) {
    return jsonError(error);
  }
}

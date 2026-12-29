import { NextResponse } from "next/server";
import { weeklyPlanGet, weeklyPlanPut } from "@/lib/weekly-plan-http";
import { jsonError } from "@/lib/http";

export async function GET(req: Request) {
  try {
    return NextResponse.json(await weeklyPlanGet(req, true));
  } catch (error) {
    return jsonError(error);
  }
}

export async function PUT(req: Request) {
  try {
    return NextResponse.json(await weeklyPlanPut(req, true));
  } catch (error) {
    return jsonError(error);
  }
}

import { weeklyPlanGet, weeklyPlanPut } from "@/lib/weekly-plan-http";
import { mobileRoute } from "@/lib/mobile";

export async function GET(req: Request) {
  return mobileRoute(() => weeklyPlanGet(req, false));
}

export async function PUT(req: Request) {
  return mobileRoute(() => weeklyPlanPut(req, false));
}

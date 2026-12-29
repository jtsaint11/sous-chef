import { weeklyPlanAddDinner } from "@/lib/weekly-plan-http";
import { mobileRoute } from "@/lib/mobile";

export async function POST(req: Request) {
  return mobileRoute(() => weeklyPlanAddDinner(req, false));
}

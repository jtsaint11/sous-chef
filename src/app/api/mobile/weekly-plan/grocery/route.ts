import { weeklyPlanGrocery } from "@/lib/weekly-plan-http";
import { mobileRoute } from "@/lib/mobile";

export async function POST(req: Request) {
  return mobileRoute(() => weeklyPlanGrocery(req, false));
}

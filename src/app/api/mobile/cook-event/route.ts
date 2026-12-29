import { performAction } from "@/lib/actions";
import { mobileBody, mobileRoute, requireMobileUser } from "@/lib/mobile";

export async function POST(req: Request) {
  return mobileRoute(async () => {
    const user = await requireMobileUser();
    const body = await mobileBody(req, 4_000);
    const phase = body.phase === "progress" || body.phase === "complete" ? body.phase : "start";
    const type = phase === "complete" ? "finishCook" : phase === "progress" ? "progressCook" : "startCook";
    return performAction(user, { ...body, type });
  });
}

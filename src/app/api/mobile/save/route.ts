import { performAction } from "@/lib/actions";
import { mobileBody, mobileRoute, requireMobileUser } from "@/lib/mobile";

export async function POST(req: Request) {
  return mobileRoute(async () => {
    const user = await requireMobileUser();
    const body = await mobileBody(req, 8_000);
    return performAction(user, { ...body, type: body.on === false ? "unbookmark" : "bookmark" });
  });
}

import { performAction } from "@/lib/actions";
import { listThreads } from "@/lib/social";
import { mobileBody, mobileRoute, requireMobileUser } from "@/lib/mobile";

export async function GET() {
  return mobileRoute(async () => {
    const user = await requireMobileUser();
    return { threads: await listThreads(user.id) };
  });
}

export async function POST(req: Request) {
  return mobileRoute(async () => {
    const user = await requireMobileUser();
    const body = await mobileBody(req, 20_000);
    return performAction(user, { ...body, type: "send" });
  });
}

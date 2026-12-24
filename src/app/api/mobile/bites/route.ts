import { createBite, getBiteTray } from "@/lib/bites";
import { mobileBody, mobileRoute, optionalMobileUser, requireMobileUser } from "@/lib/mobile";

export async function GET() {
  return mobileRoute(async () => {
    const user = await optionalMobileUser();
    return getBiteTray(user);
  });
}

export async function POST(req: Request) {
  return mobileRoute(async () => {
    const user = await requireMobileUser();
    const body = await mobileBody(req, 8_000);
    return createBite(user, body);
  });
}

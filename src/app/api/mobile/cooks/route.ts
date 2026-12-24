import { listCooks } from "@/lib/social";
import { mobileRoute, requireMobileUser } from "@/lib/mobile";

export async function GET() {
  return mobileRoute(async () => {
    const user = await requireMobileUser();
    return { cooks: await listCooks(user.id) };
  });
}

import { getBiteTray } from "@/lib/bites";
import { mobileRoute, optionalMobileUser } from "@/lib/mobile";

export async function GET() {
  return mobileRoute(async () => {
    const user = await optionalMobileUser();
    const tray = await getBiteTray(user);
    return { stories: tray.groups, bites: tray.groups };
  });
}

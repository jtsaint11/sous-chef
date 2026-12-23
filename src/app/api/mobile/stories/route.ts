import { getStories } from "@/lib/data";
import { mobileRoute, optionalMobileUser } from "@/lib/mobile";

export async function GET() {
  return mobileRoute(async () => {
    const user = await optionalMobileUser();
    return { stories: await getStories(user?.id ?? "") };
  });
}

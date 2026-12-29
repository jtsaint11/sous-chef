import { getFeed } from "@/lib/data";
import { mobileRoute, optionalMobileUser } from "@/lib/mobile";

export async function GET(req: Request) {
  return mobileRoute(async () => {
    const user = await optionalMobileUser();
    const requested = new URL(req.url).searchParams.get("tab");
    const tab = requested === "following" ? "following" : "curated";
    const items = await getFeed(tab, user?.id ?? "");
    return { items };
  });
}

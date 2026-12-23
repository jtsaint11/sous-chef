import { getFeed } from "@/lib/data";
import { mobileRoute, optionalMobileUser } from "@/lib/mobile";

export async function GET(req: Request) {
  return mobileRoute(async () => {
    const user = await optionalMobileUser();
    const tab = new URL(req.url).searchParams.get("tab") === "following" ? "following" : "foryou";
    const items = await getFeed(tab, user?.id ?? "");
    return { items };
  });
}

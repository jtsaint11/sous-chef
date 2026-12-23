import { getFeed } from "@/lib/data";
import { mobileRoute, optionalMobileUser } from "@/lib/mobile";

export async function GET(req: Request) {
  return mobileRoute(async () => {
    const user = await optionalMobileUser();
    const q = (new URL(req.url).searchParams.get("q") ?? "").trim().toLowerCase().slice(0, 80);
    const items = await getFeed("explore", user?.id ?? "", 48);
    const filtered = q
      ? items.filter((item) => `${item.title} ${item.body} ${item.displayName} ${item.username} ${item.tags.join(" ")}`.toLowerCase().includes(q))
      : items;
    return { items: filtered };
  });
}

import { CATALOG_TABS, catalogByTab, searchCatalog } from "@/lib/catalog";
import { mobileRoute } from "@/lib/mobile";

export async function GET(req: Request) {
  return mobileRoute(async () => {
    const url = new URL(req.url);
    const q = (url.searchParams.get("q") ?? "").trim();
    const tab = url.searchParams.get("tab") ?? "popular";
    const items = q ? searchCatalog(q, 12) : catalogByTab(CATALOG_TABS.some((item) => item.id === tab) ? (tab as (typeof CATALOG_TABS)[number]["id"]) : "popular");
    return { tabs: CATALOG_TABS, items };
  });
}

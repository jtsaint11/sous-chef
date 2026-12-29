import { mobileRoute, optionalMobileUser } from "@/lib/mobile";
import { searchKitchen } from "@/lib/search";

export async function GET(req: Request) {
  return mobileRoute(async () => {
    const url = new URL(req.url);
    const q = url.searchParams.get("q") ?? "";
    const scope = url.searchParams.get("scope");
    const vibe = url.searchParams.get("vibe") ?? "curated";
    const user = await optionalMobileUser();
    return searchKitchen(q, user?.id ?? "", scope === "recipes" || scope === "people" ? scope : "all", vibe);
  });
}

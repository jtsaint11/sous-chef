import { getFollowList } from "@/lib/data";
import { HttpError } from "@/lib/http";
import { mobileRoute, optionalMobileUser } from "@/lib/mobile";

export async function GET(req: Request, ctx: { params: Promise<{ username: string }> }) {
  return mobileRoute(async () => {
    const { username } = await ctx.params;
    if (!/^[a-z0-9_]{3,20}$/.test(username)) throw new HttpError(404, "That cook isn't here.");
    const url = new URL(req.url);
    const requested = url.searchParams.get("list") ?? url.searchParams.get("tab");
    const list = requested === "following" ? "following" : "followers";
    const offset = Math.max(0, Number(url.searchParams.get("offset") ?? 0) || 0);
    const user = await optionalMobileUser();
    const result = await getFollowList(username, user, list, offset);
    if (!result) throw new HttpError(404, "That cook isn't here.");
    return result;
  });
}

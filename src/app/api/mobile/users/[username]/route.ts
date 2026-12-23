import { getProfile } from "@/lib/data";
import { HttpError } from "@/lib/http";
import { mobileRoute, optionalMobileUser } from "@/lib/mobile";

export async function GET(_req: Request, ctx: { params: Promise<{ username: string }> }) {
  return mobileRoute(async () => {
    const { username } = await ctx.params;
    if (!/^[a-z0-9_]{3,20}$/.test(username)) throw new HttpError(404, "That cook isn't here.");
    const user = await optionalMobileUser();
    const profile = await getProfile(username, user);
    if (!profile) throw new HttpError(404, "That cook isn't here.");
    return { profile };
  });
}

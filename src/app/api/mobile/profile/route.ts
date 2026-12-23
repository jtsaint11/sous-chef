import { performAction } from "@/lib/actions";
import { mobileBody, mobileRoute, publicUser, requireMobileUser } from "@/lib/mobile";

export async function PATCH(req: Request) {
  return mobileRoute(async () => {
    const user = await requireMobileUser();
    const body = await mobileBody(req, 8_000);
    await performAction(user, { ...body, type: "updateProfile" });
    const displayName = typeof body.displayName === "string" ? body.displayName.trim().replace(/\s+/g, " ") : user.displayName;
    const bio = typeof body.bio === "string" ? body.bio.trim() : user.bio;
    return { user: { ...publicUser(user), displayName, bio } };
  });
}

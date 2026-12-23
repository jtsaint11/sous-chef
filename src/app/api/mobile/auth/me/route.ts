import { HttpError } from "@/lib/http";
import { mobileRoute, publicUser, requireMobileUser } from "@/lib/mobile";

export async function GET() {
  return mobileRoute(async () => {
    const user = await requireMobileUser();
    if (!user) throw new HttpError(401, "Sign in first.");
    return { user: publicUser(user) };
  });
}

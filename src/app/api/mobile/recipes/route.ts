import { performAction } from "@/lib/actions";
import { mobileBody, mobileRoute, requireMobileUser } from "@/lib/mobile";

export async function POST(req: Request) {
  return mobileRoute(async () => {
    const user = await requireMobileUser();
    const body = await mobileBody(req);
    return performAction(user, { ...body, type: "createRecipe" });
  });
}

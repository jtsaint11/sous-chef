import { currentSessionToken, destroySession } from "@/lib/auth";
import { mobileRoute } from "@/lib/mobile";

export async function POST() {
  return mobileRoute(async () => {
    await destroySession(await currentSessionToken());
    return { ok: true };
  });
}

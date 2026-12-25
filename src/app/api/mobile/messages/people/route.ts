import { mobileRoute, requireMobileUser } from "@/lib/mobile";
import { listCooks, listMessagePeople } from "@/lib/social";

export async function GET() {
  return mobileRoute(async () => {
    const user = await requireMobileUser();
    const [people, cooks] = await Promise.all([listMessagePeople(user.id), listCooks(user.id)]);
    return { ...people, cooks };
  });
}

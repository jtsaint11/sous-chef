import { deleteAccount } from "@/lib/auth";
import { mobileRoute, requireMobileUser } from "@/lib/mobile";

export async function DELETE() {
  return mobileRoute(async () => {
    const user = await requireMobileUser();
    return deleteAccount(user);
  });
}

import { performAction } from "@/lib/actions";
import { getNotifications, unreadCount } from "@/lib/data";
import { mobileBody, mobileRoute, requireMobileUser } from "@/lib/mobile";

export async function GET() {
  return mobileRoute(async () => {
    const user = await requireMobileUser();
    const [items, unread] = await Promise.all([getNotifications(user.id), unreadCount(user.id)]);
    return { items, unreadCount: unread };
  });
}

export async function POST(req: Request) {
  return mobileRoute(async () => {
    const user = await requireMobileUser();
    const body = await mobileBody(req, 4_000);
    if (body.type === "markRead" || body.markRead === true) {
      return performAction(user, { type: "markRead" });
    }
    return performAction(user, { ...body, type: "markRead" });
  });
}

import { HttpError } from "@/lib/http";
import { mobileRoute, requireMobileUser } from "@/lib/mobile";
import { findConversation, getMessagePerson } from "@/lib/social";

export async function GET(_req: Request, ctx: { params: Promise<{ username: string }> }) {
  return mobileRoute(async () => {
    const user = await requireMobileUser();
    const { username } = await ctx.params;
    if (!/^[a-z0-9_]{3,20}$/.test(username)) throw new HttpError(404, "That cook isn't here.");
    const person = await getMessagePerson(username);
    if (!person || person.username === user.username) throw new HttpError(404, "That cook isn't here.");
    return { conversationId: await findConversation(user.id, username), person };
  });
}

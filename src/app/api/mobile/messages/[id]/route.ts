import { performAction } from "@/lib/actions";
import { getThread } from "@/lib/social";
import { HttpError } from "@/lib/http";
import { mobileRoute, requireMobileUser } from "@/lib/mobile";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return mobileRoute(async () => {
    const user = await requireMobileUser();
    const { id } = await ctx.params;
    const thread = await getThread(user.id, id);
    if (!thread) throw new HttpError(404, "That conversation is gone.");
    await performAction(user, { type: "markThread", conversationId: id });
    return { thread };
  });
}

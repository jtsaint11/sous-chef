import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { HttpError, jsonError } from "@/lib/http";
import { findConversation, getMessagePerson } from "@/lib/social";

export async function GET(_req: Request, ctx: { params: Promise<{ username: string }> }) {
  try {
    const user = await getCurrentUser();
    if (!user) throw new HttpError(401, "Sign in first.");
    const { username } = await ctx.params;
    if (!/^[a-z0-9_]{3,20}$/.test(username)) throw new HttpError(404, "That cook isn't here.");
    const person = await getMessagePerson(username);
    if (!person || person.username === user.username) throw new HttpError(404, "That cook isn't here.");
    return NextResponse.json({ conversationId: await findConversation(user.id, username), person });
  } catch (error) {
    return jsonError(error);
  }
}

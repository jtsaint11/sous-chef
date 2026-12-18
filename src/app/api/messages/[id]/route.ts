import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { one } from "@/lib/db";
import { assertSameOrigin, HttpError, jsonError } from "@/lib/http";
import { loadMessages } from "@/lib/social";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(req);
    const user = await getCurrentUser();
    if (!user) throw new HttpError(401, "Sign in first.");
    const { id } = await ctx.params;
    const member = await one(`select 1 as ok from conversation_members where conversation_id = $1 and user_id = $2`, [id, user.id]);
    if (!member) throw new HttpError(404, "That conversation is gone.");
    const after = new URL(req.url).searchParams.get("after") ?? "";
    return NextResponse.json({ messages: await loadMessages(user.id, id, after) });
  } catch (error) {
    return jsonError(error);
  }
}

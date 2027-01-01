import { NextResponse } from "next/server";
import { deletePost } from "@/lib/content-delete";
import { getCurrentUser } from "@/lib/auth";
import { assertSameOrigin, HttpError, jsonError } from "@/lib/http";

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(req);
    const user = await getCurrentUser();
    if (!user) throw new HttpError(401, "Sign in first.");
    const { id } = await ctx.params;
    return NextResponse.json(await deletePost(user, id));
  } catch (error) {
    return jsonError(error);
  }
}

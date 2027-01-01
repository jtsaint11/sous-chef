import { NextResponse } from "next/server";
import { deleteRecipe } from "@/lib/content-delete";
import { getCurrentUser } from "@/lib/auth";
import { assertSameOrigin, HttpError, jsonError } from "@/lib/http";

export async function DELETE(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    assertSameOrigin(req);
    const user = await getCurrentUser();
    if (!user) throw new HttpError(401, "Sign in first.");
    const { slug } = await ctx.params;
    return NextResponse.json(await deleteRecipe(user, slug));
  } catch (error) {
    return jsonError(error);
  }
}

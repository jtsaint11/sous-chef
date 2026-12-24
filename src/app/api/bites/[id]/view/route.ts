import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { viewBite } from "@/lib/bites";
import { assertSameOrigin, HttpError, jsonError } from "@/lib/http";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(req);
    const user = await getCurrentUser();
    if (!user) throw new HttpError(401, "Sign in first.");
    const { id } = await ctx.params;
    return NextResponse.json(await viewBite(user, id));
  } catch (error) {
    return jsonError(error);
  }
}

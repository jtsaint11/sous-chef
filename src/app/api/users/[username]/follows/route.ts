import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getFollowList } from "@/lib/data";
import { HttpError, jsonError } from "@/lib/http";

export async function GET(req: Request, ctx: { params: Promise<{ username: string }> }) {
  try {
    const { username } = await ctx.params;
    if (!/^[a-z0-9_]{3,20}$/.test(username)) throw new HttpError(404, "That cook isn't here.");
    const url = new URL(req.url);
    const requested = url.searchParams.get("list") ?? url.searchParams.get("tab");
    const list = requested === "following" ? "following" : "followers";
    const offset = Math.max(0, Number(url.searchParams.get("offset") ?? 0) || 0);
    const user = await getCurrentUser();
    const result = await getFollowList(username, user, list, offset);
    if (!result) throw new HttpError(404, "That cook isn't here.");
    return NextResponse.json(result);
  } catch (error) {
    return jsonError(error);
  }
}

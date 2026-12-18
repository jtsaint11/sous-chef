import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { assertSameOrigin, HttpError, jsonError } from "@/lib/http";
import { listCollectionsFor } from "@/lib/social";

export async function GET(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await getCurrentUser();
    if (!user) throw new HttpError(401, "Sign in first.");
    const url = new URL(req.url);
    const targetType = url.searchParams.get("targetType") === "recipe" ? "recipe" : "post";
    const targetId = url.searchParams.get("targetId") ?? "";
    return NextResponse.json({ collections: await listCollectionsFor(user.id, targetType, targetId.slice(0, 80)) });
  } catch (error) {
    return jsonError(error);
  }
}

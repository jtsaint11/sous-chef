import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { assertSameOrigin, HttpError, jsonError } from "@/lib/http";
import { listCooks } from "@/lib/social";

export async function GET(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await getCurrentUser();
    if (!user) throw new HttpError(401, "Sign in first.");
    return NextResponse.json({ cooks: await listCooks(user.id) });
  } catch (error) {
    return jsonError(error);
  }
}

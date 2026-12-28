import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { suggestedFriends } from "@/lib/friends";
import { HttpError, jsonError } from "@/lib/http";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) throw new HttpError(401, "Sign in first.");
    return NextResponse.json({ people: await suggestedFriends(user.id) });
  } catch (error) {
    return jsonError(error);
  }
}

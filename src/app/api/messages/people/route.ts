import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { HttpError, jsonError } from "@/lib/http";
import { listCooks, listMessagePeople } from "@/lib/social";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) throw new HttpError(401, "Sign in first.");
    const [people, cooks] = await Promise.all([listMessagePeople(user.id), listCooks(user.id)]);
    return NextResponse.json({ ...people, cooks });
  } catch (error) {
    return jsonError(error);
  }
}

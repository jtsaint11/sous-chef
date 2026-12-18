import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { readJson } from "@/lib/body";
import { assertSameOrigin, HttpError, jsonError } from "@/lib/http";
import { organizeSpeech } from "@/lib/dictate";
import { parseVoice } from "@/lib/voice";

const recentCalls = new Map<string, number[]>();

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await getCurrentUser();
    if (!user) throw new HttpError(401, "Sign in first.");
    const body = (await readJson(req, 20_000, "That dictation is too long.")) as { transcript?: unknown } | null;
    const transcript = typeof body?.transcript === "string" ? body.transcript.trim() : "";
    if (transcript.length < 8) throw new HttpError(400, "Say a little more of the recipe first.");
    const spoken = transcript.slice(0, 8000);
    if (!withinBudget(user.id)) return NextResponse.json({ recipe: organizeSpeech(spoken), source: "local" });
    return NextResponse.json(await parseVoice(spoken));
  } catch (error) {
    return jsonError(error);
  }
}

function withinBudget(userId: string) {
  const now = Date.now();
  const stamps = (recentCalls.get(userId) ?? []).filter((at) => now - at < 60_000);
  if (stamps.length >= 8) {
    recentCalls.set(userId, stamps);
    return false;
  }
  stamps.push(now);
  recentCalls.set(userId, stamps);
  return true;
}

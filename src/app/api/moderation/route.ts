import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { readJson } from "@/lib/body";
import { assertSameOrigin, HttpError, jsonError } from "@/lib/http";
import { isModerator, loadModerationDesk, resolveModeration } from "@/lib/moderation";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) throw new HttpError(401, "Sign in first.");
    if (!isModerator(user)) throw new HttpError(403, "Review is closed.");
    return NextResponse.json(await loadModerationDesk());
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await getCurrentUser();
    if (!user) throw new HttpError(401, "Sign in first.");
    if (!isModerator(user)) throw new HttpError(403, "Review is closed.");
    const body = (await readJson(req, 4_000, "That request is too large.")) as Record<string, unknown> | null;
    const kind = body?.kind === "claim" || body?.kind === "queue" ? body.kind : body?.kind === "report" ? "report" : "";
    const id = typeof body?.id === "string" ? body.id : "";
    const status = typeof body?.status === "string" ? body.status : "";
    if (!kind || !id) throw new HttpError(400, "Choose an item to review.");
    return NextResponse.json(await resolveModeration(kind, id, status, body?.hideRecipe === true));
  } catch (error) {
    return jsonError(error);
  }
}

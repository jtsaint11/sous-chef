import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { searchKitchen } from "@/lib/search";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const q = url.searchParams.get("q") ?? "";
    const scope = url.searchParams.get("scope");
    const vibe = url.searchParams.get("vibe") ?? "curated";
    const user = await getCurrentUser();
    const result = await searchKitchen(q, user?.id ?? "", scope === "recipes" || scope === "people" ? scope : "all", vibe);
    return NextResponse.json(result);
  } catch (error) {
    return jsonError(error);
  }
}

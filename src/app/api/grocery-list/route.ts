import { NextResponse } from "next/server";
import { groceryGet } from "@/lib/grocery-http";
import { jsonError } from "@/lib/http";

export async function GET(req: Request) {
  try {
    return NextResponse.json(await groceryGet(req, true));
  } catch (error) {
    return jsonError(error);
  }
}

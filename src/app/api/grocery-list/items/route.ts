import { NextResponse } from "next/server";
import { groceryAddItem } from "@/lib/grocery-http";
import { jsonError } from "@/lib/http";

export async function POST(req: Request) {
  try {
    return NextResponse.json(await groceryAddItem(req, true));
  } catch (error) {
    return jsonError(error);
  }
}

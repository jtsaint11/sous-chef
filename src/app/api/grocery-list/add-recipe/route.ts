import { NextResponse } from "next/server";
import { groceryAddRecipe } from "@/lib/grocery-http";
import { jsonError } from "@/lib/http";

export async function POST(req: Request) {
  try {
    return NextResponse.json(await groceryAddRecipe(req, true));
  } catch (error) {
    return jsonError(error);
  }
}

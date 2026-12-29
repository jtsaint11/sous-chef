import { NextResponse } from "next/server";
import { groceryClearAll } from "@/lib/grocery-http";
import { jsonError } from "@/lib/http";

export async function DELETE(req: Request) {
  try {
    return NextResponse.json(await groceryClearAll(req, true));
  } catch (error) {
    return jsonError(error);
  }
}

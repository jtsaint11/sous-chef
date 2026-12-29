import { NextResponse } from "next/server";
import { groceryDeleteItem, groceryPatchItem } from "@/lib/grocery-http";
import { jsonError } from "@/lib/http";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    return NextResponse.json(await groceryPatchItem(req, id, true));
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    return NextResponse.json(await groceryDeleteItem(req, id, true));
  } catch (error) {
    return jsonError(error);
  }
}

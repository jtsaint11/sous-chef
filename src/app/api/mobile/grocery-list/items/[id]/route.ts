import { groceryDeleteItem, groceryPatchItem } from "@/lib/grocery-http";
import { mobileRoute } from "@/lib/mobile";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return mobileRoute(async () => {
    const { id } = await ctx.params;
    return groceryPatchItem(req, id, false);
  });
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return mobileRoute(async () => {
    const { id } = await ctx.params;
    return groceryDeleteItem(req, id, false);
  });
}

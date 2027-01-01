import { performAction } from "@/lib/actions";
import { deleteRecipe } from "@/lib/content-delete";
import { getRecipe } from "@/lib/data";
import { HttpError } from "@/lib/http";
import { mobileBody, mobileRoute, optionalMobileUser, requireMobileUser } from "@/lib/mobile";

export async function GET(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  return mobileRoute(async () => {
    const { slug } = await ctx.params;
    if (!/^[a-z0-9-]{1,80}$/.test(slug)) throw new HttpError(404, "That recipe is gone.");
    const user = await optionalMobileUser();
    const recipe = await getRecipe(slug, user);
    if (!recipe || recipe.hidden) throw new HttpError(404, "That recipe is gone.");
    return { recipe };
  });
}

export async function PATCH(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  return mobileRoute(async () => {
    const user = await requireMobileUser();
    const { slug } = await ctx.params;
    const body = await mobileBody(req);
    if ((body.visibility === "public" || body.visibility === "private") && !body.title) {
      return performAction(user, { ...body, type: "setRecipeVisibility", slug });
    }
    return performAction(user, { ...body, type: "updateRecipe", slug });
  });
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  return mobileRoute(async () => {
    const user = await requireMobileUser();
    const { slug } = await ctx.params;
    return deleteRecipe(user, slug);
  });
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { BackLink } from "@/components/back-link";
import { Photo } from "@/components/ui";
import { TypeCover } from "@/components/type-cover";
import { getCurrentUser } from "@/lib/auth";
import { listOwnRecipes } from "@/lib/social";

export const metadata = { title: "My Recipes" };

export default function Page() {
  return (
    <Suspense fallback={<div className="skeleton h-96" />}>
      <Mine />
    </Suspense>
  );
}

async function Mine() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in?next=/cookbook/mine");
  const recipes = await listOwnRecipes(user.id);
  return (
    <div className="mx-auto max-w-[640px] pb-2">
      <BackLink href="/cookbook" label="Cookbook" />
      <div className="mt-2 flex items-end justify-between gap-3">
        <h1 className="font-display text-4xl tracking-[-0.03em]">My Recipes</h1>
        <p className="nums text-sm text-muted">{recipes.length}</p>
      </div>
      {recipes.length === 0 ? (
        <div className="mt-8">
          <p className="font-display text-2xl">No recipes yet</p>
          <p className="mt-2 text-sm text-muted">The recipes you publish land here, newest first.</p>
          <Link href="/recipes/new" className="btn btn-primary mt-4 inline-flex">Create your first recipe</Link>
        </div>
      ) : (
        <ul className="mt-5 grid grid-cols-3 gap-px bg-line">
          {recipes.map((recipe) => (
            <li key={recipe.id} className="bg-paper">
              <Link href={`/recipes/${recipe.slug}`} className="block aspect-square overflow-hidden">
                {recipe.image ? <Photo src={recipe.image} alt={recipe.imageAlt} video={recipe.video} className="h-full w-full" /> : <TypeCover title={recipe.title} className="h-full px-3 py-3" />}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

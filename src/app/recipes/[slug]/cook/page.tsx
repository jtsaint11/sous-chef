import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CookAlong } from "@/components/cook-along";
import { getCurrentUser } from "@/lib/auth";
import { getRecipe } from "@/lib/data";

export const metadata = { title: "Cook along" };

export default function Page({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<div className="fixed inset-0 z-[80] bg-[#1b1613]" />}>
      <Cook params={params} />
    </Suspense>
  );
}

async function Cook({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await getCurrentUser();
  const recipe = await getRecipe(slug, user);
  if (!recipe || recipe.hidden || recipe.blockedByMe) notFound();
  return (
    <CookAlong
      title={recipe.title}
      slug={recipe.slug}
      recipeId={recipe.id}
      ingredients={recipe.ingredients}
      steps={recipe.steps}
      signedIn={Boolean(user)}
      author={recipe.author.displayName}
    />
  );
}

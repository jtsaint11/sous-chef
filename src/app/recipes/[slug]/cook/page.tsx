import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CookAlong } from "@/components/cook-along";
import { getCurrentUser } from "@/lib/auth";
import { getRecipe } from "@/lib/data";
import { parseScaleParam } from "@/lib/quantity";

export const metadata = { title: "Cook along" };

export default function Page({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ scale?: string }>;
}) {
  return (
    <Suspense fallback={<div className="fixed inset-0 z-[80] bg-[#1b1613]" />}>
      <Cook params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Cook({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ scale?: string }>;
}) {
  const { slug } = await params;
  const { scale } = await searchParams;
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
      servings={recipe.servings}
      initialScale={parseScaleParam(scale)}
    />
  );
}

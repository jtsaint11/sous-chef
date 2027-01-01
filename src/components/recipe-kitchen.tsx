"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AddGroceryButton } from "@/components/add-grocery";
import { IngredientList } from "@/components/ingredients";
import { ListIcon } from "@/components/icons";
import { RecipeSection } from "@/components/recipe-section";
import { ServingsScale } from "@/components/servings-scale";
import { RemixButton } from "@/components/remix";
import { scaleIngredient } from "@/lib/quantity";
import type { Ingredient } from "@/lib/types";

export function RecipeKitchen({
  slug,
  recipeId,
  servings,
  ingredients,
  signedIn,
}: {
  slug: string;
  recipeId: string;
  servings: number;
  ingredients: Ingredient[];
  signedIn: boolean;
}) {
  const [scale, setScale] = useState(1);
  const scaled = useMemo(() => ingredients.map((item) => scaleIngredient(item, scale)), [ingredients, scale]);
  const cookHref = scale === 1 ? `/recipes/${slug}/cook` : `/recipes/${slug}/cook?scale=${scale}`;

  return (
    <>
      <div className="mt-5">
        <ServingsScale servings={servings} scale={scale} onChange={setScale} />
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <Link href={cookHref} className="btn btn-primary">
          Start Cook-Along
        </Link>
        <RemixButton slug={slug} signedIn={signedIn} />
        <AddGroceryButton slug={slug} recipeId={recipeId} scale={scale} signedIn={signedIn} compact />
      </div>
      <div className="mt-10">
        <RecipeSection title="Ingredients" count={`${scaled.length} ${scaled.length === 1 ? "item" : "items"}`} icon={<ListIcon size={20} />}>
          <IngredientList items={scaled} />
        </RecipeSection>
      </div>
    </>
  );
}

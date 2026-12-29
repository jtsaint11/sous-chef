"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CookedItPrompt } from "@/components/cooked-it-prompt";
import { FlameIcon } from "@/components/icons";
import { Photo } from "@/components/ui";
import type { PlannedDinner } from "@/lib/weekly-plan-types";

export function CookingTonightCard({
  dinner,
  onPrivate,
}: {
  dinner: PlannedDinner;
  onPrivate?: () => void;
}) {
  const router = useRouter();
  const [prompt, setPrompt] = useState(false);
  const [cooked, setCooked] = useState(dinner.cooked);

  if (cooked) {
    return (
      <section className="rounded-[22px] border border-line bg-paper px-5 py-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-terra">Cooking tonight</p>
        <h2 className="mt-2 font-display text-3xl tracking-[-0.03em]">{dinner.recipe.title}</h2>
        <p className="mt-2 text-sm text-muted">Logged as cooked. The rest of the week can wait.</p>
      </section>
    );
  }

  return (
    <section className="overflow-hidden rounded-[22px] border border-line bg-paper">
      <div className="grid gap-0 sm:grid-cols-[140px_minmax(0,1fr)]">
        {dinner.recipe.image ? (
          <Photo src={dinner.recipe.image} alt="" className="h-36 w-full sm:h-full" />
        ) : (
          <div className="grid h-36 place-items-center bg-chip text-terra sm:h-full">
            <FlameIcon size={28} />
          </div>
        )}
        <div className="px-5 py-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-terra">Cooking tonight</p>
          <h2 className="mt-2 font-display text-3xl tracking-[-0.03em]">{dinner.recipe.title}</h2>
          <p className="mt-1 text-sm text-muted">
            {dinner.servings} {dinner.servings === 1 ? "serving" : "servings"}
            {dinner.recipe.minutes ? ` · ${dinner.recipe.minutes} min` : ""}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href={`/recipes/${dinner.recipe.slug}/cook`} className="btn btn-primary">
              Cook Mode
            </Link>
            <button type="button" className="btn btn-ghost" onClick={() => setPrompt(true)}>
              Mark cooked
            </button>
          </div>
        </div>
      </div>
      {prompt ? (
        <div className="border-t border-line px-5 py-5">
          <CookedItPrompt
            recipeId={dinner.recipe.id}
            slug={dinner.recipe.slug}
            title={dinner.recipe.title}
            dinnerId={dinner.id}
            onPrivate={() => {
              setCooked(true);
              onPrivate?.();
              router.refresh();
            }}
          />
        </div>
      ) : null}
    </section>
  );
}

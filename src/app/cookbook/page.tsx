import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CollectionGrid, CookbookSwitch, MyRecipesCard, SavedBoard } from "@/components/cookbook";
import { CookingTonightCard } from "@/components/cooking-tonight";
import { WeekInviteCard } from "@/components/week-planner";
import { getCurrentUser } from "@/lib/auth";
import { listCollections, listOwnRecipes, listSaved } from "@/lib/social";
import { getWeeklyPlan } from "@/lib/weekly-plan";

export const metadata = { title: "Cookbook" };

export default function Page() {
  return (
    <Suspense fallback={<div className="skeleton h-96" />}>
      <Cookbook />
    </Suspense>
  );
}

async function Cookbook() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in?next=/cookbook");
  const [cards, saved, mine, plan] = await Promise.all([
    listCollections(user.id),
    listSaved(user.id),
    listOwnRecipes(user.id),
    getWeeklyPlan(user),
  ]);
  return (
    <div className="mx-auto max-w-[720px] pb-2">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl tracking-[-0.03em]">Cookbook</h1>
          <p className="mt-1 font-display text-lg italic text-muted">Saved plates, filed like a private kitchen magazine.</p>
        </div>
        <p className="nums shrink-0 text-sm text-muted">{saved.length} saved</p>
      </div>
      <div className="mt-4">
        <CookbookSwitch current="cookbook" />
      </div>
      {plan.tonight ? (
        <div className="mt-5">
          <CookingTonightCard dinner={plan.tonight} />
        </div>
      ) : (
        <WeekInviteCard picked={(plan.meals ?? plan.dinners).length} tonightTitle={null} />
      )}
      <div className="mt-5">
        <CollectionGrid cards={cards} lead={<MyRecipesCard recipes={mine} />} />
        {cards.length ? null : <p className="mt-3 text-sm text-muted">Save a dish, then start a collection.</p>}
      </div>
      <div className="mt-8">
        <h2 className="font-display text-3xl">All saved</h2>
        <div className="mt-3">
          <SavedBoard items={saved} collections={cards.map((card) => ({ id: card.id, name: card.name }))} />
        </div>
      </div>
    </div>
  );
}

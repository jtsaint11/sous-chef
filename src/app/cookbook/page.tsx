import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CollectionGrid, SavedBoard } from "@/components/cookbook";
import { getCurrentUser } from "@/lib/auth";
import { listCollections, listSaved } from "@/lib/social";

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
  const [cards, saved] = await Promise.all([listCollections(user.id), listSaved(user.id)]);
  return (
    <div className="mx-auto max-w-[640px] pb-2 pt-6 sm:pt-8">
      <h1 className="font-display text-4xl tracking-[-0.03em]">Cookbook</h1>
      <p className="mt-1 font-display text-lg italic text-muted">Saved plates, filed like a private bookshelf.</p>
      <div className="mt-5">
        {cards.length ? <CollectionGrid cards={cards} /> : <p className="text-sm text-muted">Save a dish, then start a collection.</p>}
      </div>
      <div className="mt-8 flex items-end justify-between">
        <h2 className="font-display text-3xl">All saved</h2>
        <Link href="/cookbook" className="nums text-sm text-muted">{saved.length}</Link>
      </div>
      <div className="mt-3">
        <SavedBoard items={saved} collections={cards.map((card) => ({ id: card.id, name: card.name }))} />
      </div>
    </div>
  );
}

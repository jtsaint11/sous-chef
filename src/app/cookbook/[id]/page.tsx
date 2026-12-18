import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { CollectionEditor, SavedBoard } from "@/components/cookbook";
import { getCurrentUser } from "@/lib/auth";
import { collectionName, listCollections, listSaved } from "@/lib/social";

export const metadata = { title: "Collection" };

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<div className="skeleton h-96" />}>
      <Collection params={params} />
    </Suspense>
  );
}

async function Collection({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in?next=/cookbook");
  const { id } = await params;
  const [name, items, cards] = await Promise.all([
    collectionName(user.id, id),
    listSaved(user.id, id),
    listCollections(user.id),
  ]);
  if (!name) notFound();
  return (
    <div className="mx-auto max-w-[640px] pb-2 pt-6 sm:pt-8">
      <Link href="/cookbook" className="text-sm font-semibold text-muted">Cookbook</Link>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl tracking-[-0.03em]">{name}</h1>
          <p className="nums mt-1 text-sm text-muted">{items.length} saved</p>
        </div>
        <CollectionEditor id={id} name={name} />
      </div>
      <div className="mt-5">
        <SavedBoard items={items} collectionId={id} collections={cards.map((card) => ({ id: card.id, name: card.name }))} />
      </div>
    </div>
  );
}

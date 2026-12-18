import { Suspense } from "react";
import { ExploreGrid } from "@/components/explore-grid";
import { getCurrentUser } from "@/lib/auth";
import { getFeed } from "@/lib/data";

export const metadata = { title: "Explore" };

export default function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse bg-chip" />}>
      <Explore searchParams={searchParams} />
    </Suspense>
  );
}

async function Explore({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await getCurrentUser();
  const { q } = await searchParams;
  const items = await getFeed("explore", user?.id ?? "", 60);
  return (
    <div className="mx-auto max-w-[720px] pb-2 pt-6 sm:pt-8">
      <h1 className="font-display text-4xl tracking-[-0.03em]">Explore</h1>
      <div className="mt-4">
        <ExploreGrid items={items} initialQuery={q ?? ""} />
      </div>
    </div>
  );
}

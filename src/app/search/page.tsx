import { Suspense } from "react";
import { SearchPanel } from "@/components/search-panel";

export const metadata = { title: "Search" };

export default function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse bg-chip" />}>
      <Search searchParams={searchParams} />
    </Suspense>
  );
}

async function Search({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  return (
    <div className="mx-auto max-w-[720px] pb-2">
      <h1 className="font-display text-4xl tracking-[-0.03em]">Search</h1>
      <div className="mt-4">
        <SearchPanel initialQuery={q ?? ""} />
      </div>
    </div>
  );
}

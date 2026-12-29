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
    <div className="mx-auto max-w-[760px] pb-2">
      <h1 className="font-display text-4xl tracking-[-0.03em]">Search</h1>
      <p className="mt-1 font-display text-lg italic text-muted">Find a plate, a cook, or tonight&apos;s craving.</p>
      <div className="mt-4">
        <SearchPanel initialQuery={q ?? ""} />
      </div>
    </div>
  );
}

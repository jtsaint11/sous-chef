import { Suspense } from "react";
import { ExploreGrid } from "@/components/explore-grid";
import { getCurrentUser } from "@/lib/auth";
import { getFeed } from "@/lib/data";

export const metadata = { title: "Explore" };

export default function Page() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse bg-chip" />}>
      <Explore />
    </Suspense>
  );
}

async function Explore() {
  const user = await getCurrentUser();
  const items = await getFeed("explore", user?.id ?? "", 60);
  return (
    <div className="mx-auto max-w-[720px] py-4">
      <h1 className="font-display text-4xl">Explore</h1>
      <div className="mt-4">
        <ExploreGrid items={items} />
      </div>
    </div>
  );
}

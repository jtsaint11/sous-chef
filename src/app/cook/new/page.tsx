import { Suspense } from "react";
import { CookForm } from "@/components/forms";
import { getCurrentUser } from "@/lib/auth";
import { listRecipeChoices } from "@/lib/data";

export const metadata = { title: "I cooked this" };

export default function Page({ searchParams }: { searchParams: Promise<{ recipe?: string }> }) {
  return (
    <Suspense fallback={<div className="h-80 animate-pulse rounded-[1.75rem] bg-chip" />}>
      <Cook searchParams={searchParams} />
    </Suspense>
  );
}

async function Cook({ searchParams }: { searchParams: Promise<{ recipe?: string }> }) {
  const user = await getCurrentUser();
  const { recipe } = await searchParams;
  const choices = await listRecipeChoices();
  const match = recipe && /^[a-z0-9-]{1,80}$/.test(recipe) ? choices.find((item) => item.slug === recipe) : undefined;
  const next = match ? `/cook/new?recipe=${match.slug}` : "/cook/new";
  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-6 font-display text-5xl">Show the plate</h1>
      <CookForm recipes={choices} defaultRecipeId={match?.id} signedIn={Boolean(user)} returnTo={next} />
    </div>
  );
}

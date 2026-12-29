import { ClaimForm } from "@/components/claim-form";

export const metadata = { title: "Creator claim" };

export default async function Page({ searchParams }: { searchParams: Promise<{ recipe?: string; source?: string }> }) {
  const { recipe, source } = await searchParams;
  return (
    <div className="mx-auto max-w-lg pb-8">
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">Attribution</p>
      <h1 className="mt-2 font-display text-4xl tracking-[-0.03em]">Claim, correct, or remove</h1>
      <p className="mt-3 text-muted">
        If a recipe on Sous Chef is yours, send a claim, a correction, or a removal request. We log every request for review.
      </p>
      <div className="mt-6">
        <ClaimForm recipeSlug={recipe ?? ""} sourceUrl={source ?? ""} />
      </div>
    </div>
  );
}

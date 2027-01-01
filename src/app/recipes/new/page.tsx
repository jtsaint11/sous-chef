import { redirect } from "next/navigation";
import { Suspense } from "react";
import { RecipeForm, type RecipeDraft } from "@/components/recipe-composer";
import { getCurrentUser } from "@/lib/auth";
import { getChallenge, getRecipe } from "@/lib/data";

export const metadata = { title: "New recipe" };

export default function Page({ searchParams }: { searchParams: Promise<{ from?: string; import?: string }> }) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-[1.75rem] bg-chip" />}>
      <Editor searchParams={searchParams} />
    </Suspense>
  );
}

async function Editor({ searchParams }: { searchParams: Promise<{ from?: string; import?: string }> }) {
  const user = await getCurrentUser();
  const challenge = user ? await getChallenge(user) : null;
  const { from, import: importMode } = await searchParams;
  const source = from && /^[a-z0-9-]{1,80}$/.test(from) ? from : "";
  const next = source ? `/recipes/new?from=${source}` : "/recipes/new";
  if (!user) redirect(`/sign-in?next=${encodeURIComponent(next)}`);

  let draft: RecipeDraft = {
    title: "",
    description: "",
    coverUrl: "",
    prepMinutes: 15,
    cookMinutes: 20,
    servings: 4,
    difficulty: "easy",
    tags: "",
    ingredients: [{ amount: "", unit: "", name: "", note: "" }],
    steps: [{ body: "", minutes: "", seconds: "" }],
    forkedFromId: null,
    attribution: null,
  };

  if (source) {
    const recipe = await getRecipe(source, user);
    if (!recipe || recipe.hidden || recipe.blockedByMe) {
      return (
        <div>
          <h1 className="font-display text-4xl">Can&apos;t remix that</h1>
          <p className="mt-2 text-muted">That recipe isn&apos;t available to you.</p>
        </div>
      );
    }
    draft = {
      title: recipe.title,
      description: recipe.description,
      coverUrl: recipe.image,
      prepMinutes: recipe.prep,
      cookMinutes: recipe.cook,
      servings: recipe.servings,
      difficulty: recipe.difficulty === "medium" || recipe.difficulty === "chef" ? recipe.difficulty : "easy",
      tags: recipe.tags.join(", "),
      ingredients: recipe.ingredients,
      steps: recipe.steps.map((step) => {
        const clips = step.clips?.map((clip) => ({ url: clip.videoUrl, kind: clip.kind, focalX: clip.focalX, focalY: clip.focalY })) ?? (step.videoUrl ? [{ url: step.videoUrl, kind: "video" as const, focalX: 50, focalY: 50 }] : []);
        if (!step.timerSeconds) return { title: step.title ?? "", note: step.note ?? "", body: step.body, minutes: "", seconds: "", clips, videoUrl: clips[0]?.url ?? "" };
        return {
          title: step.title ?? "",
          note: step.note ?? "",
          body: step.body,
          minutes: String(Math.floor(step.timerSeconds / 60)),
          seconds: String(step.timerSeconds % 60),
          clips,
          videoUrl: clips[0]?.url ?? "",
        };
      }),
      forkedFromId: recipe.id,
      attribution: { username: recipe.author.username, title: recipe.title, slug: recipe.slug },
      media: recipe.media.map((slide) => ({ url: slide.url, kind: slide.kind })),
    };
  }

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-display text-3xl">{draft.forkedFromId ? "Remix this recipe" : "New recipe"}</h1>
      <p className="mt-1 mb-3 text-sm text-muted">Tap a starting point. Type only the parts that are actually yours.</p>
      <RecipeForm draft={draft} challengeOpen={Boolean(challenge?.open)} initialImport={importMode === "link" || importMode === "photo" ? importMode : ""} />
    </div>
  );
}

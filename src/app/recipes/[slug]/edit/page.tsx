import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { BackLink } from "@/components/back-link";
import { DeleteContent } from "@/components/delete-content";
import { RecipeForm, type RecipeDraft } from "@/components/recipe-composer";
import { getCurrentUser } from "@/lib/auth";
import { getRecipe } from "@/lib/data";

export const metadata = { title: "Edit recipe" };

export default function Page({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse bg-chip" />}>
      <Editor params={params} />
    </Suspense>
  );
}

async function Editor({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) notFound();
  const user = await getCurrentUser();
  if (!user) redirect(`/sign-in?next=${encodeURIComponent(`/recipes/${slug}/edit`)}`);
  const recipe = await getRecipe(slug, user);
  if (!recipe || recipe.hidden) notFound();
  if (!recipe.isAuthor) {
    return (
      <div className="mx-auto max-w-lg">
        <h1 className="font-display text-4xl">You can&apos;t edit this</h1>
        <p className="mt-2 text-muted">Only the author can change this recipe.</p>
        <div className="mt-4">
          <BackLink href={`/recipes/${recipe.slug}`} label="Back to the recipe" />
        </div>
      </div>
    );
  }
  const media = recipe.media.length
    ? recipe.media.map((slide) => ({ url: slide.url, kind: slide.kind }))
    : recipe.image
      ? [{ url: recipe.image, kind: "image" as const }]
      : [];
  const draft: RecipeDraft = {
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
    forkedFromId: null,
    attribution: null,
    media,
    slug: recipe.slug,
    visibility: recipe.visibility === "private" ? "private" : "public",
    imported: Boolean(recipe.imported),
    sourceUrl: recipe.sourceUrl,
    sourceCreatorName: recipe.sourceCreatorName,
    sourcePlatform: recipe.sourcePlatform,
  };
  return (
    <div className="mx-auto max-w-3xl">
      <BackLink href={`/recipes/${recipe.slug}`} label="Back to the recipe" />
      <h1 className="mt-4 font-display text-3xl">Edit recipe</h1>
      <p className="mt-1 mb-3 text-sm text-muted">Change the words, the method, or the pictures. The link and the comments stay.</p>
      <RecipeForm draft={draft} challengeOpen={false} editing />
      <div className="mt-8 border-t border-line pt-6">
        <p className="text-sm text-muted">Delete this recipe if you no longer want it in the kitchen.</p>
        <div className="mt-3">
          <DeleteContent kind="recipe" endpoint={`/api/recipes/${recipe.slug}`} afterHref={`/u/${recipe.author.username}`} />
        </div>
      </div>
    </div>
  );
}

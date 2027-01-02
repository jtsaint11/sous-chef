import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Carousel } from "@/components/carousel";
import { BlockButton, FollowButton, LikeButton, SafetyFooter, SubmitButton } from "@/components/engage";
import { RecipeKitchen } from "@/components/recipe-kitchen";
import { SaveButton, SendButton } from "@/components/share";
import { Thread } from "@/components/thread";
import { MessageIcon, StepsIcon } from "@/components/icons";
import { RemixAttribution, RemixList } from "@/components/remix";
import { RecipeSection } from "@/components/recipe-section";
import { StepClipStrip } from "@/components/step-clip";
import { stepClips } from "@/lib/step-clips";
import { Photo } from "@/components/ui";
import { TypeCover } from "@/components/type-cover";
import { ClaimForm } from "@/components/claim-form";
import { RecipeByline } from "@/components/recipe-byline";
import { RecipeOwnerMenu } from "@/components/recipe-owner-menu";
import { RecipeTags } from "@/components/recipe-tags";
import { BackLink } from "@/components/back-link";
import { ScrollTop } from "@/components/scroll-top";
import { getCurrentUser } from "@/lib/auth";
import { cookedThisLabel } from "@/lib/cook-count";
import { getChallenge, getRecipe } from "@/lib/data";
import { ago, clock, minutesLabel } from "@/lib/format";
import type { LineageNode } from "@/lib/types";

export const metadata = { title: "Recipe" };

export default function Page({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ from?: string }>;
}) {
  return (
    <Suspense fallback={<div className="h-[28rem] animate-pulse rounded-[1.75rem] bg-chip" />}>
      <Recipe params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Recipe({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ from?: string }>;
}) {
  const { slug } = await params;
  const { from } = await searchParams;
  const user = await getCurrentUser();
  const recipe = await getRecipe(slug, user);
  if (!recipe) notFound();
  if (recipe.hidden) {
    return (
      <div className="mx-auto max-w-lg py-10">
        <h1 className="font-display text-4xl">This recipe isn&apos;t available</h1>
        <p className="mt-3 text-muted">This cook isn&apos;t available to you.</p>
      </div>
    );
  }
  if (recipe.blockedByMe) {
    return (
      <div className="mx-auto max-w-lg py-10">
        <h1 className="font-display text-4xl">{recipe.title}</h1>
        <p className="mt-3 text-muted">You blocked this cook, so their recipe stays out of your kitchen.</p>
        <div className="mt-4">
          <BlockButton username={recipe.author.username} blocked signedIn />
        </div>
      </div>
    );
  }

  const challenge = recipe.isAuthor ? await getChallenge(user) : null;
  const signedIn = Boolean(user);

  return (
    <article className="mx-auto max-w-[640px]">
      {from === "publish" ? (
        <div className="mb-4">
          <ScrollTop />
          <BackLink href={user ? `/u/${user.username}` : "/"} label={user ? "Profile" : "Home"} />
        </div>
      ) : null}
      <header className="border-b pb-5" style={{ borderColor: "var(--hairline)" }}>
        <div className="flex items-start justify-between gap-3">
          <p className="pt-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">
            {recipe.visibility === "private" ? "Private recipe" : "Recipe"}
          </p>
          {recipe.isAuthor ? (
            <RecipeOwnerMenu
              slug={recipe.slug}
              visibility={recipe.visibility === "private" ? "private" : "public"}
              authorUsername={recipe.author.username}
            />
          ) : null}
        </div>
        <h1 className="mt-2 max-w-[18ch] font-display text-[2.55rem] leading-[0.96] tracking-[-0.038em] sm:max-w-none sm:text-[3.35rem]">
          {recipe.title}
        </h1>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <RecipeByline
            username={recipe.author.username}
            displayName={recipe.author.displayName}
            hue={recipe.author.hue}
            role={recipe.author.role}
            neighborhood={recipe.author.neighborhood}
            avatarUrl={recipe.author.avatarUrl}
          />
          <div className="flex items-center gap-3">
            {recipe.isAuthor ? null : <FollowButton username={recipe.author.username} following={recipe.following} signedIn={signedIn} variant="text" />}
            <LikeButton targetType="recipe" targetId={recipe.id} liked={recipe.liked} count={recipe.likeCount} signedIn={signedIn} />
            <SaveButton saved={recipe.bookmarked} signedIn={signedIn} targetType="recipe" targetId={recipe.id} />
            <SendButton signedIn={signedIn} targetType="recipe" targetId={recipe.id} />
          </div>
        </div>
      </header>
      <div className="-mx-4 mt-5 overflow-hidden border-y border-line md:mx-0 md:border">
        {recipe.media.length || recipe.image ? <Carousel slides={recipe.media} label={recipe.title} /> : <TypeCover title={recipe.title} kicker={recipe.visibility === "private" ? "Private recipe" : "Recipe"} className="aspect-[4/3] max-h-[420px] px-6 py-8" />}
      </div>
      {recipe.sourceUrl || recipe.sourceCreatorName || recipe.sourcePlatform ? (
        <p className="mt-4 text-sm text-muted">
          Originally from {recipe.sourceCreatorName || recipe.sourcePlatform || "the source"}
          {recipe.sourcePlatform && recipe.sourceCreatorName ? ` on ${recipe.sourcePlatform}` : ""}
          {recipe.sourceUrl ? (
            <>
              {" · "}
              <a href={recipe.sourceUrl} className="font-semibold text-terra" target="_blank" rel="noreferrer">
                View original
              </a>
            </>
          ) : null}
        </p>
      ) : null}
      <p className="mt-6 font-display text-xl italic leading-relaxed">{recipe.description}</p>
      <p className="nums mt-3 text-sm text-muted">
        {minutesLabel(recipe.prep)} prep · {minutesLabel(recipe.cook)} cook · {recipe.servings} servings
        {recipe.difficulty ? ` · ${recipe.difficulty === "chef" ? "Chef" : recipe.difficulty === "medium" ? "Medium" : "Easy"}` : ""}
      </p>
      <p className="mt-2 text-sm font-semibold text-ink">{cookedThisLabel(recipe.cookCount ?? 0)}</p>
      <RecipeKitchen slug={recipe.slug} recipeId={recipe.id} servings={recipe.servings} ingredients={recipe.ingredients} signedIn={signedIn} />

      {recipe.parent ? (
        <div className="mt-4">
          <RemixAttribution slug={recipe.parent.slug} title={recipe.parent.title} username={recipe.parent.username} />
        </div>
      ) : null}

      <div className="mt-10 flex flex-col gap-6">
        <RecipeSection title="Steps" count={`${recipe.steps.length} ${recipe.steps.length === 1 ? "step" : "steps"}`} icon={<StepsIcon size={20} />}>
          <ol>
            {recipe.steps.map((step, index) => {
              const clips = stepClips(step);
              return (
                <li
                  key={index}
                  className="py-5"
                  style={{ borderBottom: index === recipe.steps.length - 1 ? undefined : "1px solid var(--hairline)" }}
                >
                  <div className="flex items-start gap-3">
                    <span className="font-display w-8 shrink-0 pt-0.5 text-[22px] font-semibold leading-none tracking-[-0.03em] text-terra nums">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <div className="min-w-0 flex-1">
                      {step.title ? <p className="font-display text-2xl leading-tight">{step.title}</p> : null}
                      <p className={`text-[17px] leading-[25px] text-ink ${step.title ? "mt-1.5" : ""}`}>{step.body}</p>
                      {step.note ? <p className="mt-2 text-sm leading-relaxed text-muted">{step.note}</p> : null}
                      {step.timerSeconds ? <p className="nums mt-1.5 text-sm text-muted">Timer {clock(step.timerSeconds)}</p> : null}
                    </div>
                  </div>
                  {clips.length ? <StepClipStrip clips={clips} /> : null}
                </li>
              );
            })}
          </ol>
        </RecipeSection>
      </div>

      <RemixList slug={recipe.slug} signedIn={signedIn} remixes={recipe.remixes} />

      <Lineage nodes={recipe.lineage} currentId={recipe.id} />

      <section className="mt-12">
        <div className="flex items-end justify-between gap-3">
          <h2 className="font-display text-3xl">Cooked it</h2>
          <Link href={`/cook/new?recipe=${recipe.slug}`} className="text-sm font-semibold text-terra">
            Post yours
          </Link>
        </div>
        {recipe.cooked.length === 0 ? <p className="mt-3 text-muted">Nobody has posted a plate of this yet.</p> : null}
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {recipe.cooked.map((card) => (
            <Link key={card.id} href={`/p/${card.id}`} className="card">
              <Photo src={card.image} alt={card.imageAlt} className="aspect-[4/3]" />
              <div className="p-4">
                <p className="font-semibold">{card.displayName}</p>
                <p className="text-sm text-muted">{ago(card.createdAt)}</p>
                {card.notes ? <p className="mt-2 line-clamp-3 text-sm">{card.notes}</p> : null}
              </div>
            </Link>
          ))}
        </div>
      </section>

      {challenge?.open && !recipe.entered ? (
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-chip p-4">
          <p>
            <span className="font-semibold">Submit to {challenge.ingredient}.</span> One click puts this recipe in this week&apos;s gallery.
          </p>
          <SubmitButton kind="recipe" id={recipe.id} />
        </div>
      ) : null}

      <div className="mt-8 flex flex-wrap items-center gap-4 text-sm text-muted">
        <span>Published {ago(recipe.createdAt)}</span>
        {recipe.sourceUrl ? <a href={`/claim?recipe=${encodeURIComponent(recipe.slug)}&source=${encodeURIComponent(recipe.sourceUrl)}`} className="font-semibold text-terra">Claim or correct</a> : <a href="/claim" className="font-semibold text-terra">Claim</a>}
      </div>
      {recipe.sourceUrl ? (
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer font-semibold text-terra">Creator claim, correct, or remove</summary>
          <div className="mt-3">
            <ClaimForm recipeSlug={recipe.slug} sourceUrl={recipe.sourceUrl} />
          </div>
        </details>
      ) : null}

      <div className="mt-6">
        <RecipeSection title="Comments" count={`${recipe.comments.length} ${recipe.comments.length === 1 ? "comment" : "comments"}`} icon={<MessageIcon size={20} />}>
          <Thread comments={recipe.comments} targetType="recipe" targetId={recipe.id} signedIn={signedIn} framed />
        </RecipeSection>
      </div>
      <RecipeTags tags={recipe.tags} />
      {recipe.isAuthor ? null : <SafetyFooter targetType="recipe" targetId={recipe.id} username={recipe.author.username} signedIn={signedIn} />}
    </article>
  );
}

function Lineage({ nodes, currentId }: { nodes: LineageNode[]; currentId: string }) {
  if (nodes.length < 2) return null;
  const rows: { node: LineageNode; depth: number }[] = [];
  function walk(parentId: string | null, depth: number) {
    for (const node of nodes.filter((item) => (item.forkedFromId ?? null) === parentId)) {
      rows.push({ node, depth });
      walk(node.id, depth + 1);
    }
  }
  walk(null, 0);
  return (
    <section className="mt-12">
      <h2 className="font-display text-3xl">Lineage</h2>
      <ol className="relative mt-5 space-y-5 border-l border-line pl-6">
        {rows.map(({ node, depth }) => (
          <li key={node.id} className="relative">
            <span className={`absolute -left-[1.7rem] top-2 h-2.5 w-2.5 rounded-full ${node.id === currentId ? "bg-terra" : "bg-line"}`} />
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">{depth === 0 ? "Original" : "Remix"} · @{node.username}</p>
            <Link href={`/recipes/${node.slug}`} className={`font-display text-2xl leading-tight ${node.id === currentId ? "text-terra" : ""}`}>
              {node.title}
            </Link>
            {node.tweaks.length ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {node.tweaks.map((tweak) => (
                  <span key={tweak} className="border border-line px-2 py-1 text-xs text-muted">
                    {tweak}
                  </span>
                ))}
              </div>
            ) : null}
          </li>
        ))}
      </ol>
    </section>
  );
}

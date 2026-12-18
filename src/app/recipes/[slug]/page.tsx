import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Carousel } from "@/components/carousel";
import { BlockButton, FollowButton, LikeButton, ReportButton, SubmitButton } from "@/components/engage";
import { SendButton } from "@/components/share";
import { Thread } from "@/components/thread";
import { AuthorLine, Photo } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { getChallenge, getRecipe } from "@/lib/data";
import { ago, clock, ingredientLine, minutesLabel } from "@/lib/format";
import type { LineageNode } from "@/lib/types";

export const metadata = { title: "Recipe" };

export default function Page({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<div className="h-[28rem] animate-pulse rounded-[1.75rem] bg-chip" />}>
      <Recipe params={params} />
    </Suspense>
  );
}

async function Recipe({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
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
    <article>
      <div className="overflow-hidden rounded-3xl border border-line">
        <Carousel slides={recipe.media} label={recipe.title} />
      </div>
      <div className="mt-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap gap-2">
            {recipe.tags.map((tag) => (
              <span key={tag} className="rounded-full bg-chip px-3 py-1 text-xs font-semibold uppercase tracking-wide text-muted">
                {tag}
              </span>
            ))}
          </div>
          <h1 className="mt-3 font-display text-4xl leading-tight sm:text-5xl">{recipe.title}</h1>
          <p className="mt-3 max-w-2xl text-lg leading-relaxed text-muted">{recipe.description}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/recipes/${recipe.slug}/cook`} className="btn btn-olive">
            Cook along
          </Link>
          <Link href={signedIn ? `/recipes/new?from=${recipe.slug}` : `/sign-in?next=${encodeURIComponent(`/recipes/new?from=${recipe.slug}`)}`} className="btn btn-primary">
            Remix recipe
          </Link>
        </div>
      </div>

      {recipe.parent ? (
        <p className="mt-4 rounded-2xl bg-chip px-4 py-3 text-sm">
          Remixed from{" "}
          <Link href={`/recipes/${recipe.parent.slug}`} className="font-semibold text-terra">
            {`@${recipe.parent.username}'s ${recipe.parent.title}`}
          </Link>
        </p>
      ) : null}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <AuthorLine
          username={recipe.author.username}
          displayName={recipe.author.displayName}
          hue={recipe.author.hue}
          role={recipe.author.role}
          neighborhood={recipe.author.neighborhood}
        />
        <div className="flex flex-wrap items-center gap-3">
          {recipe.isAuthor ? null : <FollowButton username={recipe.author.username} following={recipe.following} signedIn={signedIn} />}
          <LikeButton targetType="recipe" targetId={recipe.id} liked={recipe.liked} count={recipe.likeCount} signedIn={signedIn} />
          <SendButton signedIn={signedIn} targetType="recipe" targetId={recipe.id} />
        </div>
      </div>

      <dl className={`mt-6 grid gap-3 text-center ${recipe.difficulty ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3"}`}>
        <Meta label="Prep" value={minutesLabel(recipe.prep)} />
        <Meta label="Cook" value={minutesLabel(recipe.cook)} />
        <Meta label="Serves" value={String(recipe.servings)} />
        {recipe.difficulty ? <Meta label="Level" value={recipe.difficulty === "chef" ? "Chef" : recipe.difficulty === "medium" ? "Medium" : "Easy"} /> : null}
      </dl>

      <div className="mt-10 grid gap-10 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <section>
          <h2 className="font-display text-3xl">Ingredients</h2>
          <ul className="mt-4 space-y-2">
            {recipe.ingredients.map((item, index) => (
              <li key={index} className="border-b border-line py-2 leading-snug">
                {ingredientLine(item)}
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2 className="font-display text-3xl">Steps</h2>
          <ol className="mt-4 space-y-5">
            {recipe.steps.map((step, index) => (
              <li key={index} className="flex gap-4">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-olive font-display text-paper">{index + 1}</span>
                <div>
                  <p className="text-lg leading-relaxed">{step.body}</p>
                  {step.timerSeconds ? <p className="mt-1 text-sm font-semibold text-terra">Timer {clock(step.timerSeconds)}</p> : null}
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>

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
        {recipe.isAuthor ? null : <ReportButton targetType="recipe" targetId={recipe.id} signedIn={signedIn} />}
        {recipe.isAuthor ? null : <BlockButton username={recipe.author.username} blocked={false} signedIn={signedIn} />}
      </div>

      <Thread comments={recipe.comments} targetType="recipe" targetId={recipe.id} signedIn={signedIn} />
    </article>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-3xl bg-paper px-3 py-4">
      <dt className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</dt>
      <dd className="mt-1 font-display text-2xl">{value}</dd>
    </div>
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
      <p className="mt-1 text-sm text-muted">Original, then every remix that kept the method.</p>
      <ol className="relative mt-5 space-y-5 border-l-2 border-[#E04F2E]/30 pl-6">
        {rows.map(({ node, depth }) => (
          <li key={node.id} className="relative">
            <span className={`absolute -left-[1.85rem] top-1.5 h-3.5 w-3.5 rounded-full border-2 border-white ${node.id === currentId ? "bg-terra" : "bg-[#F59E0B]"}`} />
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted">{depth === 0 ? "Original" : "Remix"} · @{node.username}</p>
            <Link href={`/recipes/${node.slug}`} className={`font-display text-2xl leading-tight ${node.id === currentId ? "text-terra" : ""}`}>
              {node.title}
            </Link>
            {node.tweaks.length ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {node.tweaks.map((tweak) => (
                  <span key={tweak} className="rounded-full bg-[#FFF4DE] px-2.5 py-1 text-xs font-semibold text-[#8A5A00]">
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

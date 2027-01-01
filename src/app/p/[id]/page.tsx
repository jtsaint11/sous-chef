import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Carousel } from "@/components/carousel";
import { BlockButton, LikeButton, SafetyFooter, SubmitButton } from "@/components/engage";
import { SaveButton, SendButton } from "@/components/share";
import { Thread } from "@/components/thread";
import { DeleteContent } from "@/components/delete-content";
import { AuthorLine } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { getChallenge, getPost } from "@/lib/data";
import { ago } from "@/lib/format";

export const metadata = { title: "I cooked this" };

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-[1.75rem] bg-chip" />}>
      <Dish params={params} />
    </Suspense>
  );
}

async function Dish({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  const post = await getPost(id, user);
  if (!post) notFound();
  if (post.blockedByMe) {
    return (
      <div className="mx-auto max-w-lg py-10">
        <h1 className="font-display text-4xl">Hidden</h1>
        <p className="mt-3 text-muted">You blocked this cook, so this plate stays out of your feed.</p>
        <div className="mt-4">
          <BlockButton username={post.author.username} blocked signedIn />
        </div>
      </div>
    );
  }
  const challenge = post.isAuthor ? await getChallenge(user) : null;
  const signedIn = Boolean(user);
  const canSubmit = challenge?.open && challenge.mine.some((item) => item.kind === "post" && item.id === post.id);
  return (
    <article className="mx-auto max-w-[640px]">
      <div className="-mx-4 overflow-hidden border-y border-line md:mx-0 md:border">
        <Carousel slides={post.media} label={post.recipeTitle ?? "A dish"} />
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <AuthorLine
          username={post.author.username}
          displayName={post.author.displayName}
          hue={post.author.hue}
          role={post.author.role}
          neighborhood={post.author.neighborhood}
          avatarUrl={post.author.avatarUrl}
        />
        <div className="flex items-center gap-2">
          <LikeButton targetType="post" targetId={post.id} liked={post.liked} count={post.likeCount} signedIn={signedIn} />
          <SaveButton saved={post.bookmarked} signedIn={signedIn} targetType="post" targetId={post.id} />
          <SendButton signedIn={signedIn} targetType="post" targetId={post.id} />
          {post.isAuthor ? (
            <DeleteContent kind="post" endpoint={`/api/posts/${post.id}`} afterHref={`/u/${post.author.username}?tab=dishes`} />
          ) : null}
        </div>
      </div>
      <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">I cooked this</p>
      <h1 className="mt-1 font-display text-4xl tracking-[-0.03em]">
        {post.recipeSlug ? <Link href={`/recipes/${post.recipeSlug}`}>{post.recipeTitle}</Link> : "A dish"}
      </h1>
      {post.remixed && post.recipeSlug ? (
        <p className="mt-2">
          <Link href={`/recipes/${post.recipeSlug}`} className="inline-flex items-center rounded-full border border-line bg-chip px-3 py-1.5 text-sm">
            From a remixed recipe
          </Link>
        </p>
      ) : null}
      {post.notes ? <p className="mt-4 font-display text-xl italic leading-relaxed">{post.notes}</p> : <p className="mt-4 text-muted">No tweak notes on this one.</p>}
      <p className="mt-3 text-sm text-muted">{ago(post.createdAt)}</p>
      {canSubmit ? (
        <div className="mt-6 flex items-center justify-between gap-3 rounded-3xl bg-chip p-4">
          <p>Submit this plate to {challenge?.ingredient}.</p>
          <SubmitButton kind="post" id={post.id} />
        </div>
      ) : null}
      <Thread comments={post.comments} targetType="post" targetId={post.id} signedIn={signedIn} />
      {post.isAuthor ? null : <SafetyFooter targetType="post" targetId={post.id} username={post.author.username} signedIn={signedIn} />}
    </article>
  );
}

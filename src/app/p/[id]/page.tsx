import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Carousel } from "@/components/carousel";
import { BlockButton, LikeButton, ReportButton, SubmitButton } from "@/components/engage";
import { SendButton } from "@/components/share";
import { Thread } from "@/components/thread";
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
    <article className="mx-auto max-w-3xl">
      <div className="overflow-hidden rounded-3xl border border-line">
        <Carousel slides={post.media} label={post.recipeTitle ?? "A dish"} />
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <AuthorLine
          username={post.author.username}
          displayName={post.author.displayName}
          hue={post.author.hue}
          role={post.author.role}
          neighborhood={post.author.neighborhood}
        />
        <div className="flex items-center gap-2">
          <LikeButton targetType="post" targetId={post.id} liked={post.liked} count={post.likeCount} signedIn={signedIn} />
          <SendButton signedIn={signedIn} targetType="post" targetId={post.id} />
        </div>
      </div>
      <p className="mt-4 text-sm font-semibold uppercase tracking-wide text-terra">I cooked this</p>
      <h1 className="mt-1 font-display text-4xl">
        {post.recipeSlug ? <Link href={`/recipes/${post.recipeSlug}`}>{post.recipeTitle}</Link> : "A dish"}
      </h1>
      {post.remixed && post.recipeSlug ? <p className="mt-1 text-sm text-olive">From a remixed recipe</p> : null}
      {post.notes ? <p className="mt-4 text-lg leading-relaxed">{post.notes}</p> : <p className="mt-4 text-muted">No tweak notes on this one.</p>}
      <p className="mt-3 text-sm text-muted">{ago(post.createdAt)}</p>
      {canSubmit ? (
        <div className="mt-6 flex items-center justify-between gap-3 rounded-3xl bg-chip p-4">
          <p>Submit this plate to {challenge?.ingredient}.</p>
          <SubmitButton kind="post" id={post.id} />
        </div>
      ) : null}
      <div className="mt-6 flex gap-4">
        {post.isAuthor ? null : <ReportButton targetType="post" targetId={post.id} signedIn={signedIn} />}
        {post.isAuthor ? null : <BlockButton username={post.author.username} blocked={false} signedIn={signedIn} />}
      </div>
      <Thread comments={post.comments} targetType="post" targetId={post.id} signedIn={signedIn} />
    </article>
  );
}

import Link from "next/link";
import { Suspense } from "react";
import { DemoGrid } from "@/components/chrome";
import { FollowButton } from "@/components/engage";
import { FeedCard } from "@/components/feed-card";
import { Stories } from "@/components/stories";
import { Avatar } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { getFeed, getStories, getSuggested, listDemos } from "@/lib/data";

export const metadata = { title: "Feed" };

export default function Page({ searchParams }: { searchParams: Promise<{ feed?: string }> }) {
  return (
    <Suspense fallback={<div className="skeleton h-96" />}>
      <Home searchParams={searchParams} />
    </Suspense>
  );
}

async function Home({ searchParams }: { searchParams: Promise<{ feed?: string }> }) {
  const user = await getCurrentUser();
  const { feed } = await searchParams;
  const following = Boolean(user) && feed === "following";
  const followingHref = user ? "/?feed=following" : "/sign-in?next=%2F%3Ffeed%3Dfollowing";
  const [items, stories, suggested, demos] = await Promise.all([
    getFeed(following ? "following" : "foryou", user?.id ?? ""),
    getStories(user?.id ?? ""),
    getSuggested(user?.id ?? ""),
    user ? Promise.resolve([]) : listDemos(),
  ]);

  return (
    <div className="mx-auto max-w-[560px]">
      {user ? null : (
        <section className="border-b border-line pb-4 pt-1">
          <h1 className="font-display text-[2.6rem] leading-[1.02] tracking-[-0.03em]">What got cooked.</h1>
          <p className="mt-2 font-display text-lg italic text-muted">Step into a cook, then follow, remix, and keep a cookbook.</p>
          <div className="mt-4">
            <DemoGrid demos={demos} />
          </div>
        </section>
      )}
      <Stories stories={stories} signedIn={Boolean(user)} />
      <div className="relative hidden gap-8 border-b border-line text-sm font-semibold lg:flex">
        <Link href="/" className={`relative py-2.5 ${following ? "text-muted" : "text-ink"}`}>
          For You
          {following ? null : <span className="absolute inset-x-0 -bottom-px h-px bg-ink" />}
        </Link>
        <Link href={followingHref} className={`relative py-2.5 ${following ? "text-ink" : "text-muted"}`}>
          Following
          {following ? <span className="absolute inset-x-0 -bottom-px h-px bg-ink" /> : null}
        </Link>
      </div>
      {following && items.length === 0 ? (
        <div className="border-b border-line py-8">
          <p className="font-display text-3xl">Nothing from the cooks you follow yet.</p>
          <p className="mt-1 text-sm text-muted">Follow a cook and their plates land here.</p>
        </div>
      ) : null}
      <div className="-mx-4 md:mx-0">
        {items.map((item) => (
          <FeedCard key={`${item.kind}-${item.id}`} item={item} signedIn={Boolean(user)} self={user?.username === item.username} />
        ))}
      </div>
      <section className="border-t border-line py-6 xl:hidden">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">Cooks to follow</h3>
        <ul className="mt-4 space-y-4">
          {suggested.slice(0, 3).map((person) => (
            <li key={person.username} className="flex items-start justify-between gap-3">
              <Link href={`/u/${person.username}`} className="flex min-w-0 items-start gap-3">
                <Avatar name={person.displayName} hue={person.hue} size={36} src={person.avatarUrl} />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{person.displayName}</span>
                  <span className="block text-xs text-muted">@{person.username}</span>
                  {person.bio ? <span className="mt-1 line-clamp-2 block font-display text-[15px] italic leading-snug">{person.bio}</span> : null}
                </span>
              </Link>
              <FollowButton username={person.username} following={false} signedIn={Boolean(user)} variant="text" />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

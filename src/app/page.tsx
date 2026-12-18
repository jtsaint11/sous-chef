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
  const [items, stories, suggested, demos] = await Promise.all([
    getFeed(following ? "following" : "foryou", user?.id ?? ""),
    getStories(user?.id ?? ""),
    getSuggested(user?.id ?? ""),
    user ? Promise.resolve([]) : listDemos(),
  ]);

  return (
    <div className="mx-auto max-w-[600px]">
      {user ? null : (
        <section className="pb-2 pt-4">
          <h1 className="font-display text-4xl leading-[1.02] sm:text-5xl">What got cooked.</h1>
          <p className="mt-2 text-sm text-muted">Step into a cook, then follow, remix, and keep a cookbook.</p>
          <div className="mt-4">
            <DemoGrid demos={demos} />
          </div>
        </section>
      )}
      <Stories stories={stories} signedIn={Boolean(user)} />
      {user ? (
        <div className="relative mt-2 flex gap-6 border-b border-line text-sm font-semibold">
          <Link href="/" className={`press relative py-3 ${following ? "text-muted" : "text-ink"}`}>
            For You
            {following ? null : <span className="absolute inset-x-0 -bottom-px h-0.5 bg-ink" />}
          </Link>
          <Link href="/?feed=following" className={`press relative py-3 ${following ? "text-ink" : "text-muted"}`}>
            Following
            {following ? <span className="absolute inset-x-0 -bottom-px h-0.5 bg-ink" /> : null}
          </Link>
        </div>
      ) : (
        <h2 className="py-3 font-display text-3xl">For You</h2>
      )}
      {following && items.length === 0 ? (
        <div className="my-4 rounded-3xl border border-line bg-white p-5">
          <p className="font-display text-2xl">Nothing from the cooks you follow yet.</p>
          <p className="mt-1 text-sm text-muted">Follow a cook and their plates land here.</p>
        </div>
      ) : null}
      <div className="-mx-4 space-y-3 md:mx-0 md:space-y-5">
        {items.map((item) => (
          <FeedCard key={`${item.kind}-${item.id}`} item={item} signedIn={Boolean(user)} />
        ))}
      </div>
      <section className="py-6 xl:hidden">
        <h3 className="font-display text-2xl">Cooks to follow</h3>
        <ul className="mt-3 space-y-3">
          {suggested.slice(0, 4).map((person) => (
            <li key={person.username} className="flex items-center justify-between gap-2">
              <Link href={`/u/${person.username}`} className="flex min-w-0 items-center gap-2">
                <Avatar name={person.displayName} hue={person.hue} size={36} />
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{person.displayName}</span>
                  <span className="block text-xs text-muted">@{person.username}</span>
                </span>
              </Link>
              <FollowButton username={person.username} following={false} signedIn={Boolean(user)} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

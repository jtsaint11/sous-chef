import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BlockButton, FollowButton } from "@/components/engage";
import { AwardIcon } from "@/components/icons";
import { Avatar, Badge, Photo } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { getProfile } from "@/lib/data";
import { getKitchen } from "@/lib/progress";
import { ago } from "@/lib/format";
import type { DemoCook } from "@/lib/types";

export const metadata = { title: "Cook" };

export default function Page({
  params,
  searchParams,
}: {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-[1.75rem] bg-chip" />}>
      <Profile params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Profile({
  params,
  searchParams,
}: {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const [{ username }, query] = await Promise.all([params, searchParams]);
  if (!/^[a-z0-9_]{3,20}$/.test(username)) notFound();
  const user = await getCurrentUser();
  const profile = await getProfile(username, user);
  const kitchen = profile && !profile.blockedMe ? await getKitchen(profile.id) : null;
  if (!profile) notFound();
  const tab = query.tab === "recipes" || query.tab === "remixes" || query.tab === "followers" || query.tab === "following" ? query.tab : "dishes";
  const signedIn = Boolean(user);

  if (profile.blockedMe) {
    return (
      <div className="mx-auto max-w-lg py-10">
        <h1 className="font-display text-4xl">This profile isn&apos;t available</h1>
        <p className="mt-3 text-muted">This cook isn&apos;t available to you.</p>
      </div>
    );
  }

  const dishes = profile.posts;
  const recipes = profile.recipes.filter((recipe) => !recipe.remixed);
  const remixes = profile.recipes.filter((recipe) => recipe.remixed);

  return (
    <div className="mx-auto max-w-[640px]">
      <header className="flex items-start gap-4 border-b border-line pb-5">
        <Avatar name={profile.displayName} hue={profile.hue} size={84} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-4xl leading-none tracking-[-0.03em]">{profile.displayName}</h1>
            <Badge role={profile.role} />
          </div>
          <p className="mt-1 text-sm text-muted">@{profile.username}</p>
          {profile.bio ? <p className="mt-3 max-w-xl font-display text-lg italic leading-snug">{profile.bio}</p> : null}
          <div className="mt-4 flex flex-wrap gap-2">
            {profile.isSelf ? (
              <>
                <Link href="/cookbook" className="btn btn-ghost">Cookbook</Link>
                <Link href="/recipes/new" className="btn btn-primary">New recipe</Link>
              </>
            ) : (
              <>
                {profile.blockedByMe ? null : <FollowButton username={profile.username} following={profile.following} signedIn={signedIn} />}
                <Link href={`/messages?to=${profile.username}`} className="btn btn-ghost">Message</Link>
                <BlockButton username={profile.username} blocked={profile.blockedByMe} signedIn={signedIn} />
              </>
            )}
          </div>
        </div>
      </header>

      <dl className="grid grid-cols-4 border-b border-line py-4 text-center">
        <Stat href={`/u/${profile.username}`} label="Dishes" value={profile.cookedCount} />
        <Stat href={`/u/${profile.username}?tab=recipes`} label="Recipes" value={profile.recipeCount} />
        <Stat href={`/u/${profile.username}?tab=followers`} label="Followers" value={profile.followers} />
        <Stat href={`/u/${profile.username}?tab=following`} label="Following" value={profile.followingCount} />
      </dl>

      {profile.blockedByMe ? (
        <p className="mt-8 text-muted">You blocked {profile.displayName}. Their cooking is hidden from your feeds.</p>
      ) : (
        <>
          <nav className="grid grid-cols-3 border-b border-line text-sm font-semibold">
            <Tab href={`/u/${profile.username}`} active={tab === "dishes"} label="Dishes" />
            <Tab href={`/u/${profile.username}?tab=recipes`} active={tab === "recipes"} label="Recipes" />
            <Tab href={`/u/${profile.username}?tab=remixes`} active={tab === "remixes"} label="Remixes" />
          </nav>
          <div className="mt-px">
            {tab === "dishes" ? <Grid items={dishes.map((post) => ({ href: `/p/${post.id}`, image: post.image, alt: post.imageAlt, title: post.notes || ago(post.createdAt) }))} empty="No plates yet." /> : null}
            {tab === "recipes" ? <Grid items={recipes.map((recipe) => ({ href: `/recipes/${recipe.slug}`, image: recipe.image, alt: recipe.imageAlt, title: recipe.title }))} empty="No recipes yet." /> : null}
            {tab === "remixes" ? <Grid items={remixes.map((recipe) => ({ href: `/recipes/${recipe.slug}`, image: recipe.image, alt: recipe.imageAlt, title: recipe.title }))} empty="No remixes yet." /> : null}
            {tab === "followers" ? <People people={profile.followerList} empty="No followers yet." /> : null}
            {tab === "following" ? <People people={profile.followingList} empty="Not following anyone yet." /> : null}
          </div>
        </>
      )}

      {kitchen ? (
        <details className="mt-10 border-t border-line pt-4">
          <summary className="cursor-pointer text-sm font-semibold text-muted">Kitchen notes</summary>
          <p className="nums mt-3 text-sm text-muted">Level {kitchen.level} · {kitchen.streak} day streak · {kitchen.xp} total</p>
          <ul className="mt-3 space-y-2">
            {kitchen.badges.map((badge) => (
              <li key={badge.id} className="flex items-start gap-2 text-sm">
                <AwardIcon size={14} />
                <span>
                  <span className={badge.earned ? "font-semibold" : "text-muted"}>{badge.name}</span>
                  <span className="block text-xs text-muted">{badge.hint}</span>
                </span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}

function Stat({ href, label, value }: { href: string; label: string; value: number }) {
  return (
    <Link href={href} className="block">
      <dd className="nums font-display text-2xl leading-none">{value}</dd>
      <dt className="mt-1 text-[11px] uppercase tracking-[0.12em] text-muted">{label}</dt>
    </Link>
  );
}

function Tab({ href, active, label }: { href: string; active: boolean; label: string }) {
  return (
    <Link href={href} className={`relative py-3 text-center ${active ? "text-ink" : "text-muted"}`}>
      {label}
      {active ? <span className="absolute inset-x-4 -bottom-px h-px bg-ink" /> : null}
    </Link>
  );
}

function Grid({ items, empty }: { items: { href: string; image: string; alt: string; title: string }[]; empty: string }) {
  if (items.length === 0) return <p className="py-8 text-sm text-muted">{empty}</p>;
  return (
    <ul className="grid grid-cols-3 gap-px bg-line">
      {items.map((item) => (
        <li key={item.href} className="bg-white">
          <Link href={item.href} className="block">
            <Photo src={item.image} alt={item.alt} className="aspect-square" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

function People({ people, empty }: { people: DemoCook[]; empty: string }) {
  if (people.length === 0) return <p className="text-muted">{empty}</p>;
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {people.map((person) => (
        <li key={person.username}>
          <Link href={`/u/${person.username}`} className="flex items-center gap-3 border-b border-line py-3">
            <Avatar name={person.displayName} hue={person.hue} />
            <span>
              <span className="block font-semibold">{person.displayName}</span>
              <span className="block text-sm text-muted">@{person.username}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

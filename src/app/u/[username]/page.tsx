import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ProfileHeader } from "@/components/edit-profile";
import { DeleteAccount } from "@/components/delete-account";
import { AwardIcon, PencilIcon } from "@/components/icons";
import { Avatar, Photo } from "@/components/ui";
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
  searchParams: Promise<{ tab?: string; edit?: string }>;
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
  searchParams: Promise<{ tab?: string; edit?: string }>;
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
      <ProfileHeader
        key={profile.isSelf && query.edit === "1" ? "editing" : "profile"}
        startOpen={profile.isSelf && query.edit === "1"}
        displayName={profile.displayName}
        username={profile.username}
        bio={profile.bio}
        hue={profile.hue}
        role={profile.role}
        avatarUrl={profile.avatarUrl}
        isSelf={profile.isSelf}
        following={profile.following}
        signedIn={signedIn}
        blockedByMe={profile.blockedByMe}
      />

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
            {tab === "recipes" ? <Grid items={recipes.map((recipe) => ({ href: `/recipes/${recipe.slug}`, image: recipe.image, alt: recipe.imageAlt, title: recipe.title, video: recipe.video, editHref: profile.isSelf ? `/recipes/${recipe.slug}/edit` : undefined }))} empty="No recipes yet." /> : null}
            {tab === "remixes" ? <Grid items={remixes.map((recipe) => ({ href: `/recipes/${recipe.slug}`, image: recipe.image, alt: recipe.imageAlt, title: recipe.title, video: recipe.video, editHref: profile.isSelf ? `/recipes/${recipe.slug}/edit` : undefined }))} empty="No remixes yet." /> : null}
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
      {profile.isSelf && user && !user.isDemo ? <DeleteAccount /> : null}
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

function Grid({ items, empty }: { items: { href: string; image: string; alt: string; title: string; video?: boolean; editHref?: string }[]; empty: string }) {
  if (items.length === 0) return <p className="py-8 text-sm text-muted">{empty}</p>;
  return (
    <ul className="grid grid-cols-3 gap-px bg-line">
      {items.map((item) => (
        <li key={item.href} className="relative bg-white">
          {item.editHref ? (
            <Link href={item.editHref} aria-label={`Edit ${item.title || "recipe"}`} className="absolute right-1.5 top-1.5 z-10 grid h-8 w-8 place-items-center border border-line bg-white/95">
              <PencilIcon size={14} />
            </Link>
          ) : null}
          <Link href={item.href} className="block">
            <Photo src={item.image} alt={item.alt} video={item.video} className="aspect-square" />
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
            <Avatar name={person.displayName} hue={person.hue} src={person.avatarUrl} />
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

import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CreatorBio } from "@/components/creator-bio";
import { ProfileHeader } from "@/components/edit-profile";
import { ProfileRefresh } from "@/components/profile-refresh";
import { ProfileStats } from "@/components/profile-stats";
import { AwardIcon, BookmarkIcon, ChefHatIcon, HeartIcon, PencilIcon, RemixIcon, UtensilsIcon } from "@/components/icons";
import { Avatar, Photo } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { getProfile } from "@/lib/data";
import { looksLikeVideo } from "@/lib/media-url";
import { cookedThisLabel } from "@/lib/cook-count";
import { getKitchen } from "@/lib/progress";
import { listSaved } from "@/lib/social";
import type { DemoCook } from "@/lib/types";
import type { ReactNode } from "react";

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
  const requested = query.tab;
  const tab =
    requested === "remixes" || requested === "dishes" || requested === "followers" || requested === "following" || (requested === "saved" && profile.isSelf)
      ? requested
      : "recipes";
  const signedIn = Boolean(user);
  const saved = profile.isSelf && user && tab === "saved" ? await listSaved(user.id) : [];

  if (profile.blockedMe) {
    return (
      <ProfileRefresh>
        <div className="mx-auto max-w-lg py-10">
          <h1 className="font-display text-4xl">This profile isn&apos;t available</h1>
          <p className="mt-3 text-muted">This cook isn&apos;t available to you.</p>
        </div>
      </ProfileRefresh>
    );
  }

  const dishes = profile.posts;
  const recipes = profile.recipes.filter((recipe) => !recipe.remixed);
  const remixes = profile.recipes.filter((recipe) => recipe.remixed);

  if (!signedIn) {
    return (
      <ProfileRefresh>
        <CreatorBio
          displayName={profile.displayName}
          username={profile.username}
          bio={profile.bio}
          hue={profile.hue}
          avatarUrl={profile.avatarUrl}
          recipes={profile.recipes.filter((recipe) => recipe.image || recipe.title)}
        />
      </ProfileRefresh>
    );
  }
  const cover = profile.recipes[0] ?? null;
  const tabs = profile.isSelf
    ? [
        { id: "recipes", href: `/u/${profile.username}`, label: "Recipes", icon: <ChefHatIcon size={16} /> },
        { id: "remixes", href: `/u/${profile.username}?tab=remixes`, label: "Remixes", icon: <RemixIcon size={16} /> },
        { id: "dishes", href: `/u/${profile.username}?tab=dishes`, label: "Dishes", icon: <UtensilsIcon size={16} /> },
        { id: "saved", href: `/u/${profile.username}?tab=saved`, label: "Saved", icon: <BookmarkIcon size={16} /> },
      ]
    : [
        { id: "recipes", href: `/u/${profile.username}`, label: "Recipes", icon: <ChefHatIcon size={16} /> },
        { id: "remixes", href: `/u/${profile.username}?tab=remixes`, label: "Remixes", icon: <RemixIcon size={16} /> },
        { id: "dishes", href: `/u/${profile.username}?tab=dishes`, label: "Dishes", icon: <UtensilsIcon size={16} /> },
      ];

  return (
    <ProfileRefresh>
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
          headerUrl={profile.coverUrl}
          isSelf={profile.isSelf}
          following={profile.following}
          signedIn={signedIn}
          blockedByMe={profile.blockedByMe}
          neighborhood={profile.neighborhood}
          coverUrl={cover?.image ?? dishes[0]?.image ?? ""}
          coverVideo={cover?.video ?? false}
        />

        <ProfileStats
          key={`${profile.username}:${profile.followerCount}`}
          username={profile.username}
          recipeCount={profile.recipeCount}
          followerCount={profile.followerCount}
          followingCount={profile.followingCount}
          likeCount={profile.likeCount}
        />

        {profile.blockedByMe ? (
          <p className="mt-8 px-4 text-muted lg:px-0">You blocked {profile.displayName}. Their cooking is hidden from your feeds.</p>
        ) : (
          <>
            <nav className="mt-6 flex border-b px-1" style={{ borderColor: "var(--hairline)" }}>
              {tabs.map((item) => (
                <Tab key={item.id} href={item.href} active={tab === item.id} label={item.label} icon={item.icon} />
              ))}
            </nav>
            <div className="-mx-4 mt-px lg:mx-0">
              {tab === "dishes" ? (
                <Grid
                  items={dishes.map((post) => ({ href: `/p/${post.id}`, image: post.image, alt: post.imageAlt, title: post.notes || "A cooked plate", video: looksLikeVideo(post.image) }))}
                  emptyTitle="No plates yet"
                  emptyBody={profile.isSelf ? "Cook a recipe and the plate will live here." : `${profile.displayName} hasn't shared a cooked plate yet.`}
                />
              ) : null}
              {tab === "recipes" ? (
                <Grid
                  items={recipes.map((recipe) => ({
                    href: `/recipes/${recipe.slug}`,
                    image: recipe.image,
                    alt: recipe.imageAlt,
                    title: recipe.title,
                    video: recipe.video,
                    likes: recipe.likeCount,
                    cookCount: recipe.cookCount,
                    editHref: profile.isSelf ? `/recipes/${recipe.slug}/edit` : undefined,
                  }))}
                  emptyTitle={profile.isSelf ? "Your kitchen is waiting" : "No recipes yet"}
                  emptyBody={profile.isSelf ? "Share the first recipe from this kitchen." : `${profile.displayName} hasn't published a recipe yet.`}
                  cta={profile.isSelf ? { href: "/recipes/new", label: "Share Your First Recipe" } : undefined}
                />
              ) : null}
              {tab === "remixes" ? (
                <Grid
                  items={remixes.map((recipe) => ({
                    href: `/recipes/${recipe.slug}`,
                    image: recipe.image,
                    alt: recipe.imageAlt,
                    title: recipe.title,
                    video: recipe.video,
                    likes: recipe.likeCount,
                    editHref: profile.isSelf ? `/recipes/${recipe.slug}/edit` : undefined,
                  }))}
                  emptyTitle="No remixes yet"
                  emptyBody={profile.isSelf ? "Open a recipe you love and make it yours." : `${profile.displayName} hasn't remixed a recipe yet.`}
                />
              ) : null}
              {tab === "saved" ? (
                <Grid
                  items={saved.map((item) => ({ href: item.href, image: item.image, alt: item.title, title: item.title, video: item.video }))}
                  emptyTitle="Nothing saved yet"
                  emptyBody="Save recipes you want to cook later."
                />
              ) : null}
              {tab === "followers" ? <People people={profile.followerList} empty="No followers yet." /> : null}
              {tab === "following" ? <People people={profile.followingList} empty="Not following anyone yet." /> : null}
            </div>
          </>
        )}

        {kitchen ? (
          <details className="mx-4 mt-10 border-t pt-4 lg:mx-0" style={{ borderColor: "var(--hairline)" }}>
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
    </ProfileRefresh>
  );
}

function Tab({ href, active, label, icon }: { href: string; active: boolean; label: string; icon: ReactNode }) {
  return (
    <Link href={href} className={`relative flex flex-1 items-center justify-center gap-1.5 py-3 text-[13px] font-semibold ${active ? "text-ink" : "text-muted"}`}>
      {icon}
      {label}
      {active ? <span className="absolute inset-x-4 bottom-0 h-0.5 rounded-full bg-terra" /> : null}
    </Link>
  );
}

function Grid({
  items,
  emptyTitle,
  emptyBody,
  cta,
}: {
  items: { href: string; image: string; alt: string; title: string; video?: boolean; likes?: number; cookCount?: number; editHref?: string }[];
  emptyTitle: string;
  emptyBody: string;
  cta?: { href: string; label: string };
}) {
  if (items.length === 0) {
    return (
      <div className="px-6 py-16 text-center">
        <p className="font-display text-3xl tracking-[-0.03em]">{emptyTitle}</p>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-muted">{emptyBody}</p>
        {cta ? (
          <Link href={cta.href} className="btn btn-primary mt-6 inline-flex">
            {cta.label}
          </Link>
        ) : null}
      </div>
    );
  }
  return (
    <ul className="grid grid-cols-3 gap-0">
      {items.map((item) => {
        const video = Boolean(item.video) || looksLikeVideo(item.image);
        return (
          <li key={item.href} className="relative min-w-0 bg-chip">
            {item.editHref ? (
              <Link href={item.editHref} aria-label={`Edit ${item.title || "recipe"}`} className="absolute right-1.5 top-1.5 z-10 grid h-8 w-8 place-items-center rounded-full bg-paper/90 text-ink">
                <PencilIcon size={14} />
              </Link>
            ) : null}
            <Link href={item.href} aria-label={item.title || "Recipe"} className="block">
              <Photo src={item.image} alt={item.alt} video={video} className="aspect-[3/4] w-full" />
              {typeof item.cookCount === "number" ? (
                <span className="pointer-events-none absolute bottom-2 left-2 right-2 truncate rounded-full bg-black/45 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                  {cookedThisLabel(item.cookCount)}
                </span>
              ) : typeof item.likes === "number" ? (
                <span className="pointer-events-none absolute bottom-2 left-2 inline-flex items-center gap-0.5 rounded-full bg-black/45 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                  <HeartIcon size={11} />
                  <span className="nums">{item.likes}</span>
                </span>
              ) : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function People({ people, empty }: { people: DemoCook[]; empty: string }) {
  if (people.length === 0) return <p className="px-4 py-8 text-muted">{empty}</p>;
  return (
    <ul className="grid gap-1 px-4 sm:grid-cols-2 lg:px-0">
      {people.map((person) => (
        <li key={person.username}>
          <Link href={`/u/${person.username}`} className="flex items-center gap-3 rounded-[18px] px-2 py-3">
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

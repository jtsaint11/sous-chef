import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BlockButton, FollowButton } from "@/components/engage";
import { AwardIcon, FlameIcon } from "@/components/icons";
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
  const tab = query.tab === "cooked" || query.tab === "followers" || query.tab === "following" ? query.tab : "recipes";
  const signedIn = Boolean(user);

  if (profile.blockedMe) {
    return (
      <div className="mx-auto max-w-lg py-10">
        <h1 className="font-display text-4xl">This profile isn&apos;t available</h1>
        <p className="mt-3 text-muted">This cook isn&apos;t available to you.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <Avatar name={profile.displayName} hue={profile.hue} size={84} />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-4xl">{profile.displayName}</h1>
              <Badge role={profile.role} />
            </div>
            <p className="text-muted">@{profile.username}</p>
            {profile.bio ? <p className="mt-3 max-w-xl leading-relaxed">{profile.bio}</p> : null}
          </div>
        </div>
        {profile.isSelf ? (
          <div className="flex gap-2">
            <Link href="/cookbook" className="btn btn-ghost">Cookbook</Link>
            <Link href="/recipes/new" className="btn btn-primary">New recipe</Link>
          </div>
        ) : (
          <div className="flex flex-col items-start gap-2">
            {profile.blockedByMe ? null : <FollowButton username={profile.username} following={profile.following} signedIn={signedIn} />}
            <BlockButton username={profile.username} blocked={profile.blockedByMe} signedIn={signedIn} />
          </div>
        )}
      </div>

      {kitchen ? (
        <section className="mt-6 rounded-3xl border border-line bg-white p-4">
          <div className="flex items-end justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted">Kitchen</p>
              <p className="font-display text-3xl">Level {kitchen.level}</p>
            </div>
            <p className="inline-flex items-center gap-1 rounded-full bg-[#FFF4DE] px-3 py-1 text-sm font-bold text-[#8A5A00]"><FlameIcon size={14} /> {kitchen.streak}d streak</p>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-chip">
            <div className="h-full rounded-full bg-terra" style={{ width: `${kitchen.into}%` }} />
          </div>
          <p className="mt-1 text-xs text-muted">{kitchen.into}/100 XP to the next level · {kitchen.xp} XP total</p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            {kitchen.badges.map((badge) => (
              <div key={badge.id} className={`rounded-2xl px-3 py-2 ${badge.earned ? "bg-[#1A1715] text-white" : "bg-chip text-muted"}`}>
                <p className="flex items-center gap-1 text-sm font-semibold"><AwardIcon size={14} /> {badge.name}</p>
                <p className="text-xs opacity-80">{badge.hint}</p>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Recipes" value={profile.recipeCount} />
        <Stat label="Cooked" value={profile.cookedCount} />
        <Stat label="Followers" value={profile.followers} />
        <Stat label="Following" value={profile.followingCount} />
      </dl>

      {profile.blockedByMe ? (
        <p className="mt-8 rounded-3xl bg-paper p-5 text-muted">You blocked {profile.displayName}. Their cooking is hidden from your feeds.</p>
      ) : (
        <>
          <nav className="mt-8 grid grid-cols-4 gap-1">
            <Tab href={`/u/${profile.username}`} active={tab === "recipes"} label="Recipes" />
            <Tab href={`/u/${profile.username}?tab=cooked`} active={tab === "cooked"} label="Cooked" />
            <Tab href={`/u/${profile.username}?tab=followers`} active={tab === "followers"} label="Followers" />
            <Tab href={`/u/${profile.username}?tab=following`} active={tab === "following"} label="Following" />
          </nav>
          <div className="mt-5">
            {tab === "recipes" ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {profile.recipes.length === 0 ? <p className="text-muted">No recipes yet.</p> : null}
                {profile.recipes.map((recipe) => (
                  <Link key={recipe.id} href={`/recipes/${recipe.slug}`} className="card">
                    <Photo src={recipe.image} alt={recipe.imageAlt} className="aspect-[16/10]" />
                    <div className="p-4">
                      {recipe.remixed ? <p className="text-xs font-semibold uppercase tracking-wide text-olive">Remix</p> : null}
                      <h2 className="font-display text-2xl">{recipe.title}</h2>
                    </div>
                  </Link>
                ))}
              </div>
            ) : null}
            {tab === "cooked" ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {profile.posts.length === 0 ? <p className="text-muted">No plates yet.</p> : null}
                {profile.posts.map((post) => (
                  <Link key={post.id} href={`/p/${post.id}`} className="card">
                    <Photo src={post.image} alt={post.imageAlt} className="aspect-[4/3]" />
                    <div className="p-4">
                      <p className="text-sm text-muted">{ago(post.createdAt)}</p>
                      {post.notes ? <p className="mt-1 line-clamp-2">{post.notes}</p> : null}
                    </div>
                  </Link>
                ))}
              </div>
            ) : null}
            {tab === "followers" ? <People people={profile.followerList} empty="No followers yet." /> : null}
            {tab === "following" ? <People people={profile.followingList} empty="Not following anyone yet." /> : null}
          </div>
        </>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-3xl bg-paper px-4 py-3">
      <dt className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</dt>
      <dd className="font-display text-3xl">{value}</dd>
    </div>
  );
}

function Tab({ href, active, label }: { href: string; active: boolean; label: string }) {
  return (
    <Link href={href} className={`rounded-full px-1 py-2 text-center text-xs font-semibold sm:text-sm ${active ? "bg-ink text-paper" : "bg-paper text-muted"}`}>
      {label}
    </Link>
  );
}

function People({ people, empty }: { people: DemoCook[]; empty: string }) {
  if (people.length === 0) return <p className="text-muted">{empty}</p>;
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {people.map((person) => (
        <li key={person.username}>
          <Link href={`/u/${person.username}`} className="flex items-center gap-3 rounded-3xl bg-paper p-3">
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

"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export function ProfileStats({
  username,
  recipeCount,
  followerCount,
  followingCount,
  likeCount,
}: {
  username: string;
  recipeCount: number;
  followerCount: number;
  followingCount: number;
  likeCount: number;
}) {
  const [followers, setFollowers] = useState(followerCount);

  useEffect(() => {
    function onFollow(event: Event) {
      const detail = (event as CustomEvent<{ username: string; following: boolean }>).detail;
      if (!detail || detail.username !== username) return;
      setFollowers((count) => Math.max(0, count + (detail.following ? 1 : -1)));
    }
    window.addEventListener("chef-follow", onFollow);
    return () => window.removeEventListener("chef-follow", onFollow);
  }, [username]);

  return (
    <dl className="mx-4 mt-5 grid grid-cols-4 rounded-[22px] bg-paper px-1 py-4 text-center lg:mx-0">
      <Stat href={`/u/${username}?tab=recipes`} label="Recipes" value={recipeCount} />
      <Stat href={`/u/${username}/follows?list=followers`} label="Followers" value={followers} divided />
      <Stat href={`/u/${username}/follows?list=following`} label="Following" value={followingCount} divided />
      <Stat href={`/u/${username}?tab=recipes`} label="Likes" value={likeCount} divided />
    </dl>
  );
}

function Stat({ href, label, value, divided = false }: { href: string; label: string; value: number; divided?: boolean }) {
  return (
    <Link href={href} className={`px-1 ${divided ? "border-l" : ""}`} style={divided ? { borderColor: "var(--hairline)" } : undefined}>
      <dd className="nums font-display text-[1.65rem] leading-none tracking-[-0.03em]">{value}</dd>
      <dt className="mt-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">{label}</dt>
    </Link>
  );
}

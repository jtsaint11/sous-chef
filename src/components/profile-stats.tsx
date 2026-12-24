"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export function ProfileStats({
  username,
  postCount,
  followerCount,
  followingCount,
}: {
  username: string;
  postCount: number;
  followerCount: number;
  followingCount: number;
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
    <dl className="grid grid-cols-3 border-y border-line py-4 text-center">
      <Stat href={`/u/${username}?tab=recipes`} label="Posts" value={postCount} />
      <Stat href={`/u/${username}/follows?list=followers`} label="Followers" value={followers} />
      <Stat href={`/u/${username}/follows?list=following`} label="Following" value={followingCount} />
    </dl>
  );
}

function Stat({ href, label, value }: { href: string; label: string; value: number }) {
  return (
    <Link href={href} className="px-2">
      <dd className="nums font-display text-2xl leading-none">{value}</dd>
      <dt className="mt-1 text-xs font-semibold uppercase tracking-[0.14em] text-muted">{label}</dt>
    </Link>
  );
}

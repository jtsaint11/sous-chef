import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FollowList } from "@/components/follow-list";
import { getCurrentUser } from "@/lib/auth";
import { getProfile } from "@/lib/data";

export const metadata = { title: "Follows" };

export default function Page({
  params,
  searchParams,
}: {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ list?: string }>;
}) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse bg-chip" />}>
      <Follows params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Follows({
  params,
  searchParams,
}: {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ list?: string }>;
}) {
  const [{ username }, query] = await Promise.all([params, searchParams]);
  if (!/^[a-z0-9_]{3,20}$/.test(username)) notFound();
  const user = await getCurrentUser();
  const profile = await getProfile(username, user);
  if (!profile || profile.blockedMe) notFound();
  const list = query.list === "following" ? "following" : "followers";
  return (
    <div className="mx-auto max-w-[640px]">
      <Link href={`/u/${profile.username}`} className="text-sm font-semibold text-muted">
        Back to profile
      </Link>
      <h1 className="mt-3 font-display text-4xl">{profile.displayName}</h1>
      <p className="mt-1 text-sm text-muted">@{profile.username}</p>
      <div className="mt-4">
        <FollowList username={profile.username} initialList={list} signedIn={Boolean(user)} />
      </div>
    </div>
  );
}

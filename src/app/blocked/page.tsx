import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { BlockButton } from "@/components/engage";
import { Avatar, Badge } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { getBlocked } from "@/lib/data";

export const metadata = { title: "Blocked" };

export default function Page() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-[1.75rem] bg-chip" />}>
      <Blocked />
    </Suspense>
  );
}

async function Blocked() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in?next=/blocked");
  const people = await getBlocked(user.id);
  return (
    <div className="mx-auto max-w-xl">
      <h1 className="font-display text-5xl">Blocked cooks</h1>
      <p className="mt-2 text-muted">Their recipes and plates stay out of your feed until you unblock them.</p>
      {people.length === 0 ? <p className="mt-8 text-muted">You haven&apos;t blocked anyone.</p> : null}
      <ul className="mt-6 space-y-3">
        {people.map((person) => (
          <li key={person.username} className="flex items-center justify-between gap-3 rounded-3xl bg-paper p-3">
            <Link href={`/u/${person.username}`} className="flex min-w-0 items-center gap-3">
              <Avatar name={person.displayName} hue={person.hue} src={person.avatarUrl} />
              <span className="min-w-0">
                <span className="flex items-center gap-2">
                  <span className="truncate font-semibold">{person.displayName}</span>
                  <Badge role={person.role} />
                </span>
                <span className="block truncate text-sm text-muted">@{person.username}</span>
              </span>
            </Link>
            <BlockButton username={person.username} blocked signedIn />
          </li>
        ))}
      </ul>
    </div>
  );
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { NewMessage } from "@/components/messages";
import { Avatar } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { ago } from "@/lib/format";
import { listThreads } from "@/lib/social";

export const metadata = { title: "Messages" };

export default function Page({ searchParams }: { searchParams: Promise<{ to?: string }> }) {
  return (
    <Suspense fallback={<div className="skeleton h-96" />}>
      <Inbox searchParams={searchParams} />
    </Suspense>
  );
}

async function Inbox({ searchParams }: { searchParams: Promise<{ to?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in?next=/messages");
  const { to } = await searchParams;
  const threads = await listThreads(user.id);
  return (
    <div className="mx-auto max-w-[560px] pb-2 pt-6 sm:pt-8">
      <div className="flex items-center justify-between gap-3 border-b border-line pb-4">
        <h1 className="font-display text-4xl tracking-[-0.03em]">Messages</h1>
        <NewMessage initialUsername={to} />
      </div>
      {threads.length === 0 ? <p className="mt-6 text-sm text-muted">No conversations yet. Start one with a cook.</p> : null}
      <ul className="divide-y divide-line">
        {threads.map((thread) => (
          <li key={thread.id}>
            <Link href={`/messages/${thread.id}`} className="flex items-center gap-3 px-3 py-3">
              <Avatar name={thread.displayName} hue={thread.hue} size={44} src={thread.avatarUrl} />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate font-semibold">{thread.displayName}</span>
                  <span className="nums shrink-0 text-xs text-muted">{ago(thread.createdAt)}</span>
                </span>
                <span className="mt-0.5 flex items-center gap-2">
                  {thread.unread ? <span className="h-2 w-2 shrink-0 rounded-full bg-terra" /> : null}
                  <span className="truncate text-sm text-muted">{thread.snippet || "Shared a recipe"}</span>
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

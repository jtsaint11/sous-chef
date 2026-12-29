import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { BackLink } from "@/components/back-link";
import { Chat, ThreadIntro } from "@/components/messages";
import { Avatar } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { ENABLE_MESSAGES } from "@/lib/flags";
import { getThread } from "@/lib/social";

export const metadata = { title: "Message" };

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<div className="skeleton h-96" />}>
      <Thread params={params} />
    </Suspense>
  );
}

async function Thread({ params }: { params: Promise<{ id: string }> }) {
  if (!ENABLE_MESSAGES) redirect("/");
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in?next=/messages");
  const { id } = await params;
  if (id === "new") redirect("/messages");
  const thread = await getThread(user.id, id);
  if (!thread) notFound();
  return (
    <div className="mx-auto flex h-[calc(100dvh-11.5rem)] max-w-[560px] flex-col lg:h-[calc(100dvh-7rem)]">
      <div className="flex shrink-0 items-center gap-3 border-b border-line pb-3">
        <BackLink href="/messages" label="Messages" />
        <Link href={`/u/${thread.username}`} className="flex min-w-0 items-center gap-2">
          <Avatar name={thread.displayName} hue={thread.hue} size={36} src={thread.avatarUrl} />
          <span className="min-w-0">
            <span className="block truncate font-semibold">{thread.displayName}</span>
            <span className="block truncate text-xs text-muted">@{thread.username}</span>
          </span>
        </Link>
      </div>
      <Chat
        conversationId={thread.id}
        username={thread.username}
        initial={thread.messages}
        intro={
          <ThreadIntro
            username={thread.username}
            displayName={thread.displayName}
            hue={thread.hue}
            avatarUrl={thread.avatarUrl}
            bio={thread.bio}
            profileHref={`/u/${thread.username}`}
          />
        }
      />
    </div>
  );
}

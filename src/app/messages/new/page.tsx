import { redirect } from "next/navigation";
import { Suspense } from "react";
import { BackLink } from "@/components/back-link";
import { Chat, ThreadIntro } from "@/components/messages";
import { Avatar } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { ENABLE_MESSAGES } from "@/lib/flags";
import { findConversation, getMessagePerson } from "@/lib/social";
import Link from "next/link";

export const metadata = { title: "New message" };

export default function Page({ searchParams }: { searchParams: Promise<{ to?: string }> }) {
  return (
    <Suspense fallback={<div className="skeleton h-96" />}>
      <Draft searchParams={searchParams} />
    </Suspense>
  );
}

async function Draft({ searchParams }: { searchParams: Promise<{ to?: string }> }) {
  if (!ENABLE_MESSAGES) redirect("/");
  const user = await getCurrentUser();
  const { to } = await searchParams;
  const username = to && /^[a-z0-9_]{3,20}$/.test(to) ? to : "";
  if (!user) redirect(`/sign-in?next=${encodeURIComponent(username ? `/messages/new?to=${username}` : "/messages")}`);
  if (!username) redirect("/messages");
  const person = await getMessagePerson(username);
  if (!person || person.username === user.username) redirect("/messages");
  const existing = await findConversation(user.id, username);
  if (existing) redirect(`/messages/${existing}`);
  return (
    <div className="mx-auto flex h-[calc(100dvh-11.5rem)] max-w-[560px] flex-col lg:h-[calc(100dvh-7rem)]">
      <div className="flex shrink-0 items-center gap-3 border-b border-line pb-3">
        <BackLink href="/messages" label="Messages" />
        <Link href={`/u/${person.username}`} className="flex min-w-0 items-center gap-2">
          <Avatar name={person.displayName} hue={person.hue} size={36} src={person.avatarUrl} />
          <span className="min-w-0">
            <span className="block truncate font-semibold">{person.displayName}</span>
            <span className="block truncate text-xs text-muted">@{person.username}</span>
          </span>
        </Link>
      </div>
      <Chat
        conversationId=""
        username={person.username}
        initial={[]}
        intro={
          <ThreadIntro
            username={person.username}
            displayName={person.displayName}
            hue={person.hue}
            avatarUrl={person.avatarUrl}
            bio={person.bio}
            profileHref={`/u/${person.username}`}
          />
        }
      />
    </div>
  );
}

import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { BackLink } from "@/components/back-link";
import { Chat } from "@/components/messages";
import { Avatar } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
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
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in?next=/messages");
  const { id } = await params;
  const thread = await getThread(user.id, id);
  if (!thread) notFound();
  return (
    <div className="mx-auto flex max-w-[560px] flex-col pb-2">
      <div className="flex items-center gap-3 border-b border-line pb-3">
        <BackLink href="/messages" label="Messages" />
        <Avatar name={thread.displayName} hue={thread.hue} size={36} src={thread.avatarUrl} />
        <Link href={`/u/${thread.username}`} className="font-semibold">{thread.displayName}</Link>
      </div>
      <Chat conversationId={thread.id} username={thread.username} initial={thread.messages} />
    </div>
  );
}

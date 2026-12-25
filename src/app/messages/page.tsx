import { redirect } from "next/navigation";
import { Suspense } from "react";
import { MessagesInbox } from "@/components/messages";
import { getCurrentUser } from "@/lib/auth";
import { listMessagePeople, listThreads } from "@/lib/social";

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
  const [threads, people] = await Promise.all([listThreads(user.id), listMessagePeople(user.id)]);
  return <MessagesInbox threads={threads} people={people.people} source={people.source} initialUsername={to} />;
}

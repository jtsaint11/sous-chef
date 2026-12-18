import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { MarkRead } from "@/components/engage";
import { Avatar } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { getNotifications } from "@/lib/data";
import { ago } from "@/lib/format";

export const metadata = { title: "Notifications" };

export default function Page() {
  return (
    <Suspense fallback={<div className="h-80 animate-pulse rounded-[1.75rem] bg-chip" />}>
      <Inbox />
    </Suspense>
  );
}

async function Inbox() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in?next=/notifications");
  const items = await getNotifications(user.id);
  const unread = items.some((item) => !item.read);
  return (
    <div className="mx-auto max-w-2xl">
      <MarkRead unread={unread} />
      <h1 className="font-display text-5xl">Notifications</h1>
      <p className="mt-2 text-muted">Follows, likes, comments, cooks of your recipes, and remixes.</p>
      {items.length === 0 ? <p className="mt-8 text-muted">Nothing yet. Cook something worth a ping.</p> : null}
      <ul className="mt-6 space-y-2">
        {items.map((item) => (
          <li key={item.id}>
            <Link href={item.href} className={`flex items-start gap-3 rounded-3xl px-4 py-3 ${item.read ? "bg-paper" : "bg-chip"}`}>
              {item.username && item.hue != null ? <Avatar name={item.username} hue={item.hue} size={36} src={item.avatarUrl ?? ""} /> : <span className="h-9 w-9 shrink-0 rounded-full bg-line" />}
              <span>
                <span className="block leading-snug">{item.message}</span>
                <time className="text-sm text-muted" dateTime={item.createdAt}>
                  {ago(item.createdAt)}
                </time>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

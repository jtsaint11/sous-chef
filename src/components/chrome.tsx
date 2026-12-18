"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { BellIcon, BookmarkIcon, CloseIcon, FlameIcon, HomeIcon, MessageIcon, PlusIcon, SearchIcon, Wordmark } from "@/components/icons";
import { postJson } from "@/lib/client";
import { tap } from "@/lib/haptics";
import type { DemoCook, Kitchen, Rail, SessionUser } from "@/lib/types";
import { RewardHost } from "./reward";
import { Avatar, Badge } from "./ui";

export function SiteChrome({
  user,
  demos,
  unread,
  messages,
  kitchen,
  rail,
  suggested,
  children,
}: {
  user: SessionUser | null;
  demos: DemoCook[];
  unread: number;
  messages: number;
  kitchen: Kitchen | null;
  rail: Rail;
  suggested: DemoCook[];
  children: ReactNode;
}) {
  const path = usePathname();
  const profile = user ? `/u/${user.username}` : "/sign-in";
  const streak = kitchen?.streak ?? 0;
  const [lifted, setLifted] = useState(false);
  return (
    <div className="md:grid md:grid-cols-[220px_minmax(0,1fr)] xl:grid-cols-[220px_minmax(0,600px)_300px] xl:justify-center">
      <aside className="sticky top-0 hidden h-screen flex-col border-r border-line bg-white/80 px-4 py-6 shadow-[8px_0_30px_rgba(70,40,20,0.03)] backdrop-blur-md md:flex">
        <Link href="/" aria-label="Sous Chef">
          <Wordmark />
        </Link>
        <nav className="mt-8 grid gap-1 text-[15px] font-semibold">
          <RailLink href="/" active={path === "/"}>Feed</RailLink>
          <RailLink href="/explore" active={path.startsWith("/explore")}>Explore</RailLink>
          <RailLink href="/new" active={path === "/new"}>Create</RailLink>
          <RailLink href="/cookbook" active={path.startsWith("/cookbook")}>Cookbook</RailLink>
          <RailLink href="/messages" active={path.startsWith("/messages")}>Messages {messages ? <span className="nums ml-auto rounded-full bg-ink px-2 py-0.5 text-xs text-white">{messages}</span> : null}</RailLink>
          <RailLink href="/challenge" active={path.startsWith("/challenge")}>Citrus Week</RailLink>
          <RailLink href={profile} active={path.startsWith("/u/") && path.endsWith(user?.username ?? "/missing")}>Profile</RailLink>
          <RailLink href="/notifications" active={path.startsWith("/notifications")}>
            Alerts {unread ? <span className="ml-auto rounded-full bg-terra px-2 py-0.5 text-xs text-white">{unread}</span> : null}
          </RailLink>
        </nav>
        <div className="mt-auto">
          <AccountButton user={user} demos={demos} streak={streak} />
        </div>
      </aside>

      <div className="flex h-[calc(100dvh-5.25rem-env(safe-area-inset-bottom))] min-w-0 flex-col md:block md:h-auto">
        <header className={`z-40 flex h-14 shrink-0 items-center justify-between border-b bg-[#FAF8F5]/80 px-4 backdrop-blur-md md:hidden ${lifted ? "border-line shadow-[0_8px_24px_rgba(26,23,21,0.06)]" : "border-transparent"}`}>
          <Link href="/" aria-label="Sous Chef">
            <Wordmark className="[&_span]:text-xl" />
          </Link>
          <div className="flex items-center gap-2">
            {user ? (
              <Link href={profile} className="inline-flex items-center gap-1 rounded-full bg-[#FFF4DE] px-2.5 py-1 text-xs font-bold text-[#8A5A00]">
                <FlameIcon size={14} /> {streak}d
              </Link>
            ) : null}
            <Link href="/messages" className="relative grid h-9 w-9 place-items-center" aria-label="Messages" onClick={() => tap(8)}>
              <MessageIcon size={20} />
              {messages ? <span className="nums absolute right-0.5 top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-ink px-1 text-[10px] font-bold text-white">{messages > 9 ? "9+" : messages}</span> : null}
            </Link>
            <Link href="/notifications" className="relative grid h-9 w-9 place-items-center" aria-label="Notifications">
              <BellIcon size={20} />
              {unread ? <span className="absolute right-0.5 top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-terra px-1 text-[10px] font-bold text-white shadow-[0_0_10px_#E04F2E]">{unread > 9 ? "9+" : unread}</span> : null}
            </Link>
            <AccountButton user={user} demos={demos} streak={streak} compact />
          </div>
        </header>
        <div className={`min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-4 pb-6 md:overflow-visible md:py-6 md:pb-10 xl:px-6 ${path === "/" ? "snap-y snap-proximity" : ""}`} onScroll={(event) => setLifted(event.currentTarget.scrollTop > 4)}>{children}</div>
      </div>

      <aside className="sticky top-0 hidden h-screen overflow-auto border-l border-line bg-white px-4 py-6 xl:block">
        <RightRail rail={rail} suggested={suggested} />
        <p className="mt-8 text-xs leading-relaxed text-muted">Food photography from Unsplash. The cooks are fictional.</p>
      </aside>

      <nav className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 md:hidden">
        <div className="relative grid h-16 grid-cols-5 items-center rounded-full border border-white/80 bg-[#FAF8F5]/80 shadow-[0_12px_40px_rgba(70,40,20,0.14)] backdrop-blur-md">
          <Tab href="/" label="Feed" active={path === "/"}><HomeIcon size={22} /></Tab>
          <Tab href="/explore" label="Explore" active={path.startsWith("/explore")}><SearchIcon size={22} /></Tab>
          <span aria-hidden />
          <Tab href="/cookbook" label="Cookbook" active={path.startsWith("/cookbook")}><BookmarkIcon size={22} /></Tab>
          <Tab href={profile} label="Profile" active={Boolean(user) && path === profile}>
            {user ? <Avatar name={user.displayName} hue={user.hue} size={22} /> : <span className="h-5 w-5 rounded-full bg-line" />}
          </Tab>
          <Link href="/new" className="absolute left-1/2 top-1/2 grid h-14 w-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-terra text-white shadow-[0_10px_24px_rgba(224,79,46,0.45)]" aria-label="Create">
            <PlusIcon size={26} />
          </Link>
        </div>
      </nav>
      <RewardHost />
    </div>
  );
}

function Tab({ href, label, active, children }: { href: string; label: string; active: boolean; children: ReactNode }) {
  return (
    <Link href={href} onClick={() => tap(8)} className={`grid h-full justify-items-center gap-0.5 self-stretch pt-2 text-[10px] font-semibold ${active ? "text-terra" : "text-muted"}`}>
      <span className={`grid h-7 w-10 place-items-center rounded-full ${active ? "bg-[#FDE7DC]" : ""}`}>{children}</span>
      {label}
    </Link>
  );
}

function RailLink({ href, active, children }: { href: string; active: boolean; children: ReactNode }) {
  return (
    <Link href={href} className={`flex items-center rounded-2xl px-3 py-2.5 ${active ? "bg-chip text-ink" : "text-muted hover:bg-chip"}`}>
      {children}
    </Link>
  );
}

function AccountButton({ user, demos, streak, compact }: { user: SessionUser | null; demos: DemoCook[]; streak: number; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={compact ? "" : "flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left hover:bg-chip"} onClick={() => setOpen(true)} aria-label="Account">
        <Avatar name={user?.displayName ?? "Guest"} hue={user?.hue ?? 24} size={compact ? 32 : 40} />
        {compact ? null : (
          <span className="min-w-0">
            <span className="block truncate font-semibold">{user ? user.displayName : "Step in"}</span>
            <span className="flex items-center gap-1 text-xs text-muted">{user ? <><FlameIcon size={12} /> {streak} day streak</> : "Switch a demo cook"}</span>
          </span>
        )}
      </button>
      {open
        ? createPortal(
        <div className="fixed inset-0 z-50 bg-black/40" onClick={() => setOpen(false)}>
          <div
            className="absolute inset-x-0 bottom-0 max-h-[80vh] overflow-auto rounded-t-3xl bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl md:inset-auto md:bottom-6 md:left-6 md:w-[22rem] md:rounded-3xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <p className="font-display text-2xl">Switch demo account</p>
              <button type="button" className="grid h-9 w-9 place-items-center" onClick={() => setOpen(false)} aria-label="Close">
                <CloseIcon size={18} />
              </button>
            </div>
            {user ? (
              <div className="mb-3 flex items-center justify-between rounded-2xl bg-chip p-3">
                <span className="font-semibold">@{user.username}</span>
                <SignOut />
              </div>
            ) : (
              <div className="mb-3 flex gap-2">
                <Link href="/sign-in" className="btn btn-ghost flex-1">Sign in</Link>
                <Link href="/sign-up" className="btn btn-primary flex-1">Join</Link>
              </div>
            )}
            <div className="grid gap-1">
              {demos.map((demo) => (
                <SwitchCard key={demo.username} demo={demo} active={user?.username === demo.username} />
              ))}
            </div>
          </div>
        </div>,
        document.body,
      )
        : null}
    </>
  );
}

function RightRail({ rail, suggested }: { rail: Rail; suggested: DemoCook[] }) {
  const max = Math.max(1, ...rail.podium.map((item) => item.votes));
  return (
    <div className="space-y-6">
      <section>
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-2xl">Live podium</h2>
          <Countdown endsAt={rail.endsAt} />
        </div>
        <ol className="mt-3 space-y-2">
          {rail.podium.map((item, index) => (
            <li key={item.href}>
              <Link href={item.href} className="flex items-center gap-2">
                <span className={`grid h-6 w-6 place-items-center rounded-full text-xs font-bold text-white ${index === 0 ? "bg-[#F59E0B]" : index === 1 ? "bg-[#C0C0C0]" : "bg-[#CD7F32]"}`}>{index + 1}</span>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.image} alt="" className="h-12 w-12 rounded-xl object-cover" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{item.title}</span>
                  <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-chip">
                    <span className="block h-full rounded-full bg-terra" style={{ width: `${Math.max(8, (item.votes / max) * 100)}%` }} />
                  </span>
                </span>
                <span className="text-xs font-bold">{item.votes}</span>
              </Link>
            </li>
          ))}
        </ol>
        <Link href="/challenge" className="mt-3 inline-block text-sm font-semibold text-terra">Open the showdown</Link>
      </section>
      <section>
        <h2 className="font-display text-2xl">Trending remixes</h2>
        <div className="mt-3 space-y-2">
          {rail.remixes.map((item) => (
            <Link key={item.slug} href={`/recipes/${item.slug}`} className="flex items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.image} alt="" className="h-12 w-12 rounded-xl object-cover" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">{item.title}</span>
                <span className="text-xs text-muted">@{item.username}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>
      <section>
        <h2 className="font-display text-2xl">Cooks to follow</h2>
        {suggested.length === 0 ? <p className="mt-2 text-sm text-muted">You&apos;re already following this table.</p> : null}
        <div className="mt-3 space-y-2">
          {suggested.slice(0, 4).map((cook) => (
            <Link key={cook.username} href={`/u/${cook.username}`} className="flex items-center gap-2">
              <Avatar name={cook.displayName} hue={cook.hue} size={36} />
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">{cook.displayName}</span>
                <span className="text-xs text-muted">@{cook.username}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

function Countdown({ endsAt }: { endsAt: string | null }) {
  const [label, setLabel] = useState("Live");
  useEffect(() => {
    if (!endsAt) return;
    function tick() {
      const left = new Date(endsAt as string).getTime() - Date.now();
      if (left <= 0) {
        setLabel("Closed");
        return;
      }
      const days = Math.floor(left / 86_400_000);
      const hours = Math.floor((left % 86_400_000) / 3_600_000);
      setLabel(days > 0 ? `${days}d ${hours}h` : `${hours}h`);
    }
    tick();
    const id = window.setInterval(tick, 30_000);
    return () => window.clearInterval(id);
  }, [endsAt]);
  return <span className="text-xs font-bold text-[#8A5A00]">{label}</span>;
}

export function DemoGrid({ demos }: { demos: DemoCook[] }) {
  return (
    <div className="no-scrollbar flex flex-nowrap gap-2 overflow-x-auto">
      {demos.map((demo) => (
        <div key={demo.username} className="w-56 shrink-0 rounded-2xl bg-white">
          <SwitchCard demo={demo} active={false} />
        </div>
      ))}
    </div>
  );
}

function SwitchCard({ demo, active }: { demo: DemoCook; active: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <button
      type="button"
      disabled={busy || active}
      className="flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left hover:bg-chip disabled:opacity-70"
      onClick={async () => {
        setBusy(true);
        setError("");
        try {
          await postJson("/api/auth/switch", { username: demo.username });
          router.refresh();
          window.location.reload();
        } catch (err) {
          setError(err instanceof Error ? err.message : "Couldn't switch.");
          setBusy(false);
        }
      }}
    >
      <Avatar name={demo.displayName} hue={demo.hue} size={40} />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 font-semibold">
          {demo.displayName}
          <Badge role={demo.role} />
        </span>
        <span className="block truncate text-xs text-muted">@{demo.username}</span>
        {error ? <span className="text-xs text-terra">{error}</span> : null}
      </span>
      <span className="text-xs font-bold text-terra">{active ? "In" : busy ? "…" : "Enter"}</span>
    </button>
  );
}

function SignOut() {
  const router = useRouter();
  return (
    <button
      type="button"
      className="text-sm font-semibold text-muted"
      onClick={async () => {
        await postJson("/api/auth/sign-out", {});
        router.push("/");
        router.refresh();
      }}
    >
      Sign out
    </button>
  );
}

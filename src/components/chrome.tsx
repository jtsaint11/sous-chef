"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  BellIcon,
  CloseIcon,
  CookbookIcon,
  GroceryIcon,
  HomeIcon,
  MenuIcon,
  MessageIcon,
  PlusIcon,
  SearchIcon,
  Wordmark,
} from "@/components/icons";
import { postJson } from "@/lib/client";
import { tap } from "@/lib/haptics";
import type { DemoCook, Kitchen, Rail, SessionUser } from "@/lib/types";
import { RewardHost } from "./reward";
import { AppearanceToggle } from "./appearance";
import { Avatar } from "./ui";
import { ENABLE_MESSAGES } from "@/lib/flags";
import { NavIndicator } from "./nav-indicator";
import { SectionStage } from "./section-stage";
import { mainSection } from "@/lib/sections";

export function SiteChrome({
  user,
  demos,
  unread,
  messages,
  kitchen: _kitchen,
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
  void _kitchen;
  const path = usePathname();
  const params = useSearchParams();
  const router = useRouter();
  const [menuPath, setMenuPath] = useState<string | null>(null);
  function onHomeClick(event: { preventDefault: () => void }) {
    if (path !== "/") return;
    document.querySelector<HTMLElement>("[data-feed-scroll]")?.scrollTo({ top: 0, behavior: "smooth" });
    window.scrollTo({ top: 0, behavior: "smooth" });
    router.refresh();
    if (params.get("feed") !== "following") event.preventDefault();
  }
  useEffect(() => {
    if (user && user.onboardingCompleted === false && path !== "/onboarding") router.replace("/onboarding");
  }, [path, router, user]);
  const menu = menuPath === path;
  const profile = user ? `/u/${user.username}` : "/sign-in";
  const following = path === "/" && params.get("feed") === "following";
  const followingHref = user ? "/?feed=following" : "/sign-in?next=%2F%3Ffeed%3Dfollowing";
  const section = mainSection(path, user ? profile : null);
  const discoveryActive = section === "discovery";
  if (path === "/sign-in" || path === "/sign-up" || path === "/login" || path === "/signup" || path === "/onboarding") return <>{children}</>;
  return (
    <div className="lg:grid lg:grid-cols-[188px_minmax(0,1fr)] xl:mx-auto xl:max-w-[1120px] xl:grid-cols-[188px_560px_272px]">
      <aside className="sticky top-0 hidden h-screen flex-col border-r border-line bg-bg px-3 py-6 lg:flex">
        <Link href="/" aria-label="passata" className="px-2" onClick={onHomeClick}>
          <Wordmark />
        </Link>
        <NavIndicator activeKey={path.startsWith("/grocery") ? "grocery" : (section ?? "")} variant="rail" className="mt-8 grid gap-0.5 text-[15px]">
          <RailLink href="/" navKey="home" active={section === "home"} icon={<HomeIcon size={22} />} onClick={onHomeClick}>Home</RailLink>
          <RailLink href="/explore" navKey="discovery" active={discoveryActive} icon={<SearchIcon size={22} />}>Explore</RailLink>
          <RailLink href="/new" navKey="create" active={section === "create"} icon={<PlusIcon size={22} />}>Create</RailLink>
          <RailLink href="/cookbook" navKey="cookbook" active={section === "cookbook"} icon={<CookbookIcon size={22} filled={section === "cookbook"} />}>Cookbook</RailLink>
          <RailLink href="/grocery" navKey="grocery" active={path.startsWith("/grocery")} icon={<GroceryIcon size={22} />}>Grocery List</RailLink>
          {ENABLE_MESSAGES ? (
            <RailLink href="/messages" navKey="messages" active={path.startsWith("/messages")} icon={<MessageIcon size={22} />}>
              Messages
              {messages ? <span className="nums ml-auto text-xs font-semibold text-terra">{messages}</span> : null}
            </RailLink>
          ) : null}
          <RailLink href={profile} navKey="profile" active={section === "profile"} icon={user ? <Avatar name={user.displayName} hue={user.hue} size={22} src={user.avatarUrl} /> : <span className="h-[22px] w-[22px] rounded-full border border-line" />}>
            Profile
          </RailLink>
        </NavIndicator>
        <div className="mt-auto space-y-2">
          <div className="px-2 pb-2">
            <AppearanceToggle />
          </div>
          <Link href="/notifications" className={`flex items-center gap-3 rounded-lg px-2 py-2 text-sm ${path.startsWith("/notifications") ? "text-ink" : "text-muted hover:text-ink"}`}>
            <BellIcon size={20} />
            Alerts
            {unread ? <span className="nums ml-auto text-xs font-semibold text-terra">{unread}</span> : null}
          </Link>
          <AccountButton user={user} demos={demos} />
          <p className="flex gap-3 px-2 pt-2 text-xs text-muted">
            <Link href="/privacy">Privacy</Link>
            <Link href="/terms">Terms</Link>
            <Link href="/claim">Claim</Link>
          </p>
        </div>
      </aside>

      <div className="flex h-dvh min-w-0 flex-col lg:block lg:h-auto">
        <header className="sticky top-0 z-40 shrink-0 border-b border-line bg-bg/90 backdrop-blur-md lg:hidden">
          <div className="flex h-12 items-center justify-between gap-2 px-3">
            <Link href="/" aria-label="passata" className="min-w-0" onClick={onHomeClick}>
              <Wordmark mark={26} />
            </Link>
            <div className="flex items-center">
              <AppearanceToggle compact />
              <button type="button" className="grid h-10 w-10 shrink-0 place-items-center" aria-label="Menu" aria-expanded={menu} onClick={() => setMenuPath(path)}>
                <MenuIcon size={22} />
              </button>
              <Link href="/search" prefetch className={`grid h-10 w-10 place-items-center ${discoveryActive ? "text-ink" : ""}`} aria-label="Search">
                <SearchIcon size={20} />
              </Link>
              <Link href="/notifications" className="relative grid h-10 w-10 place-items-center" aria-label="Alerts">
                <BellIcon size={20} />
                {unread ? <span className="nums absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-terra" /> : null}
              </Link>
              <AccountButton user={user} demos={demos} compact />
            </div>
          </div>
          <div className={`feed-tabs${path === "/" ? " is-open" : ""}`} aria-hidden={path !== "/"} inert={path !== "/" ? true : undefined}>
            <div className="feed-tabs-inner">
              <div className="flex justify-center gap-8 text-[13px] font-semibold">
                <FeedTab href="/" active={!following}>Curated</FeedTab>
                <FeedTab href={followingHref} active={following}>Following</FeedTab>
              </div>
            </div>
          </div>
        </header>
        <div data-feed-scroll className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-y-contain px-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] pt-6 sm:pt-8 lg:overflow-visible lg:px-0 lg:py-8 lg:pb-16">
          <SectionStage profilePath={user ? profile : null}>{children}</SectionStage>
        </div>
      </div>

      <aside className="sticky top-0 hidden h-screen overflow-auto px-5 py-8 xl:block">
        <RightRail rail={rail} suggested={suggested} />
        <p className="mt-8 text-[11px] leading-relaxed text-muted">Food photography from Unsplash. The cooks are fictional.</p>
      </aside>

      <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-line bg-bg/92 backdrop-blur-md lg:hidden">
        <NavIndicator
          activeKey={path.startsWith("/messages") ? "messages" : section === "discovery" ? "" : (section ?? "")}
          variant="tab"
          className={`grid h-16 items-center pb-[env(safe-area-inset-bottom)] ${ENABLE_MESSAGES ? "grid-cols-5" : "grid-cols-4"}`}
        >
          <Tab href="/" navKey="home" label="Home" active={section === "home"} onClick={onHomeClick}><HomeIcon size={22} /></Tab>
          <Tab href="/cookbook" navKey="cookbook" label="Cookbook" active={section === "cookbook"}><CookbookIcon size={22} filled={section === "cookbook"} /></Tab>
          <Link href="/new" prefetch data-nav="create" className="nav-link grid h-full place-items-center gap-0.5 text-[10px] font-semibold text-ink" aria-label="Create" onClick={() => tap(8)}>
            <span className="grid h-8 w-8 place-items-center rounded-full bg-terra text-white">
              <PlusIcon size={18} />
            </span>
            Create
          </Link>
          {ENABLE_MESSAGES ? (
            <Tab href="/messages" navKey="messages" label="Messages" active={path.startsWith("/messages")}>
              <span className="relative">
                <MessageIcon size={22} />
                {messages ? <span className="nums absolute -right-2 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-terra px-1 text-[9px] font-semibold text-white">{messages > 9 ? "9+" : messages}</span> : null}
              </span>
            </Tab>
          ) : null}
          <Tab href={profile} navKey="profile" label="Profile" active={section === "profile"}>
            {user ? <Avatar name={user.displayName} hue={user.hue} size={22} src={user.avatarUrl} /> : <span className="h-5 w-5 rounded-full border border-line" />}
          </Tab>
        </NavIndicator>
      </nav>
      {menu ? <MobileMenu user={user} profile={profile} path={path} messages={messages} unread={unread} onClose={() => setMenuPath(null)} onHomeClick={onHomeClick} /> : null}
      <RewardHost />
    </div>
  );
}

function FeedTab({ href, active, children }: { href: string; active: boolean; children: ReactNode }) {
  return (
    <Link href={href} prefetch className={`relative py-2 transition-colors duration-150 ${active ? "text-ink" : "text-muted"}`}>
      {children}
      <span className={`absolute inset-x-0 -bottom-px h-px origin-center bg-ink transition-transform duration-150 ${active ? "scale-x-100" : "scale-x-0"}`} />
    </Link>
  );
}

function Tab({ href, navKey, label, active, children, onClick }: { href: string; navKey: string; label: string; active: boolean; children: ReactNode; onClick?: (event: { preventDefault: () => void }) => void }) {
  return (
    <Link
      href={href}
      prefetch
      data-nav={navKey}
      onClick={(event) => {
        tap(8);
        onClick?.(event);
      }}
      aria-label={label}
      className={`nav-link grid h-full place-items-center gap-0.5 text-[10px] font-semibold ${active ? "text-ink" : "text-muted"}`}
    >
      {children}
      <span>{label}</span>
    </Link>
  );
}

function MobileMenu({
  user,
  profile,
  path,
  messages,
  unread,
  onClose,
  onHomeClick,
}: {
  user: SessionUser | null;
  profile: string;
  path: string;
  messages: number;
  unread: number;
  onClose: () => void;
  onHomeClick: (event: { preventDefault: () => void }) => void;
}) {
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);
  return createPortal(
    <div className="fixed inset-0 z-[60] lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
      <button type="button" className="absolute inset-0 bg-black/40" aria-label="Close menu" onClick={onClose} />
      <div
        className="drawer-in absolute inset-y-0 left-0 flex w-[min(20rem,88vw)] flex-col overflow-y-auto border-r border-line bg-bg px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4"
        onClick={(event) => {
          if ((event.target as HTMLElement).closest("a, button") && !(event.target as HTMLElement).closest("[data-keep-open]")) onClose();
        }}
      >
        <div className="flex items-center justify-between">
          <Link href="/" aria-label="passata" onClick={onHomeClick}>
            <Wordmark mark={26} />
          </Link>
          <button type="button" data-keep-open className="grid h-10 w-10 place-items-center" aria-label="Close" onClick={onClose}>
            <CloseIcon size={18} />
          </button>
        </div>
        {user ? (
          <div className="mt-4 border-b border-line pb-4">
            <Link href={profile} className="flex items-center gap-3">
              <Avatar name={user.displayName} hue={user.hue} size={44} src={user.avatarUrl} />
              <span className="min-w-0">
                <span className="block truncate font-semibold">{user.displayName}</span>
                <span className="block truncate text-sm text-muted">@{user.username}</span>
              </span>
            </Link>
            <div className="mt-3 flex gap-4">
              <Link href={`/u/${user.username}?edit=1`} className="text-sm font-semibold text-terra">
                Edit profile
              </Link>
              <Link href="/settings" className="text-sm font-semibold text-terra">
                Settings
              </Link>
            </div>
          </div>
        ) : (
          <div className="mt-4 flex gap-2 border-b border-line pb-4">
            <Link href="/sign-in" className="btn btn-ghost flex-1">Sign in</Link>
            <Link href="/sign-up" className="btn btn-primary flex-1">Join</Link>
          </div>
        )}
        <nav className="mt-3 grid text-[15px]">
          <RailLink href="/" navKey="home" active={path === "/"} icon={<HomeIcon size={22} />} onClick={onHomeClick}>Home</RailLink>
          <RailLink href="/explore" navKey="discovery" active={path.startsWith("/explore") || path.startsWith("/search")} icon={<SearchIcon size={22} />}>Explore</RailLink>
          <RailLink href="/new" navKey="create" active={path === "/new"} icon={<PlusIcon size={22} />}>Create</RailLink>
          <RailLink href="/cookbook" navKey="cookbook" active={path.startsWith("/cookbook")} icon={<CookbookIcon size={22} filled={path.startsWith("/cookbook")} />}>Cookbook</RailLink>
          <RailLink href="/grocery" navKey="grocery" active={path.startsWith("/grocery")} icon={<GroceryIcon size={22} />}>Grocery List</RailLink>
          {ENABLE_MESSAGES ? (
            <RailLink href="/messages" navKey="messages" active={path.startsWith("/messages")} icon={<MessageIcon size={22} />}>
              Messages
              {messages ? <span className="nums ml-auto text-xs font-semibold text-terra">{messages}</span> : null}
            </RailLink>
          ) : null}
          <RailLink href={profile} navKey="profile" active={Boolean(user) && path === profile} icon={user ? <Avatar name={user.displayName} hue={user.hue} size={22} src={user.avatarUrl} /> : <span className="h-[22px] w-[22px] rounded-full border border-line" />}>
            Profile
          </RailLink>
          <RailLink href="/notifications" navKey="alerts" active={path.startsWith("/notifications")} icon={<BellIcon size={22} />}>
            Alerts
            {unread ? <span className="nums ml-auto text-xs font-semibold text-terra">{unread}</span> : null}
          </RailLink>
        </nav>
        <div className="mt-4">
          <AppearanceToggle />
        </div>
        <p className="mt-4 flex gap-3 text-xs text-muted">
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/claim">Claim</Link>
        </p>
        {user ? (
          <div className="mt-auto border-t border-line pt-4">
            <SignOut />
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}

function RailLink({ href, navKey, active, icon, children, onClick }: { href: string; navKey: string; active: boolean; icon: ReactNode; children: ReactNode; onClick?: (event: { preventDefault: () => void }) => void }) {
  return (
    <Link href={href} prefetch data-nav={navKey} onClick={onClick} className={`nav-link flex items-center gap-3 rounded-lg px-2 py-2.5 ${active ? "font-semibold text-ink" : "text-muted hover:text-ink"}`}>
      <span className="grid w-6 place-items-center">{icon}</span>
      <span className="flex min-w-0 flex-1 items-center">{children}</span>
    </Link>
  );
}

function AccountButton({ user, demos, compact }: { user: SessionUser | null; demos: DemoCook[]; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={compact ? "grid h-9 w-9 place-items-center" : "flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-white"} onClick={() => setOpen(true)} aria-label="Account">
        <Avatar name={user?.displayName ?? "Guest"} hue={user?.hue ?? 24} size={compact ? 28 : 36} src={user?.avatarUrl} />
        {compact ? null : (
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold">{user ? user.displayName : "Step in"}</span>
            <span className="block truncate text-xs text-muted">{user ? `@${user.username}` : "Switch a demo cook"}</span>
          </span>
        )}
      </button>
      {open
        ? createPortal(
        <div className="fixed inset-0 z-50 bg-black/40" onClick={() => setOpen(false)}>
          <div
            className="absolute inset-x-0 bottom-0 max-h-[80vh] overflow-auto border border-line bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:inset-auto md:bottom-6 md:left-6 md:w-[22rem]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <p className="font-display text-2xl">Switch cook</p>
              <button type="button" className="grid h-9 w-9 place-items-center" onClick={() => setOpen(false)} aria-label="Close">
                <CloseIcon size={18} />
              </button>
            </div>
            {user ? (
              <div className="mb-3 flex items-center justify-between border border-line px-3 py-2">
                <span className="text-sm font-semibold">@{user.username}</span>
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

function RailSearch() {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const [query, setQuery] = useState(path === "/search" ? (params.get("q") ?? "") : "");
  const pathRef = useRef(path);
  const paramsRef = useRef(params);
  const routerRef = useRef(router);

  useEffect(() => {
    pathRef.current = path;
    paramsRef.current = params;
    routerRef.current = router;
  }, [path, params, router]);

  useEffect(() => {
    const next = query.trim();
    if (!next) return;
    const handle = window.setTimeout(() => {
      const href = `/search?q=${encodeURIComponent(next)}`;
      const currentPath = pathRef.current;
      const currentQuery = paramsRef.current.get("q") ?? "";
      if (currentPath !== "/search" || currentQuery !== next) routerRef.current.push(href);
    }, 220);
    return () => window.clearTimeout(handle);
  }, [query]);

  return (
    <form action="/search" className="relative">
      <SearchIcon size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
      <input
        name="q"
        aria-label="Search"
        placeholder="Search"
        className="field pl-9 text-sm"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
    </form>
  );
}

function RightRail({ rail, suggested }: { rail: Rail; suggested: DemoCook[] }) {
  const feature = rail.podium[0];
  return (
    <div className="space-y-6">
      <RailSearch />
      <section className="border-t border-line pt-5">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">Cooks to follow</h2>
        {suggested.length === 0 ? <p className="mt-3 text-sm text-muted">You&apos;re already following this table.</p> : null}
        <ul className="mt-3 space-y-4">
          {suggested.slice(0, 3).map((cook) => (
            <li key={cook.username}>
              <Link href={`/u/${cook.username}`} className="flex items-start gap-3">
                <Avatar name={cook.displayName} hue={cook.hue} size={36} src={cook.avatarUrl} />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{cook.displayName}</span>
                  <span className="block truncate text-xs text-muted">@{cook.username}</span>
                  {cook.bio ? <span className="mt-1 line-clamp-2 block font-display text-[15px] italic leading-snug text-ink/80">{cook.bio}</span> : null}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      {rail.remixes.length ? (
        <section className="border-t border-line pt-5">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">Trending remixes</h2>
          <ul className="mt-3 space-y-3">
            {rail.remixes.map((item) => (
              <li key={item.slug}>
                <Link href={`/recipes/${item.slug}`} className="flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={item.image} alt="" className="h-12 w-12 shrink-0 object-cover" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{item.title}</span>
                    <span className="block truncate text-xs text-muted">@{item.username}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <section className="border-t border-line pt-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">Citrus Week</p>
        <Link href="/challenge" className="mt-3 block">
          {feature ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={feature.image} alt="" className="aspect-[5/3] w-full object-cover" />
          ) : null}
          <span className="mt-2 block font-display text-2xl leading-tight">{feature?.title ?? "This week's ingredient"}</span>
          <span className="mt-1 flex items-center justify-between text-xs text-muted">
            <span>The weekly feature</span>
            <Countdown endsAt={rail.endsAt} />
          </span>
        </Link>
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
  return <span className="nums">{label}</span>;
}

export function DemoGrid({ demos }: { demos: DemoCook[] }) {
  return (
    <div className="no-scrollbar -mx-4 flex gap-4 overflow-x-auto px-4 md:mx-0 md:px-0">
      {demos.map((demo) => (
        <div key={demo.username} className="w-52 shrink-0">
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
      className="flex w-full items-center gap-3 py-2 text-left disabled:opacity-70"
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
      <Avatar name={demo.displayName} hue={demo.hue} size={40} src={demo.avatarUrl} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{demo.displayName}</span>
        <span className="block truncate text-xs text-muted">@{demo.username}</span>
        {error ? <span className="text-xs text-terra">{error}</span> : null}
      </span>
      <span className="text-xs font-semibold text-terra">{active ? "In" : busy ? "…" : "Enter"}</span>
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

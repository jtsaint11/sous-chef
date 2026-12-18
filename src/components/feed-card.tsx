"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Carousel } from "@/components/carousel";
import { ChefHatIcon, CommentIcon, FlameIcon, HeartIcon, UtensilsIcon } from "@/components/icons";
import { SaveButton, SendButton } from "@/components/share";
import { act } from "@/lib/client";
import { ago, minutesLabel } from "@/lib/format";
import { tap } from "@/lib/haptics";
import type { FeedItem } from "@/lib/types";
import { Avatar, Badge } from "./ui";

export function FeedCard({ item, signedIn }: { item: FeedItem; signedIn: boolean }) {
  const router = useRouter();
  const href = item.kind === "recipe" ? `/recipes/${item.recipeSlug}` : `/p/${item.id}`;
  const [liked, setLiked] = useState(item.liked);
  const [likes, setLikes] = useState(item.likeCount);
  const [burst, setBurst] = useState(false);
  const [saved, setSaved] = useState(item.bookmarked);
  const [menu, setMenu] = useState(false);
  const [reactions, setReactions] = useState({
    fire: item.fire,
    need: item.need,
    kiss: item.kiss,
    myFire: item.myFire,
    myNeed: item.myNeed,
    myKiss: item.myKiss,
  });
  const lastTap = useRef(0);
  const navTimer = useRef(0);
  const card = useRef<HTMLElement>(null);

  function signIn() {
    router.push(`/sign-in?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
  }

  async function like(forceOn = false) {
    if (!signedIn) {
      signIn();
      return;
    }
    const next = forceOn ? true : !liked;
    if (next === liked && forceOn) {
      setBurst(true);
      window.setTimeout(() => setBurst(false), 700);
      return;
    }
    setLiked(next);
    setLikes((count) => Math.max(0, count + (next ? 1 : -1)));
    if (next) {
      setBurst(true);
      tap(8);
      window.setTimeout(() => setBurst(false), 700);
    }
    try {
      await act({ type: next ? "like" : "unlike", targetType: item.kind, targetId: item.id });
    } catch {
      setLiked(liked);
      setLikes(item.likeCount);
    }
  }

  function onPhotoTap() {
    const now = Date.now();
    if (now - lastTap.current < 280) {
      window.clearTimeout(navTimer.current);
      like(true);
    } else {
      navTimer.current = window.setTimeout(() => router.push(href), 260);
    }
    lastTap.current = now;
  }

  useEffect(() => {
    if (!signedIn) return;
    const node = card.current;
    if (!node) return;
    let started = 0;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) started = performance.now();
      else if (started) {
        const dwell = Math.round(performance.now() - started);
        started = 0;
        if (dwell > 700) void act({ type: "view", targetType: item.kind, targetId: item.id, dwellMs: dwell }).catch(() => undefined);
      }
    }, { threshold: 0.65 });
    observer.observe(node);
    return () => observer.disconnect();
  }, [item.id, item.kind, signedIn]);

  async function toggleReaction(key: "fire" | "need" | "kiss") {
    if (!signedIn) return signIn();
    const mineKey = key === "fire" ? "myFire" : key === "need" ? "myNeed" : "myKiss";
    const on = !reactions[mineKey];
    setReactions((current) => ({
      ...current,
      [key]: Math.max(0, current[key] + (on ? 1 : -1)),
      [mineKey]: on,
    }));
    try {
      await act({ type: "react", emoji: key, targetType: item.kind, targetId: item.id });
    } catch {
      setReactions((current) => ({
        ...current,
        [key]: item[key],
        [mineKey]: item[mineKey === "myFire" ? "myFire" : mineKey === "myNeed" ? "myNeed" : "myKiss"],
      }));
    }
  }

  return (
    <article ref={card} className="snap-start overflow-hidden border border-line bg-white md:rounded-3xl">
      <header className="flex items-center gap-3 px-3 py-3">
        <Link href={`/u/${item.username}`} className="flex min-w-0 flex-1 items-center gap-3">
          <Avatar name={item.displayName} hue={item.hue} size={40} />
          <span className="min-w-0">
            <span className="flex items-center gap-2">
              <span className="truncate font-semibold">{item.displayName}</span>
              <Badge role={item.role} />
            </span>
            <span className="block truncate text-xs text-muted">{ago(item.createdAt)}</span>
          </span>
        </Link>
        <button type="button" className="px-2 text-xl leading-none text-muted" aria-label="More" onClick={() => setMenu((open) => !open)}>
          ···
        </button>
      </header>
      {menu ? (
        <div className="mx-3 mb-2 space-y-2 rounded-2xl bg-chip p-3 text-sm">
          <ReportInline targetType={item.kind} targetId={item.id} signedIn={signedIn} />
          <button
            type="button"
            className="font-semibold"
            onClick={async () => {
              if (!signedIn) return signIn();
              await act({ type: "block", username: item.username });
              router.refresh();
            }}
          >
            Block @{item.username}
          </button>
        </div>
      ) : null}
      <div className="relative" onClick={onPhotoTap}>
        <Carousel slides={item.media.length ? item.media : [{ url: item.image, kind: "image", alt: item.imageAlt }]} label={item.title} />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent px-4 pb-8 pt-16 text-white">
          <p className="nums text-[11px] font-semibold uppercase tracking-[0.16em] text-white/80">{item.minutes ? minutesLabel(item.minutes) : "Recipe"}</p>
          <h2 className="mt-1 font-display text-3xl leading-none">
            <Link href={href} className="pointer-events-auto">{item.title}</Link>
          </h2>
        </div>
        {burst ? <span className="pointer-events-none absolute left-1/2 top-1/2 text-[#E04F2E]" style={{ animation: "heart-pop 0.7s ease-out both" }}><HeartIcon filled size={72} /></span> : null}
      </div>
      <div className="space-y-2 px-3 py-3">
        <div className="flex items-center gap-1">
          <IconButton label={liked ? "Unlike" : "Like"} onClick={() => like(false)} active={liked}>
            <HeartIcon filled={liked} size={20} /> <span className="text-sm">{likes}</span>
          </IconButton>
          <Link href={href} className="press nums inline-flex h-10 items-center gap-1 rounded-full px-2 text-sm font-semibold text-muted" aria-label="Comments">
            <CommentIcon size={18} /> {item.commentCount}
          </Link>
          <SaveButton saved={saved} signedIn={signedIn} targetType={item.kind} targetId={item.id} onChange={setSaved} />
          <SendButton signedIn={signedIn} targetType={item.kind} targetId={item.id} />
          <div className="ml-auto flex gap-1">
            <Chip on={reactions.myFire} onClick={() => toggleReaction("fire")} label="Flame"><FlameIcon size={14} /> {reactions.fire}</Chip>
            <Chip on={reactions.myNeed} onClick={() => toggleReaction("need")} label="Need this"><UtensilsIcon size={14} /> {reactions.need}</Chip>
            <Chip on={reactions.myKiss} onClick={() => toggleReaction("kiss")} label="Chef's kiss"><ChefHatIcon size={14} /> {reactions.kiss}</Chip>
          </div>
        </div>
        {item.reason ? <p className="text-xs text-muted">{item.reason}</p> : null}
        {item.tags.length ? <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">{item.tags.slice(0, 2).join("  ·  ")}</p> : null}
        {item.body ? <p className="line-clamp-2 text-[15px] leading-relaxed">{item.body}</p> : null}
        {item.kind === "post" && item.recipeSlug ? (
          <Link href={`/recipes/${item.recipeSlug}`} className="flex items-center justify-between gap-3 rounded-2xl border border-line px-3 py-2">
            <span>
              <span className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">Cooked from</span>
              <span className="font-semibold">{item.recipeTitle}</span>
            </span>
            <span className="text-xs font-semibold text-muted">{item.minutes ? minutesLabel(item.minutes) : "Recipe"}{item.remixed ? " · Remix" : ""}</span>
          </Link>
        ) : null}
      </div>
    </article>
  );
}

function IconButton({ children, onClick, label, active }: { children: ReactNode; onClick: () => void; label: string; active?: boolean }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className={`press grid h-10 place-items-center rounded-full px-2 text-lg ${active ? "text-terra" : ""}`}>
      <span className="flex items-center gap-1">{children}</span>
    </button>
  );
}

function Chip({ children, on, onClick, label }: { children: ReactNode; on: boolean; onClick: () => void; label: string }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className={`press nums inline-flex h-10 items-center gap-1 rounded-full px-2 text-xs font-semibold ${on ? "text-ink" : "text-muted"}`}>
      {children}
    </button>
  );
}

function ReportInline({ targetType, targetId, signedIn }: { targetType: "post" | "recipe"; targetId: string; signedIn: boolean }) {
  const router = useRouter();
  const [done, setDone] = useState(false);
  if (done) return <p className="text-olive">Report received. Thank you.</p>;
  return (
    <form
      className="flex gap-2"
      onSubmit={async (event) => {
        event.preventDefault();
        if (!signedIn) {
          router.push(`/sign-in?next=${encodeURIComponent(window.location.pathname)}`);
          return;
        }
        await act({ type: "report", targetType, targetId, reason: "other", details: "" });
        setDone(true);
      }}
    >
      <button className="font-semibold" type="submit">
        Report
      </button>
    </form>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Carousel } from "@/components/carousel";
import { ChefHatIcon, CommentIcon, FlameIcon, HeartIcon, MoreIcon, RemixIcon, UtensilsIcon } from "@/components/icons";
import { SaveButton, SendButton } from "@/components/share";
import { FollowButton } from "@/components/engage";
import { act } from "@/lib/client";
import { ago, minutesLabel } from "@/lib/format";
import { tap } from "@/lib/haptics";
import type { FeedItem } from "@/lib/types";
import { Avatar } from "./ui";

export function FeedCard({ item, signedIn, self }: { item: FeedItem; signedIn: boolean; self?: boolean }) {
  const router = useRouter();
  const href = item.kind === "recipe" ? `/recipes/${item.recipeSlug}` : `/p/${item.id}`;
  const recipeHref = item.recipeSlug ? `/recipes/${item.recipeSlug}` : href;
  const cookHref = item.recipeSlug ? `/recipes/${item.recipeSlug}/cook` : href;
  const remixHref = item.recipeSlug ? `/recipes/new?from=${item.recipeSlug}` : "/recipes/new";
  const cookedHref = item.recipeSlug ? `/cook/new?recipe=${item.recipeSlug}` : "/cook/new";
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

  const meta = [
    item.minutes ? minutesLabel(item.minutes) : null,
    item.servings ? `${item.servings} servings` : null,
    item.cookedCount ? `${item.cookedCount} cooked` : null,
  ].filter(Boolean);

  return (
    <article ref={card} className="border-b border-line bg-white md:border md:border-line">
      <header className="flex items-center gap-3 px-3 py-2.5">
        <Link href={`/u/${item.username}`} className="shrink-0">
          <Avatar name={item.displayName} hue={item.hue} size={34} src={item.avatarUrl} />
        </Link>
        <span className="min-w-0 flex-1">
          <Link href={`/u/${item.username}`} className="flex min-w-0 items-baseline gap-1.5">
            <span className="truncate text-sm font-semibold">{item.displayName}</span>
            <span className="truncate text-xs text-muted">@{item.username}</span>
          </Link>
          <span className="nums block text-[11px] text-muted">{ago(item.createdAt)}</span>
        </span>
        {self ? null : (
          <FollowButton username={item.username} following={item.following} signedIn={signedIn} variant="text" />
        )}
        <button type="button" className="grid h-8 w-8 place-items-center text-ink" aria-label="More" onClick={() => setMenu((open) => !open)}>
          <MoreIcon size={18} />
        </button>
      </header>
      {menu ? (
        <div className="mx-3 mb-2 border border-line bg-white px-3 py-2 text-sm">
          <ReportInline targetType={item.kind} targetId={item.id} signedIn={signedIn} />
          <button
            type="button"
            className="mt-1 font-semibold"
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
        {burst ? (
          <span className="pointer-events-none absolute left-1/2 top-1/2 text-white drop-shadow" style={{ animation: "heart-pop 0.7s ease-out both" }}>
            <HeartIcon filled size={84} />
          </span>
        ) : null}
      </div>
      <div className="px-1 py-2 md:px-3">
        <div className="flex items-center">
          <IconButton label={liked ? "Unlike" : "Like"} onClick={() => like(false)} active={liked}>
            <HeartIcon filled={liked} size={24} />
            <span className="nums text-sm">{likes}</span>
          </IconButton>
          <Link href={href} className="press nums inline-flex h-9 items-center gap-1.5 px-1.5 text-sm" aria-label="Comments">
            <CommentIcon size={23} /> {item.commentCount}
          </Link>
          <Link href={signedIn ? remixHref : `/sign-in?next=${encodeURIComponent(remixHref)}`} className="press grid h-9 w-9 place-items-center" aria-label="Remix">
            <RemixIcon size={22} />
          </Link>
          <Link href={signedIn ? cookedHref : `/sign-in?next=${encodeURIComponent(cookedHref)}`} className="press grid h-9 w-9 place-items-center" aria-label="Cooked this">
            <UtensilsIcon size={22} />
          </Link>
          <SendButton signedIn={signedIn} targetType={item.kind} targetId={item.id} />
          <div className="ml-auto">
            <SaveButton saved={saved} signedIn={signedIn} targetType={item.kind} targetId={item.id} onChange={setSaved} />
          </div>
        </div>
        <div className="mt-1 flex gap-3 px-1.5 text-muted">
          <button type="button" aria-label="Flame" onClick={() => toggleReaction("fire")} className={`nums inline-flex items-center gap-1 text-xs ${reactions.myFire ? "text-terra" : ""}`}>
            <FlameIcon size={14} /> {reactions.fire}
          </button>
          <button type="button" aria-label="Need this" onClick={() => toggleReaction("need")} className={`nums inline-flex items-center gap-1 text-xs ${reactions.myNeed ? "text-ink" : ""}`}>
            <UtensilsIcon size={14} /> {reactions.need}
          </button>
          <button type="button" aria-label="Chef" onClick={() => toggleReaction("kiss")} className={`nums inline-flex items-center gap-1 text-xs ${reactions.myKiss ? "text-ink" : ""}`}>
            <ChefHatIcon size={14} /> {reactions.kiss}
          </button>
        </div>
        <h2 className="mt-2 px-1.5 font-display text-[1.65rem] leading-[1.15] tracking-[-0.02em]">
          <Link href={href}>{item.title}</Link>
        </h2>
        {item.body ? <p className="mt-1 line-clamp-3 px-1.5 font-display text-[17px] italic leading-snug text-ink/90">{item.body}</p> : null}
        {meta.length ? <p className="nums mt-2 px-1.5 text-xs text-muted">{meta.join(" · ")}</p> : null}
        <p className="mt-2 flex gap-4 px-1.5 text-sm font-semibold">
          <Link href={recipeHref} className="text-ink">Read recipe</Link>
          <Link href={cookHref} className="text-terra">Cook-along</Link>
        </p>
      </div>
    </article>
  );
}

function IconButton({ children, onClick, label, active }: { children: ReactNode; onClick: () => void; label: string; active?: boolean }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className={`press inline-flex h-9 items-center gap-1.5 px-1.5 ${active ? "text-terra" : "text-ink"}`}>
      {children}
    </button>
  );
}

function ReportInline({ targetType, targetId, signedIn }: { targetType: "post" | "recipe"; targetId: string; signedIn: boolean }) {
  const router = useRouter();
  const [done, setDone] = useState(false);
  if (done) return <p className="text-muted">Report received. Thank you.</p>;
  return (
    <form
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

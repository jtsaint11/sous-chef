"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Carousel } from "@/components/carousel";
import { CommentIcon, HeartIcon, RemixIcon } from "@/components/icons";
import { RemixAttribution, remixHref } from "@/components/remix";
import { SaveButton, SendButton } from "@/components/share";
import { act } from "@/lib/client";
import { ago } from "@/lib/format";
import { tap } from "@/lib/haptics";
import type { FeedItem } from "@/lib/types";
import { Avatar } from "./ui";

function kicker(tags: string[]) {
  return tags.slice(0, 2).map((tag) => tag.replace(/-/g, " ").toUpperCase()).join(" · ");
}

function metaLine(item: FeedItem) {
  return [
    item.prepMinutes ? `${item.prepMinutes}m prep` : null,
    item.cookMinutes ? `${item.cookMinutes}m cook` : null,
    item.servings ? `${item.servings} servings` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function FeedCard({ item, signedIn }: { item: FeedItem; signedIn: boolean; self?: boolean }) {
  const router = useRouter();
  const href = item.kind === "recipe" && item.recipeSlug ? `/recipes/${item.recipeSlug}` : item.recipeSlug ? `/recipes/${item.recipeSlug}` : `/p/${item.id}`;
  const [liked, setLiked] = useState(item.liked);
  const [likes, setLikes] = useState(item.likeCount);
  const [pop, setPop] = useState(false);
  const [saved, setSaved] = useState(item.bookmarked);
  const stamp = `${item.liked}:${item.likeCount}:${item.bookmarked}`;
  const [seen, setSeen] = useState(stamp);
  if (seen !== stamp) {
    setSeen(stamp);
    setLiked(item.liked);
    setLikes(item.likeCount);
    setSaved(item.bookmarked);
  }
  const lastTap = useRef(0);
  const navTimer = useRef(0);
  const card = useRef<HTMLElement>(null);
  const [inView, setInView] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);

  function signIn() {
    router.push(`/sign-in?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
  }

  async function like(forceOn = false) {
    if (!signedIn) {
      signIn();
      return;
    }
    const next = forceOn ? true : !liked;
    if (next === liked && forceOn) return;
    const previousLiked = liked;
    const previousLikes = likes;
    setLiked(next);
    setLikes((count) => Math.max(0, count + (next ? 1 : -1)));
    if (next) {
      tap(18);
      setPop(true);
    }
    try {
      await act({ type: next ? "like" : "unlike", targetType: item.kind, targetId: item.id });
    } catch {
      setLiked(previousLiked);
      setLikes(previousLikes);
    }
  }

  function onPhotoTap() {
    const now = Date.now();
    if (now - lastTap.current < 280) {
      window.clearTimeout(navTimer.current);
      void like(true);
    } else {
      navTimer.current = window.setTimeout(() => router.push(href), 260);
    }
    lastTap.current = now;
  }

  useEffect(() => {
    const node = card.current;
    if (!node) return;
    let started = 0;
    const observer = new IntersectionObserver(([entry]) => {
      const visible = Boolean(entry?.isIntersecting && entry.intersectionRatio >= 0.3);
      setInView(visible);
      if (!signedIn) return;
      if (visible) started = performance.now();
      else if (started) {
        const dwell = Math.round(performance.now() - started);
        started = 0;
        if (dwell > 700) void act({ type: "view", targetType: item.kind, targetId: item.id, dwellMs: dwell }).catch(() => undefined);
      }
    }, { threshold: [0, 0.3, 0.6, 1] });
    observer.observe(node);
    return () => observer.disconnect();
  }, [item.id, item.kind, signedIn]);

  useEffect(() => {
    const sync = () => setPageVisible(document.visibilityState === "visible");
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);

  return (
    <article ref={card} className="mb-4 overflow-hidden rounded-2xl border border-line bg-paper">
      <header className="flex items-center gap-2.5 px-3.5 py-3">
        <Link href={`/u/${item.username}`} className="shrink-0">
          <Avatar name={item.displayName} hue={item.hue} size={34} src={item.avatarUrl} />
        </Link>
        <span className="min-w-0 flex-1">
          <Link href={`/u/${item.username}`} className="block truncate text-[14px] font-semibold text-ink">
            {item.displayName}
          </Link>
          <span className="nums block text-[12px] text-muted">{ago(item.createdAt)}</span>
        </span>
        {kicker(item.tags) ? (
          <span className="max-w-[11rem] shrink-0 text-right text-[11px] font-semibold uppercase tracking-[0.6px] text-muted">{kicker(item.tags)}</span>
        ) : null}
      </header>
      <div className="relative" onClick={onPhotoTap}>
        <Carousel slides={item.media?.length ? item.media : [{ url: item.image, kind: "image", alt: item.imageAlt }]} label={item.title} playing={inView && pageVisible} />
      </div>
      <div className="px-4 pb-4 pt-3.5">
        <h2 className="mb-1.5 font-display text-[24px] leading-tight text-ink">
          <Link href={href}>{item.title}</Link>
        </h2>
        {item.body ? <p className="mb-3 line-clamp-3 font-display text-[15px] italic leading-[21px] text-ink/80">{item.body}</p> : null}
        {item.parentSlug && item.parentTitle && item.parentUsername ? (
          <div className="mb-3">
            <RemixAttribution slug={item.parentSlug} title={item.parentTitle} username={item.parentUsername} />
          </div>
        ) : null}
        <div className="flex items-center justify-between gap-3">
          <p className="nums min-w-0 flex-1 text-[12.5px] text-muted">{metaLine(item)}</p>
          {item.recipeSlug ? (
            <Link href={`/recipes/${item.recipeSlug}`} className="rounded-lg bg-[var(--button)] px-3.5 py-[7px] text-[12.5px] font-semibold text-[var(--button-text)]">
              Cook
            </Link>
          ) : null}
        </div>
      </div>
      <div className="flex items-center gap-1 border-t border-line px-2 py-1 text-ink">
        <button type="button" aria-label={liked ? "Unlike" : "Like"} onClick={() => void like(false)} className={`inline-flex h-9 items-center gap-1.5 px-1.5 text-[13px] font-semibold ${liked ? "text-[#E85D04]" : ""}`}>
          <span className={`like-hat ${pop ? "like-hat-pop" : ""}`} onAnimationEnd={() => setPop(false)}>
            <HeartIcon filled={liked} size={18} />
          </span>
          <span className="nums">{likes}</span>
        </button>
        <Link href={href} aria-label="Comments" className="inline-flex h-9 items-center gap-1.5 px-1.5 text-[13px] font-semibold">
          <CommentIcon size={18} />
          <span className="nums">{item.commentCount}</span>
        </Link>
        <SaveButton saved={saved} signedIn={signedIn} targetType={item.kind} targetId={item.id} onChange={setSaved} />
        {item.recipeSlug ? (
          <Link href={remixHref(item.recipeSlug, signedIn)} aria-label="Remix" className="inline-flex h-9 items-center gap-1.5 px-1.5 text-[13px] font-semibold">
            <RemixIcon size={18} />
            {item.remixCount ? <span className="nums">{item.remixCount}</span> : null}
          </Link>
        ) : null}
        <SendButton signedIn={signedIn} targetType={item.kind} targetId={item.id} />
      </div>
    </article>
  );
}

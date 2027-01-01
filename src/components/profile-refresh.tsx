"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { RefreshIcon } from "@/components/icons";

const THRESHOLD = 64;
const MAX_PULL = 96;

function scroller(): HTMLElement | Window {
  const feed = document.querySelector<HTMLElement>("[data-feed-scroll]");
  if (feed) {
    const overflowY = getComputedStyle(feed).overflowY;
    if (overflowY === "auto" || overflowY === "scroll") return feed;
  }
  return window;
}

function readScrollTop(target: HTMLElement | Window) {
  return target === window ? window.scrollY : (target as HTMLElement).scrollTop;
}

function dialogOpen() {
  return Boolean(document.querySelector("[role='dialog'], [aria-modal='true']"));
}

export function ProfileRefresh({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const startY = useRef<number | null>(null);
  const pulling = useRef(false);
  const pullRef = useRef(0);
  const refreshingRef = useRef(false);

  useEffect(() => {
    refreshingRef.current = refreshing || pending;
  }, [pending, refreshing]);

  useEffect(() => {
    if (!refreshing) return;
    if (pending) return;
    const handle = window.setTimeout(() => {
      setRefreshing(false);
      pullRef.current = 0;
      setPull(0);
    }, 280);
    return () => window.clearTimeout(handle);
  }, [pending, refreshing]);

  useEffect(() => {
    if (!refreshing) return;
    const failSafe = window.setTimeout(() => {
      setRefreshing(false);
      pullRef.current = 0;
      setPull(0);
    }, 4000);
    return () => window.clearTimeout(failSafe);
  }, [refreshing]);

  useEffect(() => {
    function onStart(clientY: number) {
      if (refreshingRef.current || dialogOpen()) return;
      if (readScrollTop(scroller()) > 0) {
        startY.current = null;
        pulling.current = false;
        return;
      }
      startY.current = clientY;
      pulling.current = false;
    }

    function onMove(clientY: number, event: Event) {
      if (startY.current == null || refreshingRef.current) return;
      if (readScrollTop(scroller()) > 0) {
        startY.current = null;
        pulling.current = false;
        pullRef.current = 0;
        setPull(0);
        return;
      }
      const delta = clientY - startY.current;
      if (delta <= 0) {
        if (pulling.current) {
          pulling.current = false;
          pullRef.current = 0;
          setPull(0);
        }
        return;
      }
      pulling.current = true;
      if (event.cancelable) event.preventDefault();
      const next = Math.min(MAX_PULL, delta * 0.46);
      pullRef.current = next;
      setPull(next);
    }

    function onEnd() {
      const distance = pullRef.current;
      startY.current = null;
      pulling.current = false;
      if (distance >= THRESHOLD && !refreshingRef.current) {
        setRefreshing(true);
        setPull(THRESHOLD);
        pullRef.current = THRESHOLD;
        startTransition(() => {
          router.refresh();
        });
        return;
      }
      pullRef.current = 0;
      setPull(0);
    }

    function touchStart(event: TouchEvent) {
      if (event.touches.length !== 1) return;
      onStart(event.touches[0].clientY);
    }
    function touchMove(event: TouchEvent) {
      if (event.touches.length !== 1) return;
      onMove(event.touches[0].clientY, event);
    }
    function pointerDown(event: PointerEvent) {
      if (event.pointerType === "touch") return;
      if (event.button !== 0) return;
      onStart(event.clientY);
    }
    function pointerMove(event: PointerEvent) {
      if (event.pointerType === "touch") return;
      if (startY.current == null) return;
      onMove(event.clientY, event);
    }

    window.addEventListener("touchstart", touchStart as EventListener, { passive: true });
    window.addEventListener("touchmove", touchMove as EventListener, { passive: false });
    window.addEventListener("touchend", onEnd);
    window.addEventListener("touchcancel", onEnd);
    window.addEventListener("pointerdown", pointerDown);
    window.addEventListener("pointermove", pointerMove);
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onEnd);
    return () => {
      window.removeEventListener("touchstart", touchStart as EventListener);
      window.removeEventListener("touchmove", touchMove as EventListener);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onEnd);
      window.removeEventListener("pointerdown", pointerDown);
      window.removeEventListener("pointermove", pointerMove);
      window.removeEventListener("pointerup", onEnd);
      window.removeEventListener("pointercancel", onEnd);
    };
  }, [router, startTransition]);

  const visible = pull > 6 || refreshing || pending;
  const progress = Math.min(1, (refreshing || pending ? THRESHOLD : pull) / THRESHOLD);
  const offset = refreshing || pending ? 18 : Math.max(0, pull - 10);

  return (
    <div className="relative" data-profile-refresh="">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 z-20 flex justify-center"
        aria-hidden={!visible}
        style={{
          opacity: visible ? Math.max(0.35, progress) : 0,
          transform: `translateY(${offset}px)`,
          transition: pull === 0 && !refreshing && !pending ? "opacity 160ms ease, transform 160ms ease" : undefined,
        }}
      >
        <span
          className="grid h-9 w-9 place-items-center rounded-full border border-line bg-paper text-terra shadow-[0_8px_20px_rgba(20,20,19,0.08)]"
          role="status"
          aria-live="polite"
          aria-label={refreshing || pending ? "Refreshing profile" : "Pull to refresh profile"}
        >
          <RefreshIcon
            size={18}
            className={refreshing || pending ? "animate-spin" : undefined}
            style={{ transform: refreshing || pending ? undefined : `rotate(${progress * 180}deg)` }}
          />
        </span>
      </div>
      <div
        style={{
          transform: pull > 0 || refreshing || pending ? `translateY(${refreshing || pending ? 28 : pull * 0.35}px)` : undefined,
          transition: pull === 0 && !refreshing && !pending ? "transform 180ms ease" : undefined,
        }}
      >
        {children}
      </div>
    </div>
  );
}

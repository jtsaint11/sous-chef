"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChefHatIcon, CloseIcon, FlameIcon, SparkIcon, UtensilsIcon } from "@/components/icons";
import { act } from "@/lib/client";
import type { StoryCook } from "@/lib/types";
import { Avatar } from "./ui";

const FLOATS = [
  { key: "fire", label: "Flame", icon: FlameIcon, persist: "fire" },
  { key: "need", label: "Need this", icon: UtensilsIcon, persist: "need" },
  { key: "kiss", label: "Chef", icon: ChefHatIcon, persist: "kiss" },
  { key: "spark", label: "Spark", icon: SparkIcon, persist: "" },
] as const;

export function Stories({ stories, signedIn }: { stories: StoryCook[]; signedIn: boolean }) {
  const [open, setOpen] = useState<number | null>(null);
  if (!stories.length) return null;
  return (
    <>
      <div className="py-3">
        <p className="px-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">In the kitchen</p>
        <div className="no-scrollbar -mx-4 mt-3 flex gap-4 overflow-x-auto px-4 md:mx-0 md:px-0">
          {stories.map((story, index) => (
            <button key={story.username} type="button" className="relative w-16 shrink-0 text-center" onClick={() => setOpen(index)} aria-label={story.displayName.split(" ")[0]}>
              <span className="relative mx-auto grid h-16 w-16 place-items-center">
                <span className={`grid h-16 w-16 place-items-center rounded-full p-px ${story.seen ? "bg-line" : "bg-terra"}`}>
                  <span className="block h-full w-full overflow-hidden rounded-full border-2 border-bg">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={story.slides[0]?.image} alt="" className="h-full w-full object-cover" />
                  </span>
                </span>
                <span className="absolute -bottom-0.5 -right-0.5 rounded-full border border-bg">
                  <Avatar name={story.displayName} hue={story.hue} size={18} src={story.avatarUrl} />
                </span>
              </span>
              <span className="mt-1.5 block truncate text-[11px] text-muted">{story.displayName.split(" ")[0]}</span>
            </button>
          ))}
        </div>
      </div>
      {open != null
        ? createPortal(
            <StoryViewer stories={stories} index={open} signedIn={signedIn} onClose={() => setOpen(null)} onIndex={setOpen} />,
            document.body,
          )
        : null}
    </>
  );
}

function StoryViewer({
  stories,
  index,
  signedIn,
  onClose,
  onIndex,
}: {
  stories: StoryCook[];
  index: number;
  signedIn: boolean;
  onClose: () => void;
  onIndex: (index: number) => void;
}) {
  const story = stories[index];
  const [cursor, setCursor] = useState({ index, slide: 0 });
  if (cursor.index !== index) setCursor({ index, slide: 0 });
  const slide = cursor.index === index ? cursor.slide : 0;
  const [floats, setFloats] = useState<{ id: number; key: (typeof FLOATS)[number]["key"]; x: number }[]>([]);
  const floatId = useRef(0);
  const current = story?.slides[Math.min(slide, (story?.slides.length ?? 1) - 1)];

  function go(next: number) {
    if (!story) return;
    if (next >= story.slides.length) {
      if (signedIn) act({ type: "seeStory", username: story.username }).catch(() => undefined);
      if (index < stories.length - 1) onIndex(index + 1);
      else onClose();
      return;
    }
    if (next < 0) {
      if (index > 0) onIndex(index - 1);
      return;
    }
    setCursor({ index, slide: next });
  }

  useEffect(() => {
    const timer = window.setTimeout(() => go(slide + 1), 4800);
    return () => window.clearTimeout(timer);
    // Advance from the slide the viewer is actually on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slide, index]);

  if (!story || !current) return null;

  function react(key: (typeof FLOATS)[number]["key"]) {
    floatId.current += 1;
    const id = floatId.current;
    const x = 18 + ((id * 17) % 64);
    setFloats((items) => [...items, { id, key, x }]);
    window.setTimeout(() => setFloats((items) => items.filter((item) => item.id !== id)), 900);
    const persist = FLOATS.find((item) => item.key === key)?.persist;
    if (signedIn && persist) {
      act({ type: "react", targetType: current.kind, targetId: current.id, emoji: persist }).catch(() => undefined);
    }
  }

  const cookHref = current.recipeSlug ? `/recipes/${current.recipeSlug}/cook` : current.href;
  const remixHref = current.recipeSlug ? `/recipes/new?from=${current.recipeSlug}` : current.href;

  return (
    <div className="fixed inset-0 z-[90] bg-black text-white">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={current.image} alt={current.imageAlt} className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-black/70" />
      <div className="relative flex h-full flex-col">
        <div className="flex gap-1 px-3 pt-3">
          {story.slides.map((item, itemIndex) => (
            <span key={item.id} className={`h-1 flex-1 rounded-full ${itemIndex <= slide ? "bg-white" : "bg-white/35"}`} />
          ))}
        </div>
        <div className="flex items-center justify-between px-4 py-3">
          <p className="font-semibold">
            {story.displayName}
          </p>
          <button type="button" className="grid h-9 w-9 place-items-center" onClick={onClose} aria-label="Close">
            <CloseIcon size={18} />
          </button>
        </div>
        <div className="relative flex-1">
          <button type="button" className="absolute inset-y-0 left-0 w-1/2" aria-label="Previous" onClick={() => go(slide - 1)} />
          <button type="button" className="absolute inset-y-0 right-0 w-1/2" aria-label="Next" onClick={() => go(slide + 1)} />
          {floats.map((float) => {
            const Icon = FLOATS.find((item) => item.key === float.key)?.icon ?? FlameIcon;
            return (
              <span key={float.id} className="pointer-events-none absolute bottom-8 text-white" style={{ left: `${float.x}%`, animation: "float-up 0.9s ease-out both" }}>
                <Icon size={32} />
              </span>
            );
          })}
        </div>
        <div className="space-y-3 px-4 pb-8">
          <p className="font-display text-3xl leading-tight">{current.title}</p>
          <div className="flex gap-2">
            {FLOATS.map((item) => (
              <button key={item.key} type="button" aria-label={item.label} className="tap grid h-11 w-11 place-items-center rounded-full bg-white/15 backdrop-blur" onClick={() => react(item.key)}>
                <item.icon size={20} />
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <Link href={cookHref} className="btn btn-primary flex-1 py-3">
              Cook this
            </Link>
            <Link href={signedIn ? remixHref : `/sign-in?next=${encodeURIComponent(remixHref)}`} className="btn bg-white text-ink flex-1 py-3">
              Remix this
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

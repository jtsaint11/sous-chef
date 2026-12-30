"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronIcon, VolumeIcon, VolumeOffIcon } from "@/components/icons";
import { setFeedMuted, useFeedMuted } from "@/lib/feed-sound";
import { tap } from "@/lib/haptics";
import { posterPath } from "@/lib/media-url";
import { claimStepVideo, registerStepVideo } from "@/lib/step-playback";
import type { Slide } from "@/lib/types";

export function Carousel({ slides, label, playing }: { slides: Slide[]; label: string; playing?: boolean }) {
  const scroller = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const media = slides.length ? slides : [];

  useEffect(() => {
    const root = scroller.current;
    if (!root) return;
    const slidesIn = [...root.querySelectorAll<HTMLElement>("[data-slide]")];
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (!visible) return;
        const next = slidesIn.indexOf(visible.target as HTMLElement);
        if (next >= 0) setIndex(next);
      },
      { root, threshold: 0.35 },
    );
    for (const slide of slidesIn) observer.observe(slide);
    return () => observer.disconnect();
  }, [media.length]);

  function go(next: number) {
    const root = scroller.current;
    if (!root) return;
    root.scrollTo({ left: next * root.clientWidth, behavior: "smooth" });
    tap(8);
  }

  if (!media.length) return null;
  return (
    <div className="group relative">
      <div
        ref={scroller}
        className="flex snap-x snap-mandatory overflow-x-auto scroll-smooth no-scrollbar"
        onScroll={() => {
          const root = scroller.current;
          if (!root || root.clientWidth === 0) return;
          const next = Math.round(root.scrollLeft / root.clientWidth);
          setIndex((current) => (current === next ? current : next));
        }}
      >
        {media.map((slide, slideIndex) => (
          <div key={`${slide.url}-${slideIndex}`} data-slide className="relative w-full shrink-0 snap-start snap-always">
            {slide.kind === "video" ? <FeedVideo src={slide.url} active={index === slideIndex && (playing ?? true)} gated={playing !== undefined} preloadNext={slideIndex === index || slideIndex === index + 1} label={slide.alt || label} /> : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={slide.url} alt={slide.alt || label} className="aspect-[4/5] w-full object-cover md:aspect-square" />
            )}
          </div>
        ))}
      </div>
      {media.length > 1 ? (
        <>
          <p className="nums pointer-events-none absolute right-3 top-3 rounded-full bg-black/55 px-2 py-0.5 text-[11px] text-white">
            {index + 1}/{media.length}
          </p>
          <button type="button" aria-label="Previous slide" className="absolute left-3 top-1/2 hidden h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-white/80 text-ink opacity-0 shadow-sm backdrop-blur-md transition-opacity group-hover:opacity-100 md:grid" onClick={(event) => { event.stopPropagation(); go(Math.max(0, index - 1)); }}>
            <ChevronIcon dir="left" size={18} />
          </button>
          <button type="button" aria-label="Next slide" className="absolute right-3 top-1/2 hidden h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-white/80 text-ink opacity-0 shadow-sm backdrop-blur-md transition-opacity group-hover:opacity-100 md:grid" onClick={(event) => { event.stopPropagation(); go(Math.min(media.length - 1, index + 1)); }}>
            <ChevronIcon dir="right" size={18} />
          </button>
        </>
      ) : null}
      {media.length > 1 ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 z-10 flex justify-center gap-1">
          {media.map((slide, dot) => (
            <span key={`${slide.url}-dot`} className={`h-1.5 w-1.5 rounded-full ${dot === index ? "bg-[#E85D04]" : "bg-white/45"}`} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function FeedVideo({ src, active, gated, preloadNext, label }: { src: string; active: boolean; gated: boolean; preloadNext: boolean; label: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const muted = useFeedMuted();
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const started = useRef(false);
  const poster = posterPath(src);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    return registerStepVideo(video);
  }, [src]);

  useEffect(() => {
    const node = box.current;
    const video = ref.current;
    if (!node || !video) return;
    started.current = false;
    const sync = (visible: boolean) => {
      const allowed = visible && active && document.visibilityState === "visible";
      if (allowed) {
        claimStepVideo(video);
        void video.play().catch(() => undefined);
      } else video.pause();
    };
    const onReady = () => {
      const visible = gated ? active : node.getBoundingClientRect().bottom > 0 && node.getBoundingClientRect().top < window.innerHeight;
      if (started.current) return;
      if (visible && active && document.visibilityState === "visible" && video.paused) {
        claimStepVideo(video);
        void video.play().catch(() => undefined);
      }
    };
    video.addEventListener("canplay", onReady);
    video.addEventListener("loadeddata", onReady);
    const onVisibility = () => sync(gated ? active : node.getBoundingClientRect().bottom > 0 && node.getBoundingClientRect().top < window.innerHeight);
    document.addEventListener("visibilitychange", onVisibility);
    if (gated) {
      sync(active);
      return () => {
        video.removeEventListener("canplay", onReady);
        video.removeEventListener("loadeddata", onReady);
        document.removeEventListener("visibilitychange", onVisibility);
      };
    }
    const observer = new IntersectionObserver(
      ([entry]) => sync(Boolean(entry?.isIntersecting)),
      { threshold: 0.3 },
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      video.removeEventListener("canplay", onReady);
      video.removeEventListener("loadeddata", onReady);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [active, gated]);

  return (
    <div ref={box} className="relative bg-black">
      <video
        ref={ref}
        src={src}
        poster={poster || undefined}
        muted={muted}
        loop
        playsInline
        preload={preloadNext ? "auto" : "metadata"}
        aria-label={label}
        className="aspect-[4/5] w-full object-cover md:aspect-square"
        onPlaying={() => {
          started.current = true;
          setReady(true);
        }}
        onWaiting={() => setReady(false)}
        onTimeUpdate={(event) => {
          const video = event.currentTarget;
          if (video.duration) setProgress(video.currentTime / video.duration);
        }}
      />
      {poster && !ready ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={poster} alt="" className="pointer-events-none absolute inset-0 h-full w-full object-cover" />
      ) : null}
      <button
        type="button"
        aria-label={muted ? "Unmute" : "Mute"}
        className="absolute bottom-3 right-3 z-10 grid h-9 w-9 place-items-center rounded-full bg-black/55 text-white"
        onClick={(event) => {
          event.stopPropagation();
          setFeedMuted(!muted);
          tap(8);
        }}
      >
        {muted ? <VolumeOffIcon size={16} /> : <VolumeIcon size={16} />}
      </button>
      <span className="absolute inset-x-0 bottom-0 h-0.5 bg-white/30">
        <span className="block h-full bg-white" style={{ width: `${progress * 100}%` }} />
      </span>
    </div>
  );
}

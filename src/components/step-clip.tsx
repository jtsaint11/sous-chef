"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { CloseIcon, CollapseIcon, ExpandIcon, PauseIcon, PlayIcon, VolumeIcon, VolumeOffIcon } from "@/components/icons";
import { clock } from "@/lib/format";
import { posterPath } from "@/lib/media-url";
import { claimStepVideo, registerStepVideo } from "@/lib/step-playback";
import { objectPosition } from "@/lib/focal";
import type { StepClip as Clip } from "@/lib/types";

const durationCache = new Map<string, string>();
let durationChain = Promise.resolve();

function probeClipDuration(src: string) {
  const cached = durationCache.get(src);
  if (cached) return Promise.resolve(cached);
  const task = durationChain.then(
    () =>
      new Promise<string>((resolve) => {
        const known = durationCache.get(src);
        if (known) {
          resolve(known);
          return;
        }
        const video = document.createElement("video");
        video.preload = "metadata";
        video.muted = true;
        video.playsInline = true;
        const finish = (label: string) => {
          video.removeAttribute("src");
          video.load();
          if (label) durationCache.set(src, label);
          resolve(label);
        };
        const timer = window.setTimeout(() => finish(""), 4000);
        video.onloadedmetadata = () => {
          window.clearTimeout(timer);
          finish(Number.isFinite(video.duration) && video.duration > 0 ? clock(Math.round(video.duration)) : "");
        };
        video.onerror = () => {
          window.clearTimeout(timer);
          finish("");
        };
        video.src = src;
      }),
  );
  durationChain = task.then(() => undefined, () => undefined);
  return task;
}

function useClipDuration(src: string, enabled: boolean) {
  const [label, setLabel] = useState(() => durationCache.get(src) ?? "");
  useEffect(() => {
    if (!enabled || !src) return;
    let live = true;
    void probeClipDuration(src).then((next) => {
      if (live && next) setLabel(next);
    });
    return () => {
      live = false;
    };
  }, [enabled, src]);
  return label;
}

export function StepMediaView({ clip, cook = false }: { clip: Clip; cook?: boolean }) {
  if (clip.kind === "image") {
    return (
      <div className={`overflow-hidden bg-black ${cook ? "h-full w-full" : "mt-3"}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={clip.videoUrl} alt="" className={`mx-auto w-full object-contain ${cook ? "h-full max-h-full" : "max-h-[70vh]"}`} />
      </div>
    );
  }
  return <StepClip src={clip.videoUrl} poster={clip.posterUrl} loop={cook} cook={cook} />;
}

export function StepClip({
  src,
  poster,
  loop = false,
  cook = false,
  compact = false,
  focalX = 50,
  focalY = 50,
}: {
  src: string;
  poster?: string | null;
  loop?: boolean;
  cook?: boolean;
  compact?: boolean;
  focalX?: number;
  focalY?: number;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(cook);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [duration, setDuration] = useState("");
  const [ratio, setRatio] = useState<string>("16 / 9");
  const posterSrc = poster || posterPath(src) || undefined;
  const framed = compact || cook;
  const cropStyle = framed ? { objectPosition: objectPosition(focalX, focalY) } : undefined;
  const pendingPlay = useRef(false);
  const holdPause = useRef(false);
  const [armed, setArmed] = useState(!compact || cook);
  const durationHint = useClipDuration(src, compact && !armed);

  function applyRatio(video: HTMLVideoElement | null) {
    if (video && video.videoWidth > 0 && video.videoHeight > 0) {
      setRatio(`${video.videoWidth} / ${video.videoHeight}`);
    }
    if (video && Number.isFinite(video.duration) && video.duration > 0) {
      setDuration(clock(Math.round(video.duration)));
    }
  }

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    applyRatio(video);
    return registerStepVideo(video);
  }, [armed, src]);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    video.muted = muted;
  }, [muted]);

  useEffect(() => {
    const video = ref.current;
    if (!video || !cook) return;
    holdPause.current = false;
    video.muted = true;
    claimStepVideo(video);
    void video.play().then(() => setPlaying(true)).catch(() => undefined);
  }, [cook, src]);

  useEffect(() => {
    if (!expanded) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setExpanded(false);
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [expanded]);

  function armAndPlay() {
    pendingPlay.current = true;
    holdPause.current = false;
    flushSync(() => setArmed(true));
    playNow();
  }

  function playNow() {
    const video = ref.current;
    if (!video) return;
    claimStepVideo(video);
    video.muted = muted;
    holdPause.current = false;
    pendingPlay.current = true;
    const attempt = video.play();
    if (attempt) {
      void attempt
        .then(() => {
          pendingPlay.current = false;
          setPlaying(true);
          setStarted(true);
        })
        .catch(() => {
          pendingPlay.current = true;
        });
    }
  }

  function togglePlay() {
    const video = ref.current;
    if (!video) return;
    if (!armed) {
      armAndPlay();
      return;
    }
    if (video.paused) playNow();
    else {
      pendingPlay.current = false;
      holdPause.current = true;
      video.pause();
      setPlaying(false);
    }
  }

  const frameClass = expanded
    ? "fixed inset-0 z-[91] flex items-center justify-center bg-black px-3 py-16"
      : compact
      ? "relative h-[252px] w-full overflow-hidden rounded-[16px] bg-[#1c1917] sm:h-[296px]"
      : `relative overflow-hidden bg-[#1c1917] ${cook ? "h-full w-full" : "w-full"}`;

  return (
    <div className={`flex justify-center ${cook ? "h-full w-full" : compact ? "" : "mt-3"}`}>
      {expanded ? <div className={compact ? "h-[252px] w-full sm:h-[296px]" : "w-full"} style={compact ? undefined : { aspectRatio: ratio }} /> : null}
      {expanded && typeof document !== "undefined"
        ? createPortal(
            <button
              type="button"
              aria-label="Close expanded clip"
              className="fixed inset-0 z-[90] bg-black/92"
              onClick={() => setExpanded(false)}
            />,
            document.body,
          )
        : null}
      <div className={frameClass} style={expanded || compact || cook ? undefined : { aspectRatio: ratio }}>
        {!armed ? (
          <>
            {posterSrc ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={posterSrc}
                alt=""
                className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                style={cropStyle}
              />
            ) : (
              <video
                src={src}
                muted
                playsInline
                preload="metadata"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                style={cropStyle}
              />
            )}
            <button
              type="button"
              aria-label="Play clip"
              className="absolute inset-0 z-10 grid place-items-center bg-black/10 text-white"
              onClick={armAndPlay}
            >
              <span className="grid h-14 w-14 place-items-center rounded-full bg-[rgba(255,255,255,0.86)] text-[#1c1917] shadow-[0_1px_10px_rgba(0,0,0,0.18)]">
                <PlayIcon size={26} />
              </span>
            </button>
            {durationHint ? (
              <span className="nums pointer-events-none absolute bottom-3 left-3 z-20 inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-semibold text-white">
                <PlayIcon size={10} />
                {durationHint}
              </span>
            ) : null}
            <button
              type="button"
              aria-label="Expand clip"
              className="absolute right-3 top-3 z-20 grid h-8 w-8 place-items-center rounded-full bg-black/45 text-white"
              onClick={() => {
                flushSync(() => setArmed(true));
                setExpanded(true);
              }}
            >
              <ExpandIcon size={15} />
            </button>
            <div className="absolute bottom-3 right-3 z-20 flex gap-2">
              <button
                type="button"
                aria-label="Play clip"
                className="grid h-9 w-9 place-items-center rounded-full bg-black/55 text-white"
                onClick={armAndPlay}
              >
                <PlayIcon size={16} />
              </button>
              <span className="grid h-9 w-9 place-items-center rounded-full bg-black/55 text-white">
                <VolumeOffIcon size={16} />
              </span>
            </div>
          </>
        ) : null}
        {armed && posterSrc && !started ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={posterSrc}
            alt=""
            className={`pointer-events-none absolute inset-0 h-full w-full ${framed && !expanded ? "object-cover" : "object-contain"}`}
            style={framed && !expanded ? cropStyle : undefined}
          />
        ) : null}
        {armed ? (
        <video
          ref={ref}
          src={src}
          poster={posterSrc}
          muted={muted}
          loop={loop}
          playsInline
          autoPlay={cook}
          preload="auto"
          controls={false}
          className={`relative block bg-black ${
            expanded
              ? "max-h-full max-w-full object-contain"
                : framed
                ? "h-full w-full object-cover"
                : "max-h-[70vh] w-full object-contain"
          }`}
          style={
            expanded
              ? undefined
              : framed
                ? cropStyle
                : { aspectRatio: ratio }
          }
          onLoadedMetadata={(event) => applyRatio(event.currentTarget)}
          onPlay={() => {
            const video = ref.current;
            if (video) claimStepVideo(video);
            setPlaying(true);
            setStarted(true);
          }}
          onPause={() => setPlaying(false)}
          onCanPlay={() => {
            const video = ref.current;
            if (!video) return;
            if ((cook && !holdPause.current) || pendingPlay.current) {
              claimStepVideo(video);
              void video.play().then(() => {
                pendingPlay.current = false;
                setPlaying(true);
                setStarted(true);
              }).catch(() => undefined);
            }
          }}
          onEnded={() => {
            const video = ref.current;
            if (!video || !loop) {
              setPlaying(false);
              return;
            }
            video.currentTime = 0;
            void video.play().catch(() => undefined);
          }}
        />
        ) : null}
        {armed && !playing ? (
          <button
            type="button"
            aria-label="Play clip"
            className="absolute inset-0 z-10 grid place-items-center bg-black/10 text-white"
            onClick={togglePlay}
          >
            <span className={`grid place-items-center rounded-full ${compact && !expanded ? "h-14 w-14 bg-[rgba(255,255,255,0.86)] text-[#1c1917] shadow-[0_1px_10px_rgba(0,0,0,0.18)]" : "h-14 w-14 bg-black/60"}`}>
              <PlayIcon size={26} />
            </span>
          </button>
        ) : armed ? (
          <button type="button" aria-label="Pause clip" className="absolute inset-0 z-10" onClick={togglePlay} />
        ) : null}
        {armed && compact && duration && !playing ? (
          <span className="nums pointer-events-none absolute bottom-3 left-3 z-20 inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-semibold text-white">
            <PlayIcon size={10} />
            {duration}
          </span>
        ) : null}
        {armed && compact ? (
          <button
            type="button"
            aria-label={expanded ? "Exit full screen" : "Expand clip"}
            className="absolute right-3 top-3 z-20 grid h-8 w-8 place-items-center rounded-full bg-black/45 text-white"
            onClick={() => setExpanded((value) => !value)}
          >
            {expanded ? <CollapseIcon size={15} /> : <ExpandIcon size={15} />}
          </button>
        ) : null}
        {armed ? (
        <div className={`absolute z-20 flex gap-2 ${compact ? "bottom-3 right-3" : "bottom-3 right-3"}`}>
          <button
            type="button"
            aria-label={playing ? "Pause clip" : "Play clip"}
            className="grid h-9 w-9 place-items-center rounded-full bg-black/55 text-white"
            onClick={togglePlay}
          >
            {playing ? <PauseIcon size={16} /> : <PlayIcon size={16} />}
          </button>
          <button
            type="button"
            aria-label={muted ? "Unmute clip" : "Mute clip"}
            className="grid h-9 w-9 place-items-center rounded-full bg-black/55 text-white"
            onClick={() => {
              const next = !muted;
              setMuted(next);
              const video = ref.current;
              if (video) video.muted = next;
            }}
          >
            {muted ? <VolumeOffIcon size={16} /> : <VolumeIcon size={16} />}
          </button>
        </div>
        ) : null}
        {expanded ? (
          <button
            type="button"
            aria-label="Close"
            className="absolute right-4 top-4 z-20 grid h-10 w-10 place-items-center rounded-full bg-white/12 text-white"
            onClick={() => setExpanded(false)}
          >
            <CloseIcon size={18} />
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function StepClipStrip({ clips }: { clips: Clip[] }) {
  if (!clips.length) return null;
  return (
    <div className="mt-3 flex flex-col gap-3">
      {clips.map((clip, index) =>
        clip.kind === "image" ? (
          <StepPhoto key={`${clip.videoUrl}-${index}`} src={clip.videoUrl} focalX={clip.focalX} focalY={clip.focalY} />
        ) : (
          <StepClip key={`${clip.videoUrl}-${index}`} src={clip.videoUrl} poster={clip.posterUrl} compact focalX={clip.focalX} focalY={clip.focalY} />
        ),
      )}
    </div>
  );
}

function StepPhoto({ src, focalX = 50, focalY = 50 }: { src: string; focalX?: number; focalY?: number }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        aria-label="View step photo"
        className="relative h-[252px] w-full overflow-hidden rounded-[16px] bg-[#1c1917] sm:h-[296px]"
        onClick={() => setOpen(true)}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="" className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: objectPosition(focalX, focalY) }} />
      </button>
      {open && typeof document !== "undefined"
        ? createPortal(
            <div className="fixed inset-0 z-[90] flex flex-col bg-black/92" role="dialog" aria-modal="true" aria-label="Step photo">
              <div className="flex items-center justify-end px-4 py-3">
                <button
                  type="button"
                  aria-label="Close"
                  className="grid h-10 w-10 place-items-center rounded-full bg-white/12 text-white"
                  onClick={() => setOpen(false)}
                >
                  <CloseIcon size={18} />
                </button>
              </div>
              <button type="button" className="flex min-h-0 flex-1 items-center justify-center px-4 pb-8" onClick={() => setOpen(false)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="" className="max-h-[82vh] w-auto max-w-full object-contain" />
              </button>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

export function StepClipReel({ clips, nextClips = [] }: { clips: Clip[]; nextClips?: Clip[] }) {
  const [index, setIndex] = useState(0);
  const clip = clips[index] ?? clips[0];
  const upcoming = clips[index + 1] ?? nextClips[0];

  if (!clip) return null;

  function jump(next: number) {
    if (!clips.length) return;
    setIndex((next + clips.length) % clips.length);
  }

  return (
    <div className="relative h-full w-full">
      {clip.kind === "image" ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={clip.videoUrl} alt="" className="h-full w-full object-cover" style={{ objectPosition: objectPosition(clip.focalX, clip.focalY) }} />
      ) : (
        <StepClip key={clip.videoUrl} src={clip.videoUrl} poster={clip.posterUrl} loop cook focalX={clip.focalX} focalY={clip.focalY} />
      )}
      {upcoming?.kind === "video" ? (
        <>
          <link rel="preload" as="video" href={upcoming.videoUrl} />
          <video className="hidden" src={upcoming.videoUrl} preload="auto" muted playsInline />
        </>
      ) : null}
      {clips.length > 1 ? (
        <div className="absolute bottom-3 left-3 z-20 flex gap-1.5">
          {clips.map((item, itemIndex) => (
            <button
              key={`${item.videoUrl}-${itemIndex}`}
              type="button"
              aria-label={item.kind === "image" ? `Show photo ${itemIndex + 1}` : `Play clip ${itemIndex + 1}`}
              className={`h-2.5 rounded-full ${itemIndex === index ? "w-6 bg-white" : "w-2.5 bg-white/45"}`}
              onClick={() => jump(itemIndex)}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

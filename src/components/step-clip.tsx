"use client";

import { useEffect, useRef, useState } from "react";
import { VolumeIcon, VolumeOffIcon } from "@/components/icons";
import { posterPath } from "@/lib/media-url";
import type { StepClip as Clip } from "@/lib/types";

export function StepMediaView({ clip, cook = false }: { clip: Clip; cook?: boolean }) {
  if (clip.kind === "image") {
    return (
      <div className={`overflow-hidden bg-black ${cook ? "mt-6" : "mt-3"}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={clip.videoUrl} alt="" className={`w-full object-cover ${cook ? "max-h-[46vh]" : "aspect-video"}`} />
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
}: {
  src: string;
  poster?: string | null;
  loop?: boolean;
  cook?: boolean;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);
  const posterSrc = poster || posterPath(src) || undefined;

  useEffect(() => {
    const video = ref.current;
    if (!video || !cook) return;
    video.muted = muted;
    void video.play().catch(() => undefined);
  }, [cook, muted, src]);

  return (
    <div className={`relative w-full overflow-hidden bg-[#1c1917] ${cook ? "mt-6" : "mt-3"}`}>
      {posterSrc ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={posterSrc} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : null}
      <video
        ref={ref}
        src={src}
        poster={posterSrc}
        muted={muted}
        loop={loop}
        playsInline
        autoPlay={cook}
        preload="auto"
        controls={!cook}
        className={`relative w-full object-cover ${cook ? "max-h-[46vh]" : "aspect-video"}`}
        onCanPlay={() => {
          const video = ref.current;
          if (!video || !cook) return;
          void video.play().catch(() => undefined);
        }}
        onEnded={() => {
          const video = ref.current;
          if (!video || !loop) return;
          video.currentTime = 0;
          void video.play().catch(() => undefined);
        }}
        onClick={() => {
          const video = ref.current;
          if (!video || !cook) return;
          if (video.paused) void video.play().catch(() => undefined);
          else video.pause();
        }}
      />
      {cook ? (
        <button
          type="button"
          aria-label={muted ? "Unmute clip" : "Mute clip"}
          className="absolute bottom-3 right-3 grid h-9 w-9 place-items-center rounded-full bg-black/55 text-white"
          onClick={() => setMuted((value) => !value)}
        >
          {muted ? <VolumeOffIcon size={16} /> : <VolumeIcon size={16} />}
        </button>
      ) : null}
    </div>
  );
}

export function StepClipStrip({ clips }: { clips: Clip[] }) {
  if (!clips.length) return null;
  if (clips.length === 1) return <StepMediaView clip={clips[0]} />;
  return (
    <div className="no-scrollbar mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto">
      {clips.map((clip, index) => (
        <div key={`${clip.videoUrl}-${index}`} className="w-[min(100%,28rem)] shrink-0 snap-start">
          <StepMediaView clip={clip} />
        </div>
      ))}
    </div>
  );
}

export function StepClipReel({ clips, nextClips = [] }: { clips: Clip[]; nextClips?: Clip[] }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [index, setIndex] = useState(0);
  const [muted, setMuted] = useState(true);
  const clip = clips[index] ?? clips[0];
  const upcoming = clips[index + 1] ?? nextClips[0];

  useEffect(() => {
    const video = ref.current;
    if (!video || !clip || clip.kind === "image") return;
    video.muted = muted;
    void video.play().catch(() => undefined);
  }, [clip, muted]);

  if (!clip) return null;

  function jump(next: number) {
    if (!clips.length) return;
    setIndex((next + clips.length) % clips.length);
  }

  return (
    <div className="relative mt-6 w-full overflow-hidden bg-[#1c1917]">
      {clip.kind === "image" ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={clip.videoUrl} alt="" className="max-h-[46vh] w-full object-cover" />
      ) : (
        <>
          {clip.posterUrl || posterPath(clip.videoUrl) ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={clip.posterUrl || posterPath(clip.videoUrl)} alt="" className="absolute inset-0 h-full w-full object-cover" />
          ) : null}
          <video
            ref={ref}
            key={clip.videoUrl}
            src={clip.videoUrl}
            poster={clip.posterUrl || posterPath(clip.videoUrl) || undefined}
            muted={muted}
            loop
            playsInline
            autoPlay
            preload="auto"
            className="relative max-h-[46vh] w-full object-cover"
            onCanPlay={() => {
              const video = ref.current;
              if (video) void video.play().catch(() => undefined);
            }}
            onEnded={() => {
              const video = ref.current;
              if (!video) return;
              video.currentTime = 0;
              void video.play().catch(() => undefined);
            }}
            onClick={() => {
              const video = ref.current;
              if (!video) return;
              if (video.paused) void video.play().catch(() => undefined);
              else video.pause();
            }}
          />
        </>
      )}
      {upcoming?.kind === "video" ? (
        <>
          <link rel="preload" as="video" href={upcoming.videoUrl} />
          <video className="hidden" src={upcoming.videoUrl} preload="auto" muted playsInline />
        </>
      ) : null}
      {clip.kind === "video" ? (
        <button
          type="button"
          aria-label={muted ? "Unmute clip" : "Mute clip"}
          className="absolute bottom-3 right-3 grid h-9 w-9 place-items-center rounded-full bg-black/55 text-white"
          onClick={() => setMuted((value) => !value)}
        >
          {muted ? <VolumeOffIcon size={16} /> : <VolumeIcon size={16} />}
        </button>
      ) : null}
      {clips.length > 1 ? (
        <div className="absolute bottom-3 left-3 flex gap-1.5">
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

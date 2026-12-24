"use client";

import { useEffect, useRef, useState } from "react";
import { VolumeIcon, VolumeOffIcon } from "@/components/icons";
import { posterPath } from "@/lib/media-url";
import type { StepClip as Clip } from "@/lib/types";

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
    <div className={`relative overflow-hidden bg-black ${cook ? "mt-6" : "mt-3"}`}>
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
        className={`w-full object-cover ${cook ? "max-h-[46vh]" : "aspect-video"}`}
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
  if (clips.length === 1) return <StepClip src={clips[0].videoUrl} poster={clips[0].posterUrl} />;
  return (
    <div className="no-scrollbar mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto">
      {clips.map((clip, index) => (
        <div key={`${clip.videoUrl}-${index}`} className="w-[min(100%,28rem)] shrink-0 snap-start">
          <StepClip src={clip.videoUrl} poster={clip.posterUrl} />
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
    if (!video || !clip) return;
    video.muted = muted;
    void video.play().catch(() => undefined);
  }, [clip, muted]);

  if (!clip) return null;

  function jump(next: number) {
    if (!clips.length) return;
    setIndex((next + clips.length) % clips.length);
  }

  return (
    <div className="relative mt-6 overflow-hidden bg-black">
      <video
        ref={ref}
        key={clip.videoUrl}
        src={clip.videoUrl}
        poster={clip.posterUrl || posterPath(clip.videoUrl) || undefined}
        muted={muted}
        playsInline
        autoPlay
        preload="auto"
        className="max-h-[46vh] w-full object-cover"
        onEnded={() => jump(index + 1)}
        onClick={() => {
          const video = ref.current;
          if (!video) return;
          if (video.paused) void video.play().catch(() => undefined);
          else video.pause();
        }}
      />
      {upcoming ? <video className="hidden" src={upcoming.videoUrl} preload="auto" muted playsInline /> : null}
      <button
        type="button"
        aria-label={muted ? "Unmute clip" : "Mute clip"}
        className="absolute bottom-3 right-3 grid h-9 w-9 place-items-center rounded-full bg-black/55 text-white"
        onClick={() => setMuted((value) => !value)}
      >
        {muted ? <VolumeOffIcon size={16} /> : <VolumeIcon size={16} />}
      </button>
      {clips.length > 1 ? (
        <div className="absolute bottom-3 left-3 flex gap-1.5">
          {clips.map((item, itemIndex) => (
            <button
              key={`${item.videoUrl}-${itemIndex}`}
              type="button"
              aria-label={`Play clip ${itemIndex + 1}`}
              className={`h-2.5 rounded-full ${itemIndex === index ? "w-6 bg-white" : "w-2.5 bg-white/45"}`}
              onClick={() => jump(itemIndex)}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

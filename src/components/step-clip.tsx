"use client";

import { useEffect, useRef, useState } from "react";
import { VolumeIcon, VolumeOffIcon } from "@/components/icons";
import { posterPath } from "@/lib/media-url";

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

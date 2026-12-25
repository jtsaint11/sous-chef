"use client";

import { useState } from "react";
import { PlayIcon } from "@/components/icons";
import { looksLikeVideo, posterPath } from "@/lib/media-url";

export function MediaThumb({
  src,
  alt,
  className = "",
  video = false,
}: {
  src: string;
  alt: string;
  className?: string;
  video?: boolean;
}) {
  const isVideo = video || looksLikeVideo(src);
  const poster = isVideo ? posterPath(src) : "";
  const [posterFailed, setPosterFailed] = useState(false);
  return (
    <div className={`relative overflow-hidden bg-chip ${className}`}>
      {isVideo && poster && !posterFailed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={poster} alt={alt} className="absolute inset-0 h-full w-full object-cover" onError={() => setPosterFailed(true)} />
      ) : isVideo ? (
        <video
          src={`${src}#t=0.1`}
          muted
          playsInline
          preload="metadata"
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} className="absolute inset-0 h-full w-full object-cover" />
      )}
      {isVideo ? (
        <span className="pointer-events-none absolute bottom-1.5 right-1.5 grid h-6 w-6 place-items-center rounded-full bg-black/70 text-white">
          <PlayIcon size={12} />
        </span>
      ) : null}
    </div>
  );
}

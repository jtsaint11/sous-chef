"use client";

import { useEffect, useRef, useState } from "react";
import { PauseIcon, PlayIcon, VolumeIcon, VolumeOffIcon } from "@/components/icons";
import { posterPath } from "@/lib/media-url";
import { claimStepVideo, registerStepVideo } from "@/lib/step-playback";
import type { StepClip as Clip } from "@/lib/types";

export function StepMediaView({ clip, cook = false }: { clip: Clip; cook?: boolean }) {
  if (clip.kind === "image") {
    return (
      <div className={`overflow-hidden bg-black ${cook ? "mt-6" : "mt-3"}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={clip.videoUrl} alt="" className={`mx-auto max-h-[70vh] w-full object-contain ${cook ? "max-h-[46vh]" : ""}`} />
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
  const [muted, setMuted] = useState(cook);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [ratio, setRatio] = useState<string>("16 / 9");
  const posterSrc = poster || posterPath(src) || undefined;
  const pendingPlay = useRef(false);
  const holdPause = useRef(false);

  function applyRatio(video: HTMLVideoElement | null) {
    if (video && video.videoWidth > 0 && video.videoHeight > 0) {
      setRatio(`${video.videoWidth} / ${video.videoHeight}`);
    }
  }

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    applyRatio(video);
    return registerStepVideo(video);
  }, [src]);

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
    if (video.paused) playNow();
    else {
      pendingPlay.current = false;
      holdPause.current = true;
      video.pause();
      setPlaying(false);
    }
  }

  return (
    <div className={`flex justify-center ${cook ? "" : "mt-3"}`}>
    <div
      className={`relative overflow-hidden bg-[#1c1917] ${cook ? "h-[50vh] max-w-full" : "w-full"}`}
      style={{ aspectRatio: ratio }}
    >
      {posterSrc && !started ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={posterSrc} alt="" className="pointer-events-none absolute inset-0 h-full w-full object-contain" />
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
        controls={false}
        className={`relative block bg-black object-contain ${cook ? "h-full w-full" : "max-h-[70vh] w-full"}`}
        style={{ aspectRatio: ratio }}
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
      {!playing ? (
        <button
          type="button"
          aria-label="Play clip"
          className="absolute inset-0 z-10 grid place-items-center bg-black/20 text-white"
          onClick={togglePlay}
        >
          <span className="grid h-14 w-14 place-items-center rounded-full bg-black/60">
            <PlayIcon size={26} />
          </span>
        </button>
      ) : (
        <button type="button" aria-label="Pause clip" className="absolute inset-0 z-10" onClick={togglePlay} />
      )}
      <div className="absolute bottom-3 right-3 z-20 flex gap-2">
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
    </div>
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
  const [index, setIndex] = useState(0);
  const clip = clips[index] ?? clips[0];
  const upcoming = clips[index + 1] ?? nextClips[0];

  if (!clip) return null;

  function jump(next: number) {
    if (!clips.length) return;
    setIndex((next + clips.length) % clips.length);
  }

  return (
    <div className="relative mt-3 w-full sm:mt-6">
      {clip.kind === "image" ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={clip.videoUrl} alt="" className="mx-auto max-h-[50vh] w-auto max-w-full object-contain" />
      ) : (
        <StepClip key={clip.videoUrl} src={clip.videoUrl} poster={clip.posterUrl} loop cook />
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

"use client";

import { useRef, type PointerEvent as ReactPointerEvent } from "react";
import { CropIcon } from "@/components/icons";
import { clampFocal, DEFAULT_FOCAL, objectPosition } from "@/lib/focal";
import { posterPath } from "@/lib/media-url";

export function StepFrameControl({
  url,
  kind,
  focalX,
  focalY,
  onChange,
}: {
  url: string;
  kind: "image" | "video";
  focalX: number;
  focalY: number;
  onChange: (next: { focalX: number; focalY: number }) => void;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; focalX: number; focalY: number } | null>(null);
  const poster = kind === "video" ? posterPath(url) || url : url;
  const x = clampFocal(focalX);
  const y = clampFocal(focalY);
  const centered = x === DEFAULT_FOCAL && y === DEFAULT_FOCAL;

  function mediaSize() {
    const node = frame.current?.querySelector("video, img");
    if (node instanceof HTMLVideoElement && node.videoWidth && node.videoHeight) {
      return { w: node.videoWidth, h: node.videoHeight };
    }
    if (node instanceof HTMLImageElement && node.naturalWidth && node.naturalHeight) {
      return { w: node.naturalWidth, h: node.naturalHeight };
    }
    return { w: 0, h: 0 };
  }

  function overflow() {
    const box = frame.current?.getBoundingClientRect();
    const media = mediaSize();
    if (!box || media.w <= 0 || media.h <= 0) {
      return { x: Math.max(48, (box?.width ?? 240) * 0.35), y: Math.max(48, (box?.height ?? 252) * 0.35) };
    }
    const scale = Math.max(box.width / media.w, box.height / media.h);
    return {
      x: Math.max(0, media.w * scale - box.width),
      y: Math.max(0, media.h * scale - box.height),
    };
  }

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY, focalX: x, focalY: y };
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!drag.current) return;
    const room = overflow();
    const nextX = room.x > 0 ? drag.current.focalX - ((event.clientX - drag.current.x) / room.x) * 100 : drag.current.focalX;
    const nextY = room.y > 0 ? drag.current.focalY - ((event.clientY - drag.current.y) / room.y) * 100 : drag.current.focalY;
    onChange({ focalX: clampFocal(nextX), focalY: clampFocal(nextY) });
  }

  function onPointerUp() {
    drag.current = null;
  }

  return (
    <div className="mt-2">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted">
          <CropIcon size={14} />
          Drag to choose what shows in the recipe
        </p>
        <button
          type="button"
          className="editor-btn"
          disabled={centered}
          onClick={() => onChange({ focalX: DEFAULT_FOCAL, focalY: DEFAULT_FOCAL })}
        >
          Reset
        </button>
      </div>
      <div
        ref={frame}
        className="relative h-[252px] w-full cursor-grab overflow-hidden rounded-[16px] bg-[#1c1917] active:cursor-grabbing sm:h-[296px]"
        style={{ touchAction: "none" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        {kind === "video" ? (
          <video
            src={url}
            poster={poster}
            muted
            loop
            playsInline
            autoPlay
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
            style={{ objectPosition: objectPosition(x, y) }}
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={url}
            alt=""
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
            style={{ objectPosition: objectPosition(x, y) }}
          />
        )}
        <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-semibold text-white">
          Recipe window
        </span>
      </div>
    </div>
  );
}

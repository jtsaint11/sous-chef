"use client";

import { useEffect, useRef, useState } from "react";
import { emptyEdits, FILTERS, previewFilter, type MediaEdits } from "@/lib/media-edits";

const PHOTO_ASPECTS = ["original", "3:4", "4:5", "1:1", "16:9"] as const;
const VIDEO_ASPECTS = ["original", "3:4", "4:5", "9:16", "1:1"] as const;

export function MediaEditor({
  file,
  kind,
  onCancel,
  onDone,
}: {
  file: File;
  kind: "image" | "video";
  onCancel: () => void;
  onDone: (edits: MediaEdits) => void;
}) {
  const [edits, setEdits] = useState<MediaEdits>(emptyEdits);
  const [tab, setTab] = useState<"filters" | "adjust" | "crop" | "trim" | "cover">(kind === "video" ? "trim" : "filters");
  const [url, setUrl] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

  useEffect(() => {
    const next = URL.createObjectURL(file);
    // The preview URL is an external browser resource and must be created after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || kind !== "video") return;
    const onTime = () => {
      const end = edits.trimEnd > edits.trimStart ? edits.trimEnd : video.duration || 0;
      if (end && video.currentTime >= end) video.currentTime = edits.trimStart;
    };
    video.addEventListener("timeupdate", onTime);
    return () => video.removeEventListener("timeupdate", onTime);
  }, [edits.trimEnd, edits.trimStart, kind]);

  function patch(next: Partial<MediaEdits>) {
    setEdits((current) => ({ ...current, ...next }));
  }

  const aspects = kind === "video" ? VIDEO_ASPECTS : PHOTO_ASPECTS;
  const frame = edits.aspect === "original" ? undefined : edits.aspect.replace(":", " / ");

  return (
    <div className="fixed inset-0 z-[100] flex flex-col bg-[#121110] text-[#f6f3ee]">
      <div className="flex items-center justify-between px-4 py-3">
        <button type="button" className="text-sm font-semibold" onClick={onCancel}>Cancel</button>
        <p className="font-display text-lg">Edit</p>
        <button type="button" className="text-sm font-semibold text-[#e65f29]" onClick={() => onDone(edits)}>Done</button>
      </div>
      <div
        className="relative mx-auto flex min-h-0 w-full max-w-xl flex-1 items-center justify-center overflow-hidden bg-black"
        onPointerDown={(event) => {
          drag.current = { x: event.clientX, y: event.clientY, ox: edits.offsetX, oy: edits.offsetY };
        }}
        onPointerMove={(event) => {
          if (!drag.current) return;
          patch({
            offsetX: Math.max(-1, Math.min(1, drag.current.ox + (event.clientX - drag.current.x) / 160)),
            offsetY: Math.max(-1, Math.min(1, drag.current.oy + (event.clientY - drag.current.y) / 160)),
          });
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
      >
        <div className="relative max-h-full max-w-full overflow-hidden" style={{ aspectRatio: frame, width: frame ? "min(100%, 28rem)" : "100%" }}>
          {!url ? null : kind === "video" ? (
            <video
              ref={videoRef}
              src={url}
              className="h-full w-full"
              style={{
                objectFit: edits.fit === "fit" ? "contain" : "cover",
                filter: previewFilter(edits),
                transform: `rotate(${edits.rotate}deg) scale(${edits.zoom}) scaleX(${edits.flipH ? -1 : 1}) translate(${edits.offsetX * 12}%, ${edits.offsetY * 12}%)`,
              }}
              autoPlay
              loop
              muted={edits.muted}
              playsInline
            />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={url}
              alt=""
              className="h-full w-full object-cover"
              style={{
                filter: previewFilter(edits),
                transform: `rotate(${edits.rotate}deg) scale(${edits.zoom}) scaleX(${edits.flipH ? -1 : 1}) translate(${edits.offsetX * 12}%, ${edits.offsetY * 12}%)`,
              }}
            />
          )}
          {edits.vignette > 0 ? <span className="pointer-events-none absolute inset-0" style={{ boxShadow: `inset 0 0 ${40 + edits.vignette}px rgba(0,0,0,${edits.vignette / 120})` }} /> : null}
        </div>
      </div>
      <div className="flex gap-2 overflow-x-auto px-4 py-3 text-sm font-semibold">
        {(kind === "video" ? (["trim", "crop", "filters", "adjust", "cover"] as const) : (["filters", "adjust", "crop"] as const)).map((item) => (
          <button key={item} type="button" className={`rounded-full px-3 py-1.5 capitalize ${tab === item ? "bg-[#f6f3ee] text-[#121110]" : "bg-[#252220]"}`} onClick={() => setTab(item)}>
            {item === "crop" ? "Crop" : item}
          </button>
        ))}
      </div>
      <div className="max-h-[38vh] space-y-3 overflow-auto px-4 pb-6">
        {tab === "filters" ? (
          <>
            <div className="flex gap-2 overflow-x-auto">
              {FILTERS.map((filter) => (
                <button key={filter.id} type="button" className={`shrink-0 rounded-full px-3 py-1.5 text-sm ${edits.filter === filter.id ? "bg-[#e65f29] text-white" : "bg-[#252220]"}`} onClick={() => patch({ filter: filter.id })}>
                  {filter.label}
                </button>
              ))}
            </div>
            <Slider label="Intensity" value={edits.filterIntensity} min={0} max={100} onChange={(filterIntensity) => patch({ filterIntensity })} />
          </>
        ) : null}
        {tab === "adjust" ? (
          <>
            <Slider label="Brightness" value={edits.brightness} min={-50} max={50} onChange={(brightness) => patch({ brightness })} />
            <Slider label="Contrast" value={edits.contrast} min={-50} max={50} onChange={(contrast) => patch({ contrast })} />
            <Slider label="Saturation" value={edits.saturation} min={-50} max={50} onChange={(saturation) => patch({ saturation })} />
            <Slider label="Warmth" value={edits.warmth} min={-50} max={50} onChange={(warmth) => patch({ warmth })} />
            {kind === "image" ? <Slider label="Vignette" value={edits.vignette} min={0} max={100} onChange={(vignette) => patch({ vignette })} /> : null}
            <button type="button" className="text-sm font-semibold text-[#e65f29]" onClick={() => setEdits(emptyEdits())}>Reset</button>
          </>
        ) : null}
        {tab === "crop" ? (
          <>
            <div className="flex flex-wrap gap-2">
              {aspects.map((aspect) => (
                <button key={aspect} type="button" className={`rounded-full px-3 py-1.5 text-sm ${edits.aspect === aspect ? "bg-[#e65f29] text-white" : "bg-[#252220]"}`} onClick={() => patch({ aspect })}>
                  {aspect === "original" ? "Original" : aspect}
                </button>
              ))}
            </div>
            <Slider label="Zoom" value={Math.round(edits.zoom * 100)} min={100} max={300} onChange={(zoom) => patch({ zoom: zoom / 100 })} />
            <div className="flex gap-2">
              <button type="button" className="rounded-full bg-[#252220] px-3 py-1.5 text-sm" onClick={() => patch({ rotate: (((edits.rotate + 90) % 360) as MediaEdits["rotate"]) })}>Rotate 90</button>
              {kind === "image" ? (
                <button type="button" className="rounded-full bg-[#252220] px-3 py-1.5 text-sm" onClick={() => patch({ flipH: !edits.flipH })}>Flip</button>
              ) : (
                <button type="button" className="rounded-full bg-[#252220] px-3 py-1.5 text-sm" onClick={() => patch({ fit: edits.fit === "fill" ? "fit" : "fill" })}>{edits.fit === "fill" ? "Fill" : "Fit"}</button>
              )}
            </div>
          </>
        ) : null}
        {tab === "trim" ? (
          <>
            <Slider label="Start" value={Math.round(edits.trimStart * 10)} min={0} max={600} onChange={(value) => patch({ trimStart: value / 10 })} />
            <Slider label="End" value={Math.round((edits.trimEnd || 0) * 10)} min={0} max={600} onChange={(value) => patch({ trimEnd: value / 10 })} />
            <p className="text-sm text-[#a8a097]">{trimLabel(edits)}</p>
          </>
        ) : null}
        {tab === "cover" ? (
          <>
            <button type="button" className="rounded-full bg-[#252220] px-3 py-1.5 text-sm" onClick={() => patch({ muted: !edits.muted })}>{edits.muted ? "Keep audio" : "Mute"}</button>
            <Slider label="Cover frame" value={Math.round(edits.coverSec * 10)} min={0} max={600} onChange={(value) => {
              const coverSec = value / 10;
              patch({ coverSec });
              if (videoRef.current) videoRef.current.currentTime = coverSec;
            }} />
          </>
        ) : null}
      </div>
    </div>
  );
}

function Slider({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (value: number) => void }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 flex justify-between"><span>{label}</span><span className="text-[#a8a097]">{value}</span></span>
      <input className="w-full accent-[#e65f29]" type="range" min={min} max={max} value={value} onChange={(event) => onChange(Number(event.target.value))} />
    </label>
  );
}

function trimLabel(edits: MediaEdits) {
  const end = edits.trimEnd > edits.trimStart ? edits.trimEnd : edits.trimStart;
  const length = Math.max(0, end - edits.trimStart);
  return length ? `${length.toFixed(1)}s selected` : "Full clip";
}

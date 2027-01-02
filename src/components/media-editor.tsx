"use client";

import { useEffect, useRef, useState } from "react";
import { CropIcon, FlipIcon, RotateIcon, ScissorsIcon, SlidersIcon, SparkIcon, VolumeIcon, VolumeOffIcon } from "@/components/icons";
import { aspectValue, emptyEdits, FILTERS, previewFilter, type MediaEdits } from "@/lib/media-edits";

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
  const [tab, setTab] = useState<"filters" | "adjust" | "crop" | "trim" | "cover">(kind === "video" ? "trim" : "crop");
  const [adjust, setAdjust] = useState<"brightness" | "contrast" | "saturation" | "warmth" | "vignette">("brightness");
  const [url, setUrl] = useState("");
  const [duration, setDuration] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

  useEffect(() => {
    const next = URL.createObjectURL(file);
    // The preview URL is an external browser resource and must be created after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);

  useEffect(() => {
    if (kind !== "image" || !url) return;
    const image = new Image();
    image.onload = () => {
      imageRef.current = image;
      paint(canvasRef.current, image, edits);
    };
    image.src = url;
  }, [edits, kind, url]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || kind !== "video") return;
    const onTime = () => {
      const end = edits.trimEnd > edits.trimStart ? edits.trimEnd : video.duration || 0;
      if (end && video.currentTime >= end - 0.04) video.currentTime = edits.trimStart;
    };
    video.addEventListener("timeupdate", onTime);
    return () => video.removeEventListener("timeupdate", onTime);
  }, [edits.trimEnd, edits.trimStart, kind, url]);

  function patch(next: Partial<MediaEdits>) {
    setEdits((current) => ({ ...current, ...next }));
  }

  const aspects = kind === "video" ? VIDEO_ASPECTS : PHOTO_ASPECTS;
  const frame = edits.aspect === "original" ? undefined : edits.aspect.replace(":", " / ");
  const tabs = kind === "video"
    ? ([["trim", "Trim", ScissorsIcon], ["cover", "Cover", VolumeIcon], ["crop", "Crop", CropIcon], ["filters", "Filters", SparkIcon], ["adjust", "Adjust", SlidersIcon]] as const)
    : ([["crop", "Crop", CropIcon], ["filters", "Filters", SparkIcon], ["adjust", "Adjust", SlidersIcon]] as const);
  const dirty = editsDirty(edits, duration);
  const adjustValue = edits[adjust];

  return (
    <div className="fixed inset-0 z-[100] flex flex-col bg-[#121110] text-[#f6f3ee]">
      <div className="flex items-center justify-between gap-3 bg-[#121110]/95 px-4 pb-3 pt-[max(1.15rem,calc(env(safe-area-inset-top)+0.7rem))] shadow-[0_10px_24px_rgba(0,0,0,0.28)] backdrop-blur-md">
        <button type="button" className="press inline-flex min-h-10 min-w-[4.5rem] items-center justify-center rounded-full bg-white/12 px-3.5 text-sm font-semibold text-[#f6f3ee]" onClick={onCancel}>Cancel</button>
        {dirty ? (
          <button type="button" className="press inline-flex min-h-10 items-center justify-center rounded-full px-3 text-sm font-semibold text-[#a8a097]" onClick={() => setEdits({ ...emptyEdits(), trimEnd: duration })}>
            Reset
          </button>
        ) : (
          <span />
        )}
        <button type="button" className="press inline-flex min-h-10 min-w-[4.5rem] items-center justify-center rounded-full bg-[#e65f29] px-4 text-sm font-semibold text-white" onClick={() => onDone(edits)}>Done</button>
      </div>
      <div
        className="relative mx-auto flex min-h-0 w-full max-w-xl flex-1 items-center justify-center overflow-hidden bg-black"
        onPointerDown={(event) => {
          drag.current = { x: event.clientX, y: event.clientY, ox: edits.offsetX, oy: edits.offsetY };
        }}
        onPointerMove={(event) => {
          if (!drag.current) return;
          patch({
            offsetX: Math.max(-1, Math.min(1, drag.current.ox + (event.clientX - drag.current.x) / 180)),
            offsetY: Math.max(-1, Math.min(1, drag.current.oy + (event.clientY - drag.current.y) / 180)),
          });
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
      >
        <div className="relative max-h-full max-w-full overflow-hidden bg-black" style={{ aspectRatio: frame, width: frame ? "min(100%, 28rem)" : "100%", height: frame ? undefined : "100%" }}>
          {!url ? null : kind === "video" ? (
            <video
              ref={videoRef}
              src={url}
              className="h-full w-full"
              style={{
                objectFit: edits.fit === "fit" ? "contain" : "cover",
                filter: previewFilter(edits),
                transform: `rotate(${edits.rotate}deg) scale(${edits.zoom}) translate(${edits.offsetX * 12}%, ${edits.offsetY * 12}%)`,
              }}
              autoPlay
              loop
              muted={edits.muted}
              playsInline
              onLoadedMetadata={(event) => {
                const next = event.currentTarget.duration || 0;
                setDuration(next);
                setEdits((current) => ({
                  ...current,
                  trimEnd: current.trimEnd > 0 ? current.trimEnd : next,
                  coverSec: Math.min(current.coverSec, next),
                }));
                event.currentTarget.currentTime = edits.trimStart;
              }}
            />
          ) : (
            <canvas ref={canvasRef} className="h-full w-full" />
          )}
          {kind === "video" && edits.vignette > 0 ? <span className="pointer-events-none absolute inset-0" style={{ boxShadow: `inset 0 0 ${40 + edits.vignette}px rgba(0,0,0,${edits.vignette / 120})` }} /> : null}
        </div>
      </div>
      <div className="bg-[#1a1816] px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
        <div className="min-h-[4.5rem]">
          {tab === "filters" ? (
            <div className="space-y-2">
              <div className="flex gap-2 overflow-x-auto pb-1">
                {FILTERS.map((filter) => (
                  <button key={filter.id} type="button" className="w-14 shrink-0" onClick={() => patch({ filter: filter.id })}>
                    <span className={`block h-14 overflow-hidden rounded-2xl ${edits.filter === filter.id ? "ring-2 ring-[#e65f29]" : ""}`}>
                      {url && kind === "image" ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={url} alt="" className="h-full w-full object-cover" style={{ filter: previewFilter({ ...edits, filter: filter.id, filterIntensity: 100 }) }} />
                      ) : (
                        <span className="block h-full w-full bg-[#252220]" />
                      )}
                    </span>
                    <span className="mt-1 block truncate text-center text-[10px] font-semibold text-[#a8a097]">{filter.label}</span>
                  </button>
                ))}
              </div>
              <Slider label="Intensity" value={edits.filterIntensity} min={0} max={100} onChange={(filterIntensity) => patch({ filterIntensity })} />
            </div>
          ) : null}
          {tab === "adjust" ? (
            <div className="space-y-2">
              <div className="flex gap-2 overflow-x-auto">
                {(kind === "image" ? (["brightness", "contrast", "saturation", "warmth", "vignette"] as const) : (["brightness", "contrast", "saturation", "warmth"] as const)).map((key) => (
                  <button key={key} type="button" className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold capitalize ${adjust === key ? "bg-[#f6f3ee] text-[#121110]" : "bg-[#252220]"}`} onClick={() => setAdjust(key)}>
                    {key}
                  </button>
                ))}
              </div>
              <Slider
                label={adjust}
                value={adjustValue}
                min={adjust === "vignette" ? 0 : -50}
                max={adjust === "vignette" ? 100 : 50}
                onChange={(value) => patch({ [adjust]: value })}
              />
            </div>
          ) : null}
          {tab === "crop" ? (
            <div className="space-y-2">
              <div className="flex gap-2 overflow-x-auto">
                {aspects.map((aspect) => (
                  <button key={aspect} type="button" className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${edits.aspect === aspect ? "bg-[#e65f29] text-white" : "bg-[#252220]"}`} onClick={() => patch({ aspect })}>
                    {aspect === "original" ? "Original" : aspect}
                  </button>
                ))}
                <button type="button" className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#252220] px-3 py-1.5 text-xs font-semibold" onClick={() => patch({ rotate: (((edits.rotate + 90) % 360) as MediaEdits["rotate"]) })}>
                  <RotateIcon size={13} /> Rotate
                </button>
                {kind === "image" ? (
                  <button type="button" className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#252220] px-3 py-1.5 text-xs font-semibold" onClick={() => patch({ flipH: !edits.flipH })}>
                    <FlipIcon size={13} /> Flip
                  </button>
                ) : (
                  <button type="button" className="shrink-0 rounded-full bg-[#252220] px-3 py-1.5 text-xs font-semibold" onClick={() => patch({ fit: edits.fit === "fill" ? "fit" : "fill" })}>
                    {edits.fit === "fill" ? "Fill" : "Fit"}
                  </button>
                )}
              </div>
              <Slider label="Zoom" value={Math.round(edits.zoom * 100)} min={100} max={300} onChange={(zoom) => patch({ zoom: zoom / 100 })} />
            </div>
          ) : null}
          {tab === "trim" ? (
            <div className="space-y-2">
              <TrimRange duration={duration} start={edits.trimStart} end={edits.trimEnd || duration} onChange={(trimStart, trimEnd) => {
                patch({ trimStart, trimEnd, coverSec: Math.min(Math.max(edits.coverSec, trimStart), trimEnd) });
                if (videoRef.current) videoRef.current.currentTime = trimStart;
              }} />
              <p className="text-xs text-[#a8a097]">{trimLabel(edits, duration)}</p>
            </div>
          ) : null}
          {tab === "cover" ? (
            <div className="space-y-2">
              <button type="button" className="inline-flex items-center gap-1.5 rounded-full bg-[#252220] px-3 py-1.5 text-xs font-semibold" onClick={() => patch({ muted: !edits.muted })}>
                {edits.muted ? <VolumeOffIcon size={14} /> : <VolumeIcon size={14} />}
                {edits.muted ? "Keep audio" : "Mute"}
              </button>
              <p className="text-xs text-[#a8a097]">Audio is muted by default to avoid unlicensed music. Unmute only if the sound is your own voiceover.</p>
              <Slider
                label="Cover"
                value={Math.round(edits.coverSec * 10)}
                min={Math.round((edits.trimStart || 0) * 10)}
                max={Math.max(1, Math.round((edits.trimEnd || duration || 1) * 10))}
                display={`${edits.coverSec.toFixed(1)}s`}
                onChange={(value) => {
                  const coverSec = value / 10;
                  patch({ coverSec });
                  if (videoRef.current) {
                    videoRef.current.pause();
                    videoRef.current.currentTime = coverSec;
                  }
                }}
              />
            </div>
          ) : null}
        </div>
        <div className="mt-2 flex justify-around">
          {tabs.map(([id, label, Icon]) => (
            <button key={id} type="button" className={`flex min-w-14 flex-col items-center gap-1 text-[11px] font-semibold ${tab === id ? "text-[#e65f29]" : "text-[#a8a097]"}`} onClick={() => setTab(id)}>
              <Icon size={18} />
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function MediaReview({
  file,
  kind,
  onCancel,
  onEdit,
  onUse,
}: {
  file: File;
  kind: "image" | "video";
  onCancel: () => void;
  onEdit: () => void;
  onUse: () => void;
}) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const next = URL.createObjectURL(file);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  return (
    <div className="fixed inset-0 z-[99] flex flex-col bg-[#121110] text-[#f6f3ee]">
      <div className="flex items-center justify-between gap-3 bg-[#121110]/95 px-4 pb-3 pt-[max(1.15rem,calc(env(safe-area-inset-top)+0.7rem))] shadow-[0_10px_24px_rgba(0,0,0,0.28)] backdrop-blur-md">
        <button type="button" className="press inline-flex min-h-10 min-w-[4.5rem] items-center justify-center rounded-full bg-white/12 px-3.5 text-sm font-semibold text-[#f6f3ee]" onClick={onCancel}>Cancel</button>
        <p className="font-display text-lg">{kind === "video" ? "Video" : "Photo"}</p>
        <button type="button" className="press inline-flex min-h-10 min-w-[4.5rem] items-center justify-center rounded-full bg-[#e65f29] px-4 text-sm font-semibold text-white" onClick={onUse}>Use</button>
      </div>
      <div className="relative min-h-0 flex-1 bg-black">
        {url && kind === "video" ? <video src={url} className="h-full w-full object-contain" controls playsInline /> : null}
        {url && kind === "image" ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="" className="h-full w-full object-contain" />
        ) : null}
        <button type="button" className="press absolute bottom-4 left-1/2 min-h-10 -translate-x-1/2 rounded-full bg-[#f6f3ee] px-5 py-2 text-sm font-semibold text-[#121110]" onClick={onEdit}>
          Edit
        </button>
      </div>
    </div>
  );
}

function TrimRange({ duration, start, end, onChange }: { duration: number; start: number; end: number; onChange: (start: number, end: number) => void }) {
  const max = Math.max(duration, 0.1);
  const left = (start / max) * 100;
  const right = (Math.min(end || max, max) / max) * 100;
  return (
    <div className="space-y-1.5">
      <div className="relative h-8 rounded-full bg-[#252220]">
        <div className="absolute inset-y-1 rounded-full bg-[#e65f29]/80" style={{ left: `${left}%`, width: `${Math.max(2, right - left)}%` }} />
      </div>
      <input aria-label="Trim start" className="w-full accent-[#e65f29]" type="range" min={0} max={Math.round(max * 10)} value={Math.round(start * 10)} onChange={(event) => onChange(Math.min(Number(event.target.value) / 10, (end || max) - 0.1), end || max)} />
      <input aria-label="Trim end" className="w-full accent-[#e65f29]" type="range" min={0} max={Math.round(max * 10)} value={Math.round((end || max) * 10)} onChange={(event) => onChange(start, Math.max(Number(event.target.value) / 10, start + 0.1))} />
    </div>
  );
}

function Slider({ label, value, min, max, display, onChange }: { label: string; value: number; min: number; max: number; display?: string; onChange: (value: number) => void }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 flex justify-between"><span>{label}</span><span className="text-[#a8a097]">{display ?? value}</span></span>
      <input className="w-full accent-[#e65f29]" type="range" min={min} max={max} value={Math.min(max, Math.max(min, value))} onChange={(event) => onChange(Number(event.target.value))} />
    </label>
  );
}

function editsDirty(edits: MediaEdits, duration: number) {
  const blank = emptyEdits();
  return (Object.keys(blank) as (keyof MediaEdits)[]).some((key) => {
    if (key === "trimEnd") return edits.trimEnd > 0 && duration > 0 && Math.abs(edits.trimEnd - duration) > 0.05;
    return edits[key] !== blank[key];
  });
}

function trimLabel(edits: MediaEdits, duration: number) {
  const end = edits.trimEnd > edits.trimStart ? edits.trimEnd : duration;
  const length = Math.max(0, end - edits.trimStart);
  return length ? `${length.toFixed(1)}s selected` : "Full clip";
}

function paint(canvas: HTMLCanvasElement | null, image: HTMLImageElement, edits: MediaEdits) {
  if (!canvas) return;
  const ratio = aspectValue(edits.aspect) || image.naturalWidth / image.naturalHeight;
  const width = 900;
  const height = Math.max(1, Math.round(width / ratio));
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return;
  context.fillStyle = "#000";
  context.fillRect(0, 0, width, height);
  context.filter = previewFilter(edits);
  context.save();
  context.translate(width / 2, height / 2);
  context.rotate((edits.rotate * Math.PI) / 180);
  context.scale(edits.flipH ? -edits.zoom : edits.zoom, edits.zoom);
  const rotated = edits.rotate === 90 || edits.rotate === 270;
  const sourceW = rotated ? image.naturalHeight : image.naturalWidth;
  const sourceH = rotated ? image.naturalWidth : image.naturalHeight;
  const scale = Math.max(width / sourceW, height / sourceH);
  const drawW = image.naturalWidth * scale;
  const drawH = image.naturalHeight * scale;
  context.drawImage(image, -drawW / 2 + edits.offsetX * width * 0.25, -drawH / 2 + edits.offsetY * height * 0.25, drawW, drawH);
  context.restore();
  if (edits.vignette > 0) {
    const gradient = context.createRadialGradient(width / 2, height / 2, width * 0.2, width / 2, height / 2, width * 0.72);
    gradient.addColorStop(0, "rgba(0,0,0,0)");
    gradient.addColorStop(1, `rgba(0,0,0,${edits.vignette / 140})`);
    context.fillStyle = gradient;
    context.fillRect(0, 0, width, height);
  }
}

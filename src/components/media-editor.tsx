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
  const [tab, setTab] = useState<"filters" | "adjust" | "crop" | "trim" | "cover">(kind === "video" ? "trim" : "filters");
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
    ? ([["trim", "Trim", ScissorsIcon], ["crop", "Crop", CropIcon], ["filters", "Filters", SparkIcon], ["adjust", "Adjust", SlidersIcon], ["cover", "Cover", VolumeIcon]] as const)
    : ([["filters", "Filters", SparkIcon], ["adjust", "Adjust", SlidersIcon], ["crop", "Crop", CropIcon]] as const);

  return (
    <div className="fixed inset-0 z-[100] flex flex-col bg-[#121110] text-[#f6f3ee]">
      <div className="flex items-center justify-between px-4 py-3">
        <button type="button" className="text-sm font-semibold" onClick={onCancel}>Cancel</button>
        <p className="font-display text-lg">Edit</p>
        <button type="button" className="text-sm font-semibold text-[#e65f29]" onClick={() => onDone(edits)}>Apply</button>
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
      <div className="flex gap-2 overflow-x-auto px-4 py-3 text-sm font-semibold">
        {tabs.map(([id, label, Icon]) => (
          <button key={id} type="button" className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 ${tab === id ? "bg-[#f6f3ee] text-[#121110]" : "bg-[#252220]"}`} onClick={() => setTab(id)}>
            <Icon size={14} /> {label}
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
            <button
              type="button"
              className="text-sm font-semibold text-[#e65f29]"
              onClick={() => patch({ brightness: 0, contrast: 0, saturation: 0, warmth: 0, vignette: 0 })}
            >
              Reset
            </button>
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
            <div className="flex flex-wrap gap-2">
              <button type="button" className="inline-flex items-center gap-1.5 rounded-full bg-[#252220] px-3 py-1.5 text-sm" onClick={() => patch({ rotate: (((edits.rotate + 90) % 360) as MediaEdits["rotate"]) })}>
                <RotateIcon size={14} /> Rotate 90
              </button>
              {kind === "image" ? (
                <button type="button" className="inline-flex items-center gap-1.5 rounded-full bg-[#252220] px-3 py-1.5 text-sm" onClick={() => patch({ flipH: !edits.flipH })}>
                  <FlipIcon size={14} /> Flip
                </button>
              ) : (
                <button type="button" className="rounded-full bg-[#252220] px-3 py-1.5 text-sm" onClick={() => patch({ fit: edits.fit === "fill" ? "fit" : "fill" })}>
                  {edits.fit === "fill" ? "Fill" : "Fit"}
                </button>
              )}
            </div>
            <p className="text-sm text-[#a8a097]">Drag to reframe.</p>
          </>
        ) : null}
        {tab === "trim" ? (
          <>
            <TrimRange duration={duration} start={edits.trimStart} end={edits.trimEnd || duration} onChange={(trimStart, trimEnd) => {
              patch({ trimStart, trimEnd, coverSec: Math.min(Math.max(edits.coverSec, trimStart), trimEnd) });
              if (videoRef.current) videoRef.current.currentTime = trimStart;
            }} />
            <p className="text-sm text-[#a8a097]">{trimLabel(edits, duration)}</p>
          </>
        ) : null}
        {tab === "cover" ? (
          <>
            <button type="button" className="inline-flex items-center gap-1.5 rounded-full bg-[#252220] px-3 py-1.5 text-sm" onClick={() => patch({ muted: !edits.muted })}>
              {edits.muted ? <VolumeOffIcon size={14} /> : <VolumeIcon size={14} />}
              {edits.muted ? "Keep audio" : "Mute"}
            </button>
            <Slider
              label="Cover frame"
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
          </>
        ) : null}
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
      <div className="flex items-center justify-between px-4 py-3">
        <button type="button" className="text-sm font-semibold" onClick={onCancel}>Cancel</button>
        <p className="font-display text-lg">{kind === "video" ? "Video" : "Photo"}</p>
        <button type="button" className="text-sm font-semibold text-[#e65f29]" onClick={onUse}>Use</button>
      </div>
      <div className="relative min-h-0 flex-1 bg-black">
        {url && kind === "video" ? <video src={url} className="h-full w-full object-contain" controls playsInline /> : null}
        {url && kind === "image" ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="" className="h-full w-full object-contain" />
        ) : null}
        <button type="button" className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-[#f6f3ee] px-5 py-2 text-sm font-semibold text-[#121110]" onClick={onEdit}>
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
    <div className="space-y-2">
      <div className="relative h-10 rounded-md bg-[#252220]">
        <div className="absolute inset-y-1 rounded bg-[#e65f29]/80" style={{ left: `${left}%`, width: `${Math.max(2, right - left)}%` }} />
      </div>
      <Slider label="Start" value={Math.round(start * 10)} min={0} max={Math.round(max * 10)} display={`${start.toFixed(1)}s`} onChange={(value) => onChange(Math.min(value / 10, (end || max) - 0.1), end || max)} />
      <Slider label="End" value={Math.round((end || max) * 10)} min={0} max={Math.round(max * 10)} display={`${(end || max).toFixed(1)}s`} onChange={(value) => onChange(start, Math.max(value / 10, start + 0.1))} />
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

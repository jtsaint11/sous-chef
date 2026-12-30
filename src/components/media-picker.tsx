"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import { ChevronIcon, CloseIcon, GripIcon, PlayIcon } from "@/components/icons";
import { tap } from "@/lib/haptics";
import { isVideoFile } from "@/lib/media-type";
import { compressPhoto, uploadPhoto, uploadVideo } from "@/lib/photos";
import { MediaEditor, MediaReview } from "@/components/media-editor";
import { emptyEdits, type MediaEdits } from "@/lib/media-edits";

export type DraftSlide = { url: string; kind: "image" | "video" };

type Drag = {
  url: string;
  pointerId: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
  lifted: boolean;
};

export function MediaPicker({ slides, onChange }: { slides: DraftSlide[]; onChange: (slides: DraftSlide[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const slidesRef = useRef(slides);
  const dragRef = useRef<Drag | null>(null);
  useEffect(() => {
    if (!dragRef.current) slidesRef.current = slides;
  }, [slides]);
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [drag, setDrag] = useState<Drag | null>(null);
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState<File[]>([]);
  const [review, setReview] = useState<File | null>(null);
  const [editing, setEditing] = useState<File | null>(null);

  async function add(files: FileList | null) {
    if (!files?.length) return;
    const next = [...files].slice(0, 8 - slidesRef.current.length);
    setPending(next);
    setReview(next[0] ?? null);
    if (input.current) input.current.value = "";
  }

  async function uploadEdited(file: File, edits: MediaEdits) {
    setEditing(null);
    setReview(null);
    setBusy(true);
    setError("");
    const next = [...slidesRef.current];
    try {
      setProgress(1);
      if (isVideoFile(file)) {
        const url = await uploadVideo(file, (percent) => setProgress(percent), edits);
        next.push({ url, kind: "video" });
      } else if (file.type.startsWith("image/") || /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name)) {
        const prepared = await compressPhoto(file);
        const url = await uploadPhoto(prepared, (percent) => setProgress(30 + Math.round(percent * 0.7)), edits);
        next.push({ url, kind: "image" });
      } else {
        throw new Error("Use a JPEG, PNG, WebP, MOV, MP4, M4V, WebM, or 3GP file.");
      }
      tap(8);
      slidesRef.current = next;
      onChange(next);
      const rest = pending.filter((item) => item !== file);
      setPending(rest);
      if (rest[0]) setReview(rest[0]);
      setProgress(100);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload that file.");
    } finally {
      setBusy(false);
    }
  }

  function applyOrder(next: DraftSlide[], index: number) {
    slidesRef.current = next;
    onChange(next);
    setNotice(index === 0 ? "Moved to the cover." : `Moved to position ${index + 1}.`);
    tap(8);
  }

  function move(index: number, direction: -1 | 1) {
    const current = slidesRef.current;
    const target = index + direction;
    if (target < 0 || target >= current.length) return;
    applyOrder(reorder(current, index, target), target);
  }

  function beginDrag(event: ReactPointerEvent<HTMLLIElement>, slide: DraftSlide) {
    if (event.button !== 0) return;
    if ((event.target as HTMLElement).closest("[data-nodrag]")) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const next: Drag = {
      url: slide.url,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      x: event.clientX,
      y: event.clientY,
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top,
      width: rect.width,
      height: rect.height,
      lifted: false,
    };
    dragRef.current = next;
    setDrag(next);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function trackDrag(event: ReactPointerEvent<HTMLLIElement>) {
    const current = dragRef.current;
    if (!current || event.pointerId !== current.pointerId) return;
    const lifted = current.lifted || Math.hypot(event.clientX - current.startX, event.clientY - current.startY) > 6;
    if (lifted) {
      const from = slidesRef.current.findIndex((slide) => slide.url === current.url);
      const over = from < 0 ? from : indexAtPoint(event.clientX, event.clientY, from);
      if (from >= 0 && over !== from) applyOrder(reorder(slidesRef.current, from, over), over);
    }
    const next: Drag = { ...current, x: event.clientX, y: event.clientY, lifted };
    dragRef.current = next;
    setDrag(next);
  }

  function indexAtPoint(x: number, y: number, from: number) {
    const nodes = listRef.current?.querySelectorAll<HTMLElement>("[data-slide]") ?? [];
    for (let index = 0; index < nodes.length; index += 1) {
      if (index === from) continue;
      const rect = nodes[index].getBoundingClientRect();
      if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) return index;
    }
    return from;
  }

  function endDrag(event: ReactPointerEvent<HTMLLIElement>) {
    const current = dragRef.current;
    if (!current || event.pointerId !== current.pointerId) return;
    dragRef.current = null;
    setDrag(null);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }

  const ghost = drag?.lifted ? slides.find((slide) => slide.url === drag.url) : null;
  const ghostIndex = ghost ? slides.findIndex((slide) => slide.url === ghost.url) : -1;

  return (
    <div className="rounded-[20px] bg-chip px-3 py-3">
      {slides.length ? (
        <>
          <ul ref={listRef} className="grid grid-cols-3 gap-2 sm:grid-cols-4" aria-label="Recipe media">
            {slides.map((slide, index) => {
              const lifted = Boolean(drag?.lifted && drag.url === slide.url);
              return (
                <li
                  key={slide.url}
                  data-slide
                  data-url={slide.url}
                  tabIndex={0}
                  aria-grabbed={lifted || undefined}
                  aria-label={`${index === 0 ? "Cover" : `Slide ${index + 1}`}, ${slide.kind}. Drag to reorder, or use the arrow keys.`}
                  className={`relative aspect-square select-none overflow-hidden rounded-2xl bg-paper outline-none focus-visible:ring-2 focus-visible:ring-ink ${lifted ? "opacity-40" : "cursor-grab"}`}
                  style={{ touchAction: "none" }}
                  onPointerDown={(event) => beginDrag(event, slide)}
                  onPointerMove={trackDrag}
                  onPointerUp={endDrag}
                  onPointerCancel={endDrag}
                  onKeyDown={(event) => {
                    if (event.key === "ArrowLeft") {
                      event.preventDefault();
                      move(index, -1);
                    }
                    if (event.key === "ArrowRight") {
                      event.preventDefault();
                      move(index, 1);
                    }
                  }}
                >
                  <Thumb slide={slide} index={index} />
                  <span className="pointer-events-none absolute bottom-1 left-1/2 grid h-5 w-5 -translate-x-1/2 place-items-center rounded-md bg-[rgba(20,20,19,0.72)] text-white">
                    <GripIcon size={14} />
                  </span>
                  <button
                    type="button"
                    data-nodrag
                    className="absolute right-1 top-1 z-10 grid h-6 w-6 place-items-center rounded-md bg-[rgba(20,20,19,0.72)] text-white"
                    aria-label={index === 0 ? "Remove cover" : `Remove slide ${index + 1}`}
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={() => onChange(slidesRef.current.filter((_, item) => item !== index))}
                  >
                    <CloseIcon size={14} />
                  </button>
                  <button
                    type="button"
                    data-nodrag
                    className="absolute bottom-1 left-1 grid h-6 w-6 place-items-center rounded-md bg-[rgba(20,20,19,0.72)] text-white disabled:opacity-30"
                    aria-label="Move earlier"
                    disabled={index === 0}
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={() => move(index, -1)}
                  >
                    <ChevronIcon dir="left" size={14} />
                  </button>
                  <button
                    type="button"
                    data-nodrag
                    className="absolute bottom-1 right-1 grid h-6 w-6 place-items-center rounded-md bg-[rgba(20,20,19,0.72)] text-white disabled:opacity-30"
                    aria-label="Move later"
                    disabled={index === slides.length - 1}
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={() => move(index, 1)}
                  >
                    <ChevronIcon dir="right" size={14} />
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-xs text-muted">Drag a tile to reorder. The first one is the cover.</p>
          <p className="sr-only" aria-live="polite">{notice}</p>
        </>
      ) : (
        <p className="font-display text-xl">Add photos or a short video</p>
      )}
      <p className="mt-1 text-sm text-muted">{busy ? `Uploading ${progress}%` : "JPEG, PNG, WebP, MOV, MP4, M4V, or WebM. Photos up to 25 MB. Videos up to 250 MB."}</p>
      {busy ? (
        <div className="mt-3" aria-live="polite">
          <div className="h-1 overflow-hidden bg-chip">
            <div className="h-full bg-terra" style={{ width: `${progress}%` }} />
          </div>
          <p className="nums mt-1 text-xs text-muted">{progress}%</p>
        </div>
      ) : null}
      {error ? <p className="mt-2 text-sm text-terra" role="alert">{error}</p> : null}
      <button type="button" className="btn btn-primary mt-3" onClick={() => input.current?.click()} disabled={busy || slides.length >= 8}>
        {slides.length ? "Add more" : "Choose files"}
      </button>
      <input ref={input} className="sr-only" type="file" accept="image/*,video/*,.mov,.mp4,.m4v,.webm,.3gp" multiple onChange={(event) => void add(event.target.files)} />
      {review && !editing
        ? createPortal(
            <MediaReview
              file={review}
              kind={isVideoFile(review) ? "video" : "image"}
              onCancel={() => {
                setReview(null);
                setPending([]);
              }}
              onEdit={() => setEditing(review)}
              onUse={() => void uploadEdited(review, emptyEdits())}
            />,
            document.body,
          )
        : null}
      {editing
        ? createPortal(
            <MediaEditor
              file={editing}
              kind={isVideoFile(editing) ? "video" : "image"}
              onCancel={() => setEditing(null)}
              onDone={(edits) => void uploadEdited(editing, edits)}
            />,
            document.body,
          )
        : null}
      {ghost && drag && typeof document !== "undefined"
        ? createPortal(
            <div
              className="pointer-events-none fixed z-[80] scale-105 bg-chip shadow-[0_18px_40px_rgba(20,20,19,0.28)] ring-2 ring-ink"
              style={{ left: drag.x - drag.offsetX, top: drag.y - drag.offsetY, width: drag.width, height: drag.height }}
            >
              <Thumb slide={ghost} index={Math.max(0, ghostIndex)} />
              <span className="absolute bottom-1 left-1/2 grid h-5 w-5 -translate-x-1/2 place-items-center rounded-md bg-[rgba(20,20,19,0.72)] text-white">
                <GripIcon size={14} />
              </span>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

function Thumb({ slide, index }: { slide: DraftSlide; index: number }) {
  return (
    <>
      {slide.kind === "video" ? (
        <video src={slide.url} muted playsInline draggable={false} className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={slide.url} alt="" draggable={false} className="absolute inset-0 h-full w-full object-cover" />
      )}
      <span className="pointer-events-none absolute left-1 top-1 rounded-md bg-[rgba(20,20,19,0.72)] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-white">
        {index === 0 ? "Cover" : index + 1}
      </span>
      {slide.kind === "video" ? (
        <span className="pointer-events-none absolute right-8 top-1 grid h-5 w-5 place-items-center rounded-md bg-[rgba(20,20,19,0.72)] text-white">
          <PlayIcon size={11} />
        </span>
      ) : null}
    </>
  );
}

function reorder<T>(items: T[], from: number, to: number) {
  const next = items.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

"use client";

import { useRef, useState } from "react";
import { CloseIcon } from "@/components/icons";
import { tap } from "@/lib/haptics";
import { isVideoFile } from "@/lib/media-type";
import { compressPhoto, uploadPhoto, uploadVideo } from "@/lib/photos";

export type DraftSlide = { url: string; kind: "image" | "video" };

export function MediaPicker({ slides, onChange }: { slides: DraftSlide[]; onChange: (slides: DraftSlide[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function add(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setError("");
    const next = [...slides];
    try {
      for (const file of [...files].slice(0, 8 - next.length)) {
        setProgress(1);
        if (isVideoFile(file)) {
          const url = await uploadVideo(file, (percent) => setProgress(percent));
          next.push({ url, kind: "video" });
        } else if (file.type.startsWith("image/") || /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name)) {
          const prepared = await compressPhoto(file);
          const url = await uploadPhoto(prepared, (percent) => setProgress(30 + Math.round(percent * 0.7)));
          next.push({ url, kind: "image" });
        } else {
          throw new Error("Use a JPEG, PNG, WebP, MOV, MP4, M4V, WebM, or 3GP file.");
        }
        tap(8);
      }
      onChange(next);
      setProgress(100);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload that file.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  function move(index: number, direction: -1 | 1) {
    const next = [...slides];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    onChange(next);
    tap(8);
  }

  return (
    <div className="rounded-3xl border border-dashed border-line bg-white px-4 py-3">
      {slides.length ? (
        <ul className="mb-3 grid gap-2">
          {slides.map((slide, index) => (
            <li key={`${slide.url}-${index}`} className="flex items-center gap-2">
              {slide.kind === "video" ? (
                <video src={slide.url} muted playsInline className="h-16 w-16 rounded-xl object-cover" />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={slide.url} alt="" className="h-16 w-16 rounded-xl object-cover" />
              )}
              <span className="nums text-sm text-muted">{index + 1}</span>
              <button type="button" className="text-sm font-semibold" disabled={index === 0} onClick={() => move(index, -1)}>Earlier</button>
              <button type="button" className="text-sm font-semibold" disabled={index === slides.length - 1} onClick={() => move(index, 1)}>Later</button>
              <button type="button" className="ml-auto grid h-8 w-8 place-items-center" aria-label="Remove slide" onClick={() => onChange(slides.filter((_, item) => item !== index))}>
                <CloseIcon size={16} />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="font-display text-xl">Add photos or a short video</p>
      )}
      <p className="mt-1 text-sm text-muted">{busy ? `Uploading ${progress}%` : "JPEG, PNG, WebP, MOV, MP4, M4V, or WebM. Videos up to 50 MB."}</p>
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
    </div>
  );
}

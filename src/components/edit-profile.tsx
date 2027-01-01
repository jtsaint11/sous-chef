"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import { BlockButton, FollowButton } from "@/components/engage";
import { CloseIcon, ImageIcon, MessageIcon, MinusIcon, PlusIcon, SettingsIcon } from "@/components/icons";
import { ProfileOverflowMenu } from "@/components/profile-overflow-menu";
import { Avatar, Badge } from "@/components/ui";
import { act } from "@/lib/client";
import { ENABLE_MESSAGES } from "@/lib/flags";
import { looksLikeVideo, posterPath } from "@/lib/media-url";
import type { Role } from "@/lib/types";

const BIO_MAX = 280;
const STAGE = 272;
const EXPORT = 512;
const RAW_MAX = 30_000_000;

export function ProfileHeader({
  displayName,
  username,
  bio,
  hue,
  role,
  avatarUrl,
  headerUrl = "",
  isSelf,
  following,
  signedIn,
  blockedByMe,
  neighborhood = "",
  coverUrl = "",
  coverVideo = false,
  startOpen = false,
}: {
  displayName: string;
  username: string;
  bio: string;
  hue: number;
  role: Role;
  avatarUrl: string;
  headerUrl?: string;
  isSelf: boolean;
  following: boolean;
  signedIn: boolean;
  blockedByMe: boolean;
  neighborhood?: string;
  coverUrl?: string;
  coverVideo?: boolean;
  startOpen?: boolean;
}) {
  const [open, setOpen] = useState(startOpen);
  const router = useRouter();
  function close() {
    setOpen(false);
    if (startOpen) router.replace(`/u/${username}`, { scroll: false });
  }
  const wash = coverSrc(coverUrl, coverVideo);
  const customHeader = headerUrl.trim();
  const place = neighborhood.trim();

  return (
    <header className="relative -mx-4 -mt-6 overflow-hidden lg:mx-0 lg:-mt-8 lg:rounded-[28px]">
      <div className="relative h-44 overflow-hidden bg-chip sm:h-52">
        {customHeader ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={customHeader} alt="" className="absolute inset-0 h-full w-full object-cover" />
        ) : wash ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={wash} alt="" className="absolute inset-0 h-full w-full scale-110 object-cover blur-xl saturate-125" />
        ) : (
          <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_20%_0%,color-mix(in_srgb,var(--terra)_28%,transparent),transparent_58%),linear-gradient(180deg,color-mix(in_srgb,var(--chip)_70%,var(--bg)),var(--bg))]" />
        )}
        <div className={`absolute inset-0 ${customHeader ? "bg-gradient-to-b from-black/40 via-black/10 to-bg" : "bg-gradient-to-b from-black/10 via-bg/25 to-bg"}`} />
        {isSelf ? (
          <>
            <button
              type="button"
              aria-label="Change header photo"
              onClick={() => setOpen(true)}
              className="absolute left-4 top-4 grid h-11 w-11 place-items-center rounded-full bg-paper/85 text-ink shadow-[0_8px_24px_rgba(20,20,19,0.08)] backdrop-blur-md"
            >
              <ImageIcon size={18} />
            </button>
            <div className="absolute right-4 top-4 flex items-center gap-2">
              <ProfileOverflowMenu username={username} />
              <Link
                href="/settings"
                aria-label="Settings"
                className="grid h-11 w-11 place-items-center rounded-full bg-paper/85 text-ink shadow-[0_8px_24px_rgba(20,20,19,0.08)] backdrop-blur-md"
              >
                <SettingsIcon size={18} />
              </Link>
            </div>
          </>
        ) : (
          <div className="absolute right-4 top-4">
            <ProfileOverflowMenu username={username} />
          </div>
        )}
      </div>

      <div className="relative -mt-14 px-4 pb-1 lg:px-5">
        <div className="inline-flex rounded-full bg-bg p-[3px] shadow-[0_10px_30px_rgba(20,20,19,0.12)]">
          <span className="rounded-full p-[3px]" style={{ boxShadow: "0 0 0 2px color-mix(in srgb, var(--terra) 72%, transparent)" }}>
            {isSelf ? (
              <button type="button" className="block rounded-full" onClick={() => setOpen(true)} aria-label="Edit profile photo">
                <Avatar name={displayName} hue={hue} size={92} src={avatarUrl} />
              </button>
            ) : (
              <Avatar name={displayName} hue={hue} size={92} src={avatarUrl} />
            )}
          </span>
        </div>

        <div className="mt-4">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-[2.35rem] leading-none tracking-[-0.04em] sm:text-5xl">{displayName}</h1>
            <Badge role={role} />
          </div>
          <p className="mt-2 text-sm text-muted">@{username}</p>
          {place ? (
            <p className="mt-3 inline-flex rounded-full bg-chip px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
              {place}
            </p>
          ) : null}
          {bio ? (
            <p className="mt-4 max-w-xl font-display text-[1.2rem] italic leading-7 text-ink">{bio}</p>
          ) : isSelf ? (
            <button type="button" className="mt-4 font-display text-[1.2rem] italic leading-7 text-muted" onClick={() => setOpen(true)}>
              Add a bio
            </button>
          ) : null}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          {isSelf ? (
            <>
              <button type="button" className="btn btn-ghost" onClick={() => setOpen(true)}>
                Edit Profile
              </button>
            </>
          ) : (
            <>
              {blockedByMe ? null : <FollowButton username={username} following={following} signedIn={signedIn} />}
              {ENABLE_MESSAGES ? (
                <Link href={signedIn ? `/messages/new?to=${username}` : `/sign-in?next=${encodeURIComponent(`/messages/new?to=${username}`)}`} className="btn btn-ghost">
                  <MessageIcon size={16} />
                  Message
                </Link>
              ) : null}
              <BlockButton username={username} blocked={blockedByMe} signedIn={signedIn} />
            </>
          )}
        </div>
      </div>

      {open ? (
        <Editor
          displayName={displayName}
          bio={bio}
          hue={hue}
          avatarUrl={avatarUrl}
          headerUrl={customHeader}
          washUrl={wash}
          onClose={close}
        />
      ) : null}
    </header>
  );
}

function coverSrc(url: string, video: boolean) {
  if (!url) return "";
  if (video || looksLikeVideo(url)) return posterPath(url) || "";
  return url;
}

function Editor({
  displayName,
  bio,
  hue,
  avatarUrl,
  headerUrl,
  washUrl,
  onClose,
}: {
  displayName: string;
  bio: string;
  hue: number;
  avatarUrl: string;
  headerUrl: string;
  washUrl: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const [name, setName] = useState(displayName);
  const [note, setNote] = useState(bio);
  const [preview, setPreview] = useState(avatarUrl);
  const [file, setFile] = useState<Blob | null>(null);
  const [removed, setRemoved] = useState(false);
  const [headerPreview, setHeaderPreview] = useState(headerUrl);
  const [headerFile, setHeaderFile] = useState<Blob | null>(null);
  const [headerRemoved, setHeaderRemoved] = useState(false);
  const [adjust, setAdjust] = useState<LoadedPhoto | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const headerShown = headerRemoved ? "" : headerPreview;

  async function onFile(next: File | null) {
    if (!next) return;
    setError("");
    try {
      const loaded = await loadPhoto(next);
      setAdjust((current) => {
        current?.close();
        return loaded;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't read that photo.");
    }
  }

  async function applyCrop(zoom: number, pan: { x: number; y: number }) {
    if (!adjust) return;
    setError("");
    try {
      const blob = await exportCrop(adjust, zoom, pan);
      if (preview.startsWith("blob:")) URL.revokeObjectURL(preview);
      setFile(blob);
      setRemoved(false);
      setPreview(URL.createObjectURL(blob));
      adjust.close();
      setAdjust(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't prepare that photo.");
    }
  }

  async function onHeaderFile(next: File | null) {
    if (!next) return;
    setError("");
    try {
      const blob = await exportCover(next);
      if (headerPreview.startsWith("blob:")) URL.revokeObjectURL(headerPreview);
      setHeaderFile(blob);
      setHeaderRemoved(false);
      setHeaderPreview(URL.createObjectURL(blob));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't read that header photo.");
    }
  }

  async function save() {
    setBusy(true);
    setError("");
    try {
      if (removed && avatarUrl) {
        const res = await fetch("/api/avatar", { method: "DELETE" });
        if (!res.ok) throw new Error("Couldn't remove that photo.");
      } else if (file) {
        const res = await fetch("/api/avatar", { method: "POST", headers: { "content-type": file.type }, body: file });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) throw new Error(data.error || "Couldn't save that photo.");
      }
      if (headerRemoved && headerUrl) {
        const res = await fetch("/api/cover", { method: "DELETE" });
        if (!res.ok) throw new Error("Couldn't reset that header photo.");
      } else if (headerFile) {
        const res = await fetch("/api/cover", { method: "POST", headers: { "content-type": headerFile.type || "image/jpeg" }, body: headerFile });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) throw new Error(data.error || "Couldn't save that header photo.");
      }
      await act({ type: "updateProfile", displayName: name, bio: note });
      router.refresh();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save your profile.");
      setBusy(false);
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-50 bg-black/40" onClick={onClose}>
      <div
        className="absolute inset-x-0 bottom-0 max-h-[90vh] overflow-auto rounded-t-[24px] bg-paper p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:inset-auto md:left-1/2 md:top-1/2 md:w-[28rem] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-[24px]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-3xl">Edit profile</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="grid h-9 w-9 place-items-center">
            <CloseIcon size={18} />
          </button>
        </div>
        <div className="relative mt-5 overflow-hidden rounded-[20px] bg-chip">
          <div className="relative h-28">
            {headerShown ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={headerShown} alt="" className="absolute inset-0 h-full w-full object-cover" />
            ) : washUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={washUrl} alt="" className="absolute inset-0 h-full w-full scale-110 object-cover blur-xl saturate-125" />
            ) : (
              <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_20%_0%,color-mix(in_srgb,var(--terra)_28%,transparent),transparent_58%),linear-gradient(180deg,color-mix(in_srgb,var(--chip)_70%,var(--bg)),var(--bg))]" />
            )}
            <div className={`absolute inset-0 ${headerShown ? "bg-gradient-to-b from-black/35 via-black/10 to-bg/80" : "bg-gradient-to-b from-black/10 via-bg/25 to-bg"}`} />
          </div>
          <div className="flex items-center justify-between gap-3 px-3 py-2.5">
            <p className="text-sm font-semibold">Header photo</p>
            <div className="flex gap-3 text-sm font-semibold">
              <label className="cursor-pointer text-terra">
                {headerShown ? "Change" : "Add photo"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
                  className="sr-only"
                  onChange={(event) => {
                    const picked = event.target.files?.[0] ?? null;
                    event.target.value = "";
                    void onHeaderFile(picked);
                  }}
                />
              </label>
              {headerShown ? (
                <button
                  type="button"
                  className="text-muted"
                  onClick={() => {
                    setHeaderRemoved(true);
                    setHeaderFile(null);
                    if (headerPreview.startsWith("blob:")) URL.revokeObjectURL(headerPreview);
                    setHeaderPreview("");
                  }}
                >
                  Remove
                </button>
              ) : null}
            </div>
          </div>
        </div>
        <div className="mt-5 flex flex-col items-center">
          <Avatar name={name || displayName} hue={hue} size={112} src={removed ? "" : preview} />
          <div className="mt-3 flex gap-4 text-sm font-semibold">
            <label className="cursor-pointer text-terra">
              New photo
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
                className="sr-only"
                onChange={(event) => {
                  const picked = event.target.files?.[0] ?? null;
                  event.target.value = "";
                  void onFile(picked);
                }}
              />
            </label>
            {preview && !removed ? (
              <button
                type="button"
                className="text-muted"
                onClick={() => {
                  setRemoved(true);
                  setFile(null);
                  setPreview("");
                }}
              >
                Remove
              </button>
            ) : null}
          </div>
        </div>
        <label className="mt-5 block text-sm font-semibold" htmlFor="profile-name">
          Name
          <input id="profile-name" className="field mt-1 font-normal" maxLength={60} value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <label className="mt-4 block text-sm font-semibold" htmlFor="profile-bio">
          Bio
          <textarea
            id="profile-bio"
            className="field mt-1 min-h-28 font-display text-lg font-normal italic"
            maxLength={BIO_MAX}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </label>
        <p className="nums mt-1 text-right text-xs text-muted">{note.length}/{BIO_MAX}</p>
        {error ? <p className="mt-2 text-sm text-terra">{error}</p> : null}
        <button type="button" className="btn btn-primary mt-4 w-full" disabled={busy} onClick={() => void save()}>
          {busy ? "Saving…" : "Save"}
        </button>
      </div>
      {adjust ? (
        <PhotoAdjuster
          photo={adjust}
          onApply={(zoom, pan) => void applyCrop(zoom, pan)}
          onCancel={() => {
            adjust.close();
            setAdjust(null);
          }}
          onReplace={(next) => void onFile(next)}
        />
      ) : null}
    </div>,
    document.body,
  );
}

function PhotoAdjuster({
  photo,
  onApply,
  onCancel,
  onReplace,
}: {
  photo: LoadedPhoto;
  onApply: (zoom: number, pan: { x: number; y: number }) => void;
  onCancel: () => void;
  onReplace: (file: File) => void;
}) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const zoomRef = useRef(1);
  const panRef = useRef({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; pan: { x: number; y: number } } | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ distance: number; zoom: number } | null>(null);
  const base = Math.max(STAGE / photo.width, STAGE / photo.height);
  const drawW = photo.width * base * zoom;
  const drawH = photo.height * base * zoom;

  function commit(nextZoom: number, nextPan: { x: number; y: number }) {
    const clampedZoom = Math.min(3, Math.max(1, nextZoom));
    const clampedPan = clampPan(nextPan, clampedZoom, photo);
    zoomRef.current = clampedZoom;
    panRef.current = clampedPan;
    setZoom(clampedZoom);
    setPan(clampedPan);
  }

  function pointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { distance: Math.hypot(a.x - b.x, a.y - b.y), zoom: zoomRef.current };
      drag.current = null;
      return;
    }
    drag.current = { x: event.clientX, y: event.clientY, pan: panRef.current };
  }

  function pointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()];
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch.current.distance > 0) commit(pinch.current.zoom * (distance / pinch.current.distance), panRef.current);
      return;
    }
    if (!drag.current) return;
    commit(zoomRef.current, {
      x: drag.current.pan.x + event.clientX - drag.current.x,
      y: drag.current.pan.y + event.clientY - drag.current.y,
    });
  }

  function pointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    pointers.current.delete(event.pointerId);
    drag.current = null;
    if (pointers.current.size < 2) pinch.current = null;
  }

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-black/40 p-3 sm:items-center"
      onClick={(event) => {
        event.stopPropagation();
        onCancel();
      }}
    >
      <div
        className="w-full max-w-sm border border-line bg-bg p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-3xl">Adjust profile photo</h2>
          <button type="button" aria-label="Cancel" onClick={onCancel} className="grid h-9 w-9 place-items-center">
            <CloseIcon size={18} />
          </button>
        </div>
        <div
          data-crop-stage
          className="relative mx-auto mt-4 touch-none overflow-hidden bg-ink"
          style={{ width: STAGE, height: STAGE }}
          onPointerDown={pointerDown}
          onPointerMove={pointerMove}
          onPointerUp={pointerUp}
          onPointerCancel={pointerUp}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photo.url}
            alt=""
            draggable={false}
            className="absolute max-w-none select-none"
            style={{ width: drawW, height: drawH, left: (STAGE - drawW) / 2 + pan.x, top: (STAGE - drawH) / 2 + pan.y }}
          />
          <div className="pointer-events-none absolute inset-0 rounded-full" style={{ boxShadow: "0 0 0 2000px rgba(20,20,19,0.55)" }} />
          <div className="pointer-events-none absolute inset-0 rounded-full border border-white/80" />
        </div>
        <div className="mt-4 flex items-center gap-2">
          <button type="button" aria-label="Zoom out" className="grid h-9 w-9 place-items-center border border-line bg-white" onClick={() => commit(zoom - 0.15, pan)}>
            <MinusIcon size={16} />
          </button>
          <input
            aria-label="Zoom"
            type="range"
            min={1}
            max={3}
            step={0.01}
            value={zoom}
            className="w-full accent-[#E85D04]"
            onChange={(event) => commit(Number(event.target.value), pan)}
          />
          <button type="button" aria-label="Zoom in" className="grid h-9 w-9 place-items-center border border-line bg-white" onClick={() => commit(zoom + 0.15, pan)}>
            <PlusIcon size={16} />
          </button>
        </div>
        <div className="mt-2 flex items-center justify-between text-xs text-muted">
          <span className="nums">{zoom.toFixed(1)}x</span>
          <button type="button" className="font-semibold text-ink" onClick={() => commit(1, { x: 0, y: 0 })}>Reset</button>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" className="btn btn-primary" onClick={() => onApply(zoom, pan)}>Save photo</button>
          <label className="btn btn-ghost cursor-pointer">
            Choose another
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
              className="sr-only"
              onChange={(event) => {
                const picked = event.target.files?.[0];
                event.target.value = "";
                if (picked) onReplace(picked);
              }}
            />
          </label>
        </div>
      </div>
    </div>
  );
}

type LoadedPhoto = {
  url: string;
  image: CanvasImageSource;
  width: number;
  height: number;
  close: () => void;
};

async function loadPhoto(file: File): Promise<LoadedPhoto> {
  if (file.size > RAW_MAX) throw new Error("Choose a photo under 30 MB.");
  const type = file.type.toLowerCase();
  if (!type.startsWith("image/") && !/\.(jpe?g|png|webp|heic|heif)$/i.test(file.name)) {
    throw new Error("Use a JPEG, PNG, WebP, or HEIC photo.");
  }
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      const url = URL.createObjectURL(file);
      return { url, image: bitmap, width: bitmap.width, height: bitmap.height, close: () => { bitmap.close(); URL.revokeObjectURL(url); } };
    } catch {
      // HEIC only decodes in some browsers. Fall through to an image element.
    }
  }
  const url = URL.createObjectURL(file);
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const element = new Image();
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error("This photo format isn't supported here. Choose a JPEG or PNG."));
    element.src = url;
  });
  return { url, image: img, width: img.naturalWidth, height: img.naturalHeight, close: () => URL.revokeObjectURL(url) };
}

function clampPan(pan: { x: number; y: number }, zoom: number, photo: LoadedPhoto) {
  const base = Math.max(STAGE / photo.width, STAGE / photo.height);
  const limitX = Math.max(0, (photo.width * base * zoom - STAGE) / 2);
  const limitY = Math.max(0, (photo.height * base * zoom - STAGE) / 2);
  return {
    x: Math.min(limitX, Math.max(-limitX, pan.x)),
    y: Math.min(limitY, Math.max(-limitY, pan.y)),
  };
}

async function exportCover(file: File) {
  const photo = await loadPhoto(file);
  try {
    const width = 1600;
    const height = 720;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Couldn't prepare that header photo.");
    const scale = Math.max(width / photo.width, height / photo.height);
    const drawW = photo.width * scale;
    const drawH = photo.height * scale;
    ctx.drawImage(photo.image, (width - drawW) / 2, (height - drawH) / 2, drawW, drawH);
    const blob = (await blobOf(canvas, "image/jpeg", 0.84)) ?? (await blobOf(canvas, "image/webp", 0.84));
    if (!blob) throw new Error("Couldn't prepare that header photo.");
    return blob;
  } finally {
    photo.close();
  }
}

async function exportCrop(photo: LoadedPhoto, zoom: number, pan: { x: number; y: number }) {
  const canvas = document.createElement("canvas");
  canvas.width = EXPORT;
  canvas.height = EXPORT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Couldn't prepare that photo.");
  const ratio = EXPORT / STAGE;
  const base = Math.max(STAGE / photo.width, STAGE / photo.height);
  const drawW = photo.width * base * zoom * ratio;
  const drawH = photo.height * base * zoom * ratio;
  ctx.drawImage(
    photo.image,
    ((STAGE - photo.width * base * zoom) / 2 + pan.x) * ratio,
    ((STAGE - photo.height * base * zoom) / 2 + pan.y) * ratio,
    drawW,
    drawH,
  );
  const blob = (await blobOf(canvas, "image/jpeg", 0.85)) ?? (await blobOf(canvas, "image/webp", 0.85));
  if (!blob) throw new Error("Couldn't prepare that photo.");
  return blob;
}

function blobOf(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
}

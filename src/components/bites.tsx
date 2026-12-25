"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CloseIcon, PlusIcon } from "@/components/icons";
import { Avatar } from "@/components/ui";
import { ago } from "@/lib/format";
import { compressPhoto, uploadPhoto, uploadVideo } from "@/lib/photos";
import { MediaEditor } from "@/components/media-editor";
import { emptyEdits, type MediaEdits } from "@/lib/media-edits";

type BiteItem = {
  id: string;
  mediaUrl: string;
  kind: "image" | "video";
  posterUrl: string | null;
  caption: string;
  recipeSlug: string | null;
  createdAt: string;
  seen: boolean;
};

type BiteGroup = {
  username: string;
  displayName: string;
  avatarUrl: string;
  hue: number;
  hasUnseen: boolean;
  isSelf: boolean;
  bites: BiteItem[];
};

type Tray = {
  groups: BiteGroup[];
  me: { username: string; displayName: string; avatarUrl: string; hue: number } | null;
  myRecipes: { slug: string; title: string }[];
};

export function Bites({ signedIn }: { signedIn: boolean }) {
  const [tray, setTray] = useState<Tray | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [compose, setCompose] = useState(false);

  async function load() {
    const res = await fetch("/api/bites");
    const data = (await res.json()) as Tray;
    setTray(data);
  }

  useEffect(() => {
    let live = true;
    fetch("/api/bites")
      .then(async (res) => (await res.json()) as Tray)
      .then((data) => {
        if (live) setTray(data);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  const groups = tray?.groups ?? [];
  const mine = groups.find((group) => group.isSelf) ?? null;
  const others = groups.filter((group) => !group.isSelf);

  function openGroup(username: string) {
    const index = groups.findIndex((group) => group.username === username);
    if (index >= 0) setOpen(index);
  }

  return (
    <section className="border-b border-line py-3">
      <p className="px-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">Bites</p>
      <div className="no-scrollbar -mx-4 mt-3 flex gap-4 overflow-x-auto px-4 md:mx-0 md:px-0">
        {signedIn && tray?.me ? (
          <div className="relative w-16 shrink-0 text-center">
            <button
              type="button"
              className="relative mx-auto grid h-16 w-16 place-items-center"
              aria-label={mine ? "Your Bite" : "Add a Bite"}
              onClick={() => (mine ? openGroup(mine.username) : setCompose(true))}
            >
              <span className={`grid h-16 w-16 place-items-center rounded-full p-[2px] ${mine ? (mine.hasUnseen ? "bg-[#D9531E]" : "bg-[#D6D1C7]") : "bg-line"}`}>
                <span className="grid h-full w-full place-items-center overflow-hidden rounded-full border-2 border-bg bg-chip">
                  <Avatar name={tray.me.displayName} hue={tray.me.hue} size={56} src={tray.me.avatarUrl} />
                </span>
              </span>
            </button>
            <button
              type="button"
              aria-label="Add a Bite"
              className="absolute bottom-5 right-0 grid h-5 w-5 place-items-center rounded-full bg-[#D9531E] text-white"
              onClick={() => setCompose(true)}
            >
              <PlusIcon size={12} />
            </button>
            <span className="mt-1.5 block truncate text-[11px] text-muted">Your Bite</span>
          </div>
        ) : null}
        {others.map((group) => (
          <button key={group.username} type="button" className="w-16 shrink-0 text-center" onClick={() => openGroup(group.username)} aria-label={group.displayName}>
            <span className={`mx-auto grid h-16 w-16 place-items-center rounded-full p-[2px] ${group.hasUnseen ? "bg-[#D9531E]" : "bg-[#D6D1C7]"}`}>
              <span className="grid h-full w-full place-items-center overflow-hidden rounded-full border-2 border-bg bg-chip">
                <Avatar name={group.displayName} hue={group.hue} size={56} src={group.avatarUrl} />
              </span>
            </span>
            <span className="mt-1.5 block truncate text-[11px] text-muted">{group.displayName.split(" ")[0]}</span>
          </button>
        ))}
      </div>
      {open != null && groups[open]
        ? createPortal(
            <BiteViewer
              key={open}
              groups={groups}
              index={open}
              signedIn={signedIn}
              onClose={() => {
                setOpen(null);
                void load().catch(() => undefined);
              }}
              onIndex={setOpen}
              onDeleted={() => {
                setOpen(null);
                void load().catch(() => undefined);
              }}
            />,
            document.body,
          )
        : null}
      {compose
        ? createPortal(
            <BiteComposer
              recipes={tray?.myRecipes ?? []}
              onClose={() => setCompose(false)}
              onPosted={() => {
                setCompose(false);
                void load().catch(() => undefined);
              }}
            />,
            document.body,
          )
        : null}
    </section>
  );
}

function BiteViewer({
  groups,
  index,
  signedIn,
  onClose,
  onIndex,
  onDeleted,
}: {
  groups: BiteGroup[];
  index: number;
  signedIn: boolean;
  onClose: () => void;
  onIndex: (index: number) => void;
  onDeleted: () => void;
}) {
  const group = groups[index];
  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hold = useRef<number | null>(null);
  const viewed = useRef(new Set<string>());
  const bite = group?.bites[Math.min(slide, (group?.bites.length ?? 1) - 1)];

  useEffect(() => {
    if (!bite || !signedIn || bite.seen || viewed.current.has(bite.id)) return;
    viewed.current.add(bite.id);
    void fetch(`/api/bites/${bite.id}/view`, { method: "POST" }).catch(() => undefined);
  }, [bite, signedIn]);

  function go(next: number) {
    if (!group) return;
    if (next >= group.bites.length) {
      if (index < groups.length - 1) onIndex(index + 1);
      else onClose();
      return;
    }
    if (next < 0) {
      if (index > 0) onIndex(index - 1);
      return;
    }
    setSlide(next);
    setProgress(0);
  }

  useEffect(() => {
    if (!bite || bite.kind !== "image" || paused) return;
    const started = Date.now() - progress * 5000;
    const timer = window.setInterval(() => {
      const next = Math.min(1, (Date.now() - started) / 5000);
      setProgress(next);
      if (next >= 1) go(slide + 1);
    }, 50);
    return () => window.clearInterval(timer);
    // Progress is read once when the timer starts for this slide.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bite?.id, paused, slide, index]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || bite?.kind !== "video") return;
    if (paused) video.pause();
    else void video.play().catch(() => undefined);
  }, [bite?.id, bite?.kind, paused]);

  if (!group || !bite) return null;

  async function remove() {
    if (!bite) return;
    const res = await fetch(`/api/bites/${bite.id}`, { method: "DELETE" });
    if (!res.ok) return;
    onDeleted();
  }

  return (
    <div className="fixed inset-0 z-[90] bg-black text-white">
      {bite.kind === "video" ? (
        <video
          ref={videoRef}
          key={bite.id}
          src={bite.mediaUrl}
          poster={bite.posterUrl ?? undefined}
          className="absolute inset-0 h-full w-full object-cover"
          playsInline
          autoPlay
          onTimeUpdate={(event) => {
            const video = event.currentTarget;
            if (video.duration) setProgress(video.currentTime / video.duration);
          }}
          onEnded={() => go(slide + 1)}
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={bite.mediaUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-transparent to-black/70" />
      <div className="relative flex h-full flex-col">
        <div className="flex gap-1 px-3 pt-3">
          {group.bites.map((item, itemIndex) => (
            <span key={item.id} className="h-1 flex-1 overflow-hidden rounded-full bg-white/35">
              <span
                className="block h-full bg-white"
                style={{ width: itemIndex < slide ? "100%" : itemIndex === slide ? `${Math.round(progress * 100)}%` : "0%" }}
              />
            </span>
          ))}
        </div>
        <div className="flex items-center gap-3 px-4 py-3">
          <Avatar name={group.displayName} hue={group.hue} size={32} src={group.avatarUrl} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{group.displayName}</p>
            <p className="text-xs text-white/75">{ago(bite.createdAt)}</p>
          </div>
          {group.isSelf ? (
            <button type="button" className="text-sm font-semibold" onClick={() => void remove()}>
              Delete
            </button>
          ) : null}
          <button type="button" className="grid h-9 w-9 place-items-center" onClick={onClose} aria-label="Close">
            <CloseIcon size={18} />
          </button>
        </div>
        <div
          className="relative flex-1"
          onPointerDown={() => {
            hold.current = window.setTimeout(() => setPaused(true), 180);
          }}
          onPointerUp={() => {
            if (hold.current) window.clearTimeout(hold.current);
            setPaused(false);
          }}
          onPointerLeave={() => {
            if (hold.current) window.clearTimeout(hold.current);
            setPaused(false);
          }}
        >
          <button type="button" className="absolute inset-y-0 left-0 w-1/3" aria-label="Previous Bite" onClick={() => go(slide - 1)} />
          <button type="button" className="absolute inset-y-0 right-0 w-2/3" aria-label="Next Bite" onClick={() => go(slide + 1)} />
        </div>
        <div className="space-y-3 px-4 pb-8">
          {bite.caption ? <p className="font-display text-2xl leading-tight">{bite.caption}</p> : null}
          {bite.recipeSlug ? (
            <Link href={`/recipes/${bite.recipeSlug}`} className="inline-flex rounded-full bg-white px-4 py-2 text-sm font-semibold text-ink">
              View Recipe
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function BiteComposer({
  recipes,
  onClose,
  onPosted,
}: {
  recipes: { slug: string; title: string }[];
  onClose: () => void;
  onPosted: () => void;
}) {
  const [preview, setPreview] = useState("");
  const [kind, setKind] = useState<"image" | "video">("image");
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState("");
  const [recipeSlug, setRecipeSlug] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [edits, setEdits] = useState<MediaEdits>(emptyEdits);

  function pick(next: File | undefined) {
    if (!next) return;
    setFile(next);
    setKind(next.type.startsWith("video/") ? "video" : "image");
    setPreview(URL.createObjectURL(next));
    setEdits(emptyEdits());
  }

  async function share() {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const mediaUrl = kind === "video" ? await uploadVideo(file, undefined, edits) : await uploadPhoto(await compressPhoto(file), undefined, edits);
      const res = await fetch("/api/bites", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mediaUrl, caption, recipeSlug: recipeSlug || undefined }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Could not share that Bite.");
      onPosted();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not share that Bite.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[95] flex flex-col bg-[#121110] text-[#f6efe6]">
      <div className="flex items-center justify-between px-4 py-3">
        <button type="button" className="text-sm font-semibold" onClick={onClose}>
          Close
        </button>
        <p className="font-display text-lg">New Bite</p>
        <span className="w-12" />
      </div>
      <div className="relative min-h-0 flex-1 bg-black">
        {preview ? (
          <>
            {kind === "video" ? (
              <video src={preview} className="h-full w-full object-cover" controls playsInline />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="" className="h-full w-full object-cover" />
            )}
            <button type="button" className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-[#f6f3ee] px-5 py-2 text-sm font-semibold text-[#121110]" onClick={() => setEditing(true)}>
              Edit
            </button>
          </>
        ) : (
          <label className="grid h-full cursor-pointer place-items-center text-sm text-white/80">
            Choose a photo or video
            <input className="sr-only" type="file" accept="image/*,video/*" onChange={(event) => pick(event.target.files?.[0])} />
          </label>
        )}
      </div>
      <div className="space-y-3 px-4 py-4">
        <input
          value={caption}
          maxLength={140}
          onChange={(event) => setCaption(event.target.value)}
          placeholder="Add a caption"
          className="w-full border border-white/20 bg-transparent px-3 py-2 text-sm outline-none"
        />
        <select value={recipeSlug} onChange={(event) => setRecipeSlug(event.target.value)} className="w-full border border-white/20 bg-[#121110] px-3 py-2 text-sm">
          <option value="">Link a recipe</option>
          {recipes.map((recipe) => (
            <option key={recipe.slug} value={recipe.slug}>
              {recipe.title}
            </option>
          ))}
        </select>
        {error ? <p className="text-sm text-[#f0b4a0]">{error}</p> : null}
        <button type="button" className="btn btn-primary w-full py-3" disabled={!file || busy} onClick={() => void share()}>
          {busy ? "Sharing" : "Share Bite"}
        </button>
      </div>
      {editing && file ? (
        <MediaEditor
          file={file}
          kind={kind}
          onCancel={() => setEditing(false)}
          onDone={(next) => {
            setEdits(next);
            setEditing(false);
          }}
        />
      ) : null}
    </div>
  );
}

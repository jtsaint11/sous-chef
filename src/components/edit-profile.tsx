"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createPortal } from "react-dom";
import { BlockButton, FollowButton } from "@/components/engage";
import { CloseIcon } from "@/components/icons";
import { Avatar, Badge } from "@/components/ui";
import { act } from "@/lib/client";
import type { Role } from "@/lib/types";

const BIO_MAX = 280;

export function ProfileHeader({
  displayName,
  username,
  bio,
  hue,
  role,
  avatarUrl,
  isSelf,
  following,
  signedIn,
  blockedByMe,
  startOpen = false,
}: {
  displayName: string;
  username: string;
  bio: string;
  hue: number;
  role: Role;
  avatarUrl: string;
  isSelf: boolean;
  following: boolean;
  signedIn: boolean;
  blockedByMe: boolean;
  startOpen?: boolean;
}) {
  const [open, setOpen] = useState(startOpen);
  const router = useRouter();
  function close() {
    setOpen(false);
    if (startOpen) router.replace(`/u/${username}`, { scroll: false });
  }
  return (
    <header className="flex items-start gap-4 border-b border-line pb-5">
      {isSelf ? (
        <button type="button" className="rounded-full" onClick={() => setOpen(true)} aria-label="Edit profile photo">
          <Avatar name={displayName} hue={hue} size={84} src={avatarUrl} />
        </button>
      ) : (
        <Avatar name={displayName} hue={hue} size={84} src={avatarUrl} />
      )}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-display text-4xl leading-none tracking-[-0.03em]">{displayName}</h1>
          <Badge role={role} />
        </div>
        <p className="mt-1 text-sm text-muted">@{username}</p>
        {bio ? (
          <p className="mt-3 max-w-xl font-display text-lg italic leading-snug">{bio}</p>
        ) : isSelf ? (
          <button type="button" className="mt-3 font-display text-lg italic text-muted" onClick={() => setOpen(true)}>
            Add a bio
          </button>
        ) : null}
        <div className="mt-4 flex flex-wrap gap-2">
          {isSelf ? (
            <>
              <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>
                Edit profile
              </button>
              <Link href="/cookbook" className="btn btn-ghost">Cookbook</Link>
              <Link href="/recipes/new" className="btn btn-ghost">New recipe</Link>
            </>
          ) : (
            <>
              {blockedByMe ? null : <FollowButton username={username} following={following} signedIn={signedIn} />}
              <Link href={`/messages?to=${username}`} className="btn btn-ghost">Message</Link>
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
          onClose={close}
        />
      ) : null}
    </header>
  );
}

function Editor({
  displayName,
  bio,
  hue,
  avatarUrl,
  onClose,
}: {
  displayName: string;
  bio: string;
  hue: number;
  avatarUrl: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const [name, setName] = useState(displayName);
  const [note, setNote] = useState(bio);
  const [preview, setPreview] = useState(avatarUrl);
  const [file, setFile] = useState<Blob | null>(null);
  const [removed, setRemoved] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onFile(next: File | null) {
    if (!next) return;
    setError("");
    try {
      const blob = await squareAvatar(next);
      setFile(blob);
      setRemoved(false);
      setPreview(URL.createObjectURL(blob));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't read that photo.");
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
        className="absolute inset-x-0 bottom-0 max-h-[90vh] overflow-auto border border-line bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:inset-auto md:left-1/2 md:top-1/2 md:w-[28rem] md:-translate-x-1/2 md:-translate-y-1/2"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-3xl">Edit profile</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="grid h-9 w-9 place-items-center">
            <CloseIcon size={18} />
          </button>
        </div>
        <div className="mt-5 flex flex-col items-center">
          <Avatar name={name || displayName} hue={hue} size={112} src={removed ? "" : preview} />
          <div className="mt-3 flex gap-4 text-sm font-semibold">
            <label className="cursor-pointer text-terra">
              New photo
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(event) => void onFile(event.target.files?.[0] ?? null)}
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
    </div>,
    document.body,
  );
}

async function squareAvatar(file: File) {
  if (!file.type.startsWith("image/")) throw new Error("Use a JPEG, PNG, or WebP photo.");
  if (file.size > 12_000_000) throw new Error("Choose a photo under 12 MB.");
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = 400;
  canvas.height = 400;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Couldn't read that photo.");
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, 400, 400);
  bitmap.close();
  const blob = await blobOf(canvas, "image/webp", 0.82) ?? await blobOf(canvas, "image/jpeg", 0.82);
  if (!blob) throw new Error("Couldn't prepare that photo.");
  if (blob.size <= 250_000) return blob;
  const smaller = await blobOf(canvas, blob.type, 0.62);
  if (!smaller || smaller.size > 250_000) throw new Error("That photo is still too large.");
  return smaller;
}

function blobOf(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
}

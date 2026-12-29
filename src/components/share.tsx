"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { CloseIcon, CookbookIcon, SendIcon } from "@/components/icons";
import { act } from "@/lib/client";
import { ENABLE_MESSAGES } from "@/lib/flags";
import { tap } from "@/lib/haptics";

type Cook = { username: string; display_name: string; hue: number; avatar_url?: string };
type Collection = { id: string; name: string; checked: boolean };

export function SaveButton({
  saved,
  signedIn,
  targetType,
  targetId,
  onChange,
}: {
  saved: boolean;
  signedIn: boolean;
  targetType: "post" | "recipe";
  targetId: string;
  onChange?: (saved: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const [on, setOn] = useState(saved);
  const [seenSaved, setSeenSaved] = useState(saved);
  if (seenSaved !== saved) {
    setSeenSaved(saved);
    setOn(saved);
  }
  const [pop, setPop] = useState(false);
  const router = useRouter();

  async function toggle() {
    if (!signedIn) {
      router.push(`/sign-in?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
      return;
    }
    const next = !on;
    setOn(next);
    onChange?.(next);
    if (next) {
      tap(18);
      setPop(true);
    }
    try {
      await act({ type: next ? "bookmark" : "unbookmark", targetType, targetId });
      if (next) setOpen(true);
    } catch {
      setOn(!next);
      onChange?.(!next);
    }
  }

  return (
    <>
      <button type="button" aria-label={on ? "Unsave" : "Save"} onClick={() => void toggle()} className={`press grid h-9 w-9 place-items-center ${on ? "text-[#E85D04]" : "text-ink"}`}>
        <span className={`save-book ${pop ? "save-book-pop" : ""}`} onAnimationEnd={() => setPop(false)}>
          <CookbookIcon filled={on} size={20} />
        </span>
      </button>
      {open ? <OrganizeSheet targetType={targetType} targetId={targetId} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function OrganizeSheet({ targetType, targetId, onClose }: { targetType: "post" | "recipe"; targetId: string; onClose: () => void }) {
  const [items, setItems] = useState<Collection[]>([]);
  const [name, setName] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    void fetch(`/api/cookbook?targetType=${targetType}&targetId=${targetId}`)
      .then((res) => res.json())
      .then((data: { collections?: Collection[] }) => setItems(data.collections ?? []))
      .catch(() => undefined);
  }, [targetType, targetId]);

  async function create() {
    const trimmed = name.trim();
    if (trimmed.length < 2) return;
    const created = (await act({ type: "createCollection", name: trimmed })) as { id: string; name: string };
    setItems((list) => [...list, { id: created.id, name: created.name, checked: true }]);
    setName("");
    tap(8);
  }

  async function save() {
    await act({
      type: "setCollections",
      targetType,
      targetId,
      ids: items.filter((item) => item.checked).map((item) => item.id),
    });
    const chosen = items.find((item) => item.checked);
    if (chosen && note.trim()) {
      await act({ type: "saveNote", collectionId: chosen.id, targetType, targetId, note });
    }
    tap(8);
    onClose();
  }

  return createPortal(
    <div className="fixed inset-0 z-50 bg-black/40" onClick={onClose}>
      <div className="absolute inset-x-0 bottom-0 rounded-t-3xl border border-line bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:inset-auto md:left-1/2 md:top-1/2 md:w-[26rem] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-3xl" onClick={(event) => event.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <p className="font-display text-2xl">Organize into collection</p>
          <button type="button" aria-label="Close" onClick={onClose}><CloseIcon size={18} /></button>
        </div>
        <ul className="max-h-56 space-y-1 overflow-auto">
          {items.map((item) => (
            <li key={item.id}>
              <label className="flex items-center gap-3 rounded-2xl px-2 py-2 hover:bg-chip">
                <input type="checkbox" checked={item.checked} onChange={() => setItems((list) => list.map((row) => (row.id === item.id ? { ...row, checked: !row.checked } : row)))} />
                <span className="font-semibold">{item.name}</span>
              </label>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex gap-2">
          <input className="field" placeholder="New collection" value={name} onChange={(event) => setName(event.target.value)} />
          <button type="button" className="btn btn-ghost" onClick={() => void create()}>Add</button>
        </div>
        <label className="mt-3 block text-sm font-semibold">
          Private note
          <textarea className="field mt-1 min-h-16 font-normal" maxLength={400} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Only you can see this." />
        </label>
        <button type="button" className="btn btn-primary mt-3 w-full" onClick={() => void save()}>Save</button>
      </div>
    </div>,
    document.body,
  );
}

export function SendButton({
  signedIn,
  targetType,
  targetId,
}: {
  signedIn: boolean;
  targetType: "post" | "recipe";
  targetId: string;
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  if (!ENABLE_MESSAGES) return null;
  return (
    <>
      <button
        type="button"
        aria-label="Share"
        className="press grid h-9 w-9 place-items-center text-ink"
        onClick={() => {
          if (!signedIn) {
            router.push(`/sign-in?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
            return;
          }
          tap(8);
          setOpen(true);
        }}
      >
        <SendIcon size={18} />
      </button>
      {open ? <SendSheet targetType={targetType} targetId={targetId} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function SendSheet({ targetType, targetId, onClose }: { targetType: "post" | "recipe"; targetId: string; onClose: () => void }) {
  const [cooks, setCooks] = useState<Cook[]>([]);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    void fetch("/api/cooks")
      .then((res) => res.json())
      .then((data: { cooks?: Cook[] }) => setCooks(data.cooks ?? []))
      .catch(() => undefined);
  }, []);

  const shown = cooks.filter((cook) => `${cook.display_name} ${cook.username}`.toLowerCase().includes(query.trim().toLowerCase()));

  async function send() {
    if (!picked.length) return;
    try {
      await act({ type: "send", usernames: picked, body: note, shareType: targetType, shareId: targetId });
      setSent(true);
      tap(8);
      window.setTimeout(onClose, 700);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send that.");
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-50 bg-black/40" onClick={onClose}>
      <div className="absolute inset-x-0 bottom-0 max-h-[80vh] overflow-auto rounded-t-3xl border border-line bg-white p-4 md:inset-auto md:left-1/2 md:top-1/2 md:w-[26rem] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-3xl" onClick={(event) => event.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <p className="font-display text-2xl">Send to</p>
          <button type="button" aria-label="Close" onClick={onClose}><CloseIcon size={18} /></button>
        </div>
        <input className="field" placeholder="Search cooks" value={query} onChange={(event) => setQuery(event.target.value)} />
        <ul className="mt-3 max-h-56 space-y-1 overflow-auto">
          {shown.map((cook) => (
            <li key={cook.username}>
              <label className="flex items-center gap-3 rounded-2xl px-2 py-2 hover:bg-chip">
                <input
                  type="checkbox"
                  checked={picked.includes(cook.username)}
                  onChange={() => setPicked((list) => (list.includes(cook.username) ? list.filter((name) => name !== cook.username) : [...list, cook.username]))}
                />
                <span className="font-semibold">{cook.display_name}</span>
                <span className="text-sm text-muted">@{cook.username}</span>
              </label>
            </li>
          ))}
        </ul>
        <textarea className="field mt-3 min-h-16" maxLength={500} placeholder="We have to make this tonight" value={note} onChange={(event) => setNote(event.target.value)} />
        {error ? <p className="mt-2 text-sm text-terra">{error}</p> : null}
        <button type="button" className="btn btn-primary mt-3 w-full" disabled={!picked.length || sent} onClick={() => void send()}>
          {sent ? "Sent" : "Send"}
        </button>
      </div>
    </div>,
    document.body,
  );
}

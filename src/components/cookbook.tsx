"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import { Avatar, Photo } from "@/components/ui";
import type { OwnRecipe } from "@/lib/social";
import { act } from "@/lib/client";
import { minutesLabel } from "@/lib/format";
import { tap } from "@/lib/haptics";
import type { CollectionCard, SavedItem } from "@/lib/social";

export function MyRecipesCard({ recipes }: { recipes: OwnRecipe[] }) {
  return (
    <Link href="/cookbook/mine" className="block overflow-hidden border border-line bg-white">
      <div className="grid aspect-square grid-cols-2 gap-px bg-line">
        {[0, 1, 2, 3].map((index) =>
          recipes[index] ? (
            <Photo key={recipes[index].id} src={recipes[index].image} alt="" video={recipes[index].video} className="h-full w-full" />
          ) : (
            <span key={index} className="bg-chip" />
          ),
        )}
      </div>
      <div className="p-3">
        <p className="truncate font-display text-xl leading-tight">My Recipes</p>
        <p className="nums text-xs text-muted">{recipes.length} {recipes.length === 1 ? "recipe" : "recipes"}</p>
      </div>
    </Link>
  );
}

export function CollectionGrid({ cards, lead }: { cards: CollectionCard[]; lead?: ReactNode }) {
  return (
    <ul className="grid grid-cols-2 gap-4">
      {lead ? <li>{lead}</li> : null}
      {cards.map((card) => (
        <li key={card.id} className="overflow-hidden border border-line bg-white">
          <Link href={`/cookbook/${card.id}`} className="block">
            <div className="grid aspect-square grid-cols-2 gap-px bg-line">
              {[0, 1, 2, 3].map((index) =>
                card.covers[index] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={index} src={card.covers[index]} alt="" className="h-full w-full object-cover" />
                ) : (
                  <span key={index} className="bg-chip" />
                ),
              )}
            </div>
            <div className="p-3">
              <p className="truncate font-display text-xl leading-tight">{card.name}</p>
              <p className="nums text-xs text-muted">{card.count} saved</p>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function CollectionEditor({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const [value, setValue] = useState(name);
  const [editing, setEditing] = useState(false);

  async function rename() {
    const next = value.trim();
    if (next.length < 2 || next === name) {
      setEditing(false);
      return;
    }
    await act({ type: "renameCollection", id, name: next });
    tap(8);
    setEditing(false);
    router.refresh();
  }

  async function remove() {
    await act({ type: "deleteCollection", id });
    tap(8);
    router.push("/cookbook");
    router.refresh();
  }

  return (
    <div className="flex items-center gap-2">
      {editing ? (
        <input className="field" value={value} maxLength={40} onChange={(event) => setValue(event.target.value)} onBlur={() => void rename()} />
      ) : (
        <button type="button" className="text-sm font-semibold" onClick={() => setEditing(true)}>Rename</button>
      )}
      <button type="button" className="text-sm font-semibold text-terra" onClick={() => void remove()}>Delete</button>
    </div>
  );
}

export function SavedBoard({
  items,
  collectionId,
  collections,
}: {
  items: SavedItem[];
  collectionId?: string;
  collections: { id: string; name: string }[];
}) {
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState("");
  const [time, setTime] = useState("any");
  const tags = useMemo(() => [...new Set(items.flatMap((item) => item.tags))].slice(0, 12), [items]);
  const shown = items.filter((item) => {
    const hay = `${item.title} ${item.username} ${item.tags.join(" ")} ${item.note}`.toLowerCase();
    if (query.trim() && !hay.includes(query.trim().toLowerCase())) return false;
    if (tag && !item.tags.includes(tag)) return false;
    if (time === "30" && item.minutes > 30) return false;
    if (time === "60" && item.minutes > 60) return false;
    return true;
  });

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <input className="field max-w-xs" placeholder="Search saved" value={query} onChange={(event) => setQuery(event.target.value)} />
        <select className="field w-auto" value={time} onChange={(event) => setTime(event.target.value)}>
          <option value="any">Any time</option>
          <option value="30">30 minutes or less</option>
          <option value="60">60 minutes or less</option>
        </select>
        <select className="field w-auto" value={tag} onChange={(event) => setTag(event.target.value)}>
          <option value="">Any tag</option>
          {tags.map((item) => (
            <option key={item} value={item}>{item}</option>
          ))}
        </select>
      </div>
      {shown.length === 0 ? <p className="mt-6 text-sm text-muted">Nothing saved in this view yet.</p> : null}
      <ul className="mt-4 space-y-3">
        {shown.map((item) => (
          <SavedRow key={`${item.kind}-${item.id}`} item={item} collectionId={collectionId} collections={collections} />
        ))}
      </ul>
    </div>
  );
}

function SavedRow({
  item,
  collectionId,
  collections,
}: {
  item: SavedItem;
  collectionId?: string;
  collections: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [note, setNote] = useState(item.note);
  const [busy, setBusy] = useState(false);

  async function membership() {
    const res = await fetch(`/api/cookbook?targetType=${item.kind}&targetId=${item.id}`);
    const data = (await res.json()) as { collections?: { id: string; checked: boolean }[] };
    return (data.collections ?? []).filter((row) => row.checked).map((row) => row.id);
  }

  async function drop() {
    setBusy(true);
    if (collectionId) {
      const ids = (await membership()).filter((id) => id !== collectionId);
      await act({ type: "setCollections", targetType: item.kind, targetId: item.id, ids });
    } else {
      await act({ type: "unbookmark", targetType: item.kind, targetId: item.id });
    }
    tap(8);
    router.refresh();
  }

  async function move(nextId: string) {
    if (!nextId || nextId === collectionId) return;
    const ids = (await membership()).filter((id) => id !== collectionId);
    if (!ids.includes(nextId)) ids.push(nextId);
    await act({ type: "setCollections", targetType: item.kind, targetId: item.id, ids });
    if (note.trim()) {
      await act({ type: "saveNote", collectionId: nextId, targetType: item.kind, targetId: item.id, note });
    }
    tap(8);
    router.refresh();
  }

  return (
    <li className="flex gap-3 border-b border-line bg-white py-3">
      <Link href={item.href} className="shrink-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={item.image} alt="" className="h-20 w-20 object-cover" />
      </Link>
      <div className="min-w-0 flex-1">
        <Link href={item.href} className="block truncate font-display text-xl leading-tight">{item.title}</Link>
        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
          <Avatar name={item.displayName || item.username} hue={item.hue} size={16} src={item.avatarUrl} />
          <span className="nums">@{item.username}{item.minutes ? ` · ${minutesLabel(item.minutes)}` : ""}</span>
        </p>
        {collectionId ? (
          <textarea
            className="field mt-2 min-h-14 text-sm"
            maxLength={400}
            value={note}
            placeholder="Private cooking note"
            onChange={(event) => setNote(event.target.value)}
            onBlur={() => {
              if (note !== item.note) void act({ type: "saveNote", collectionId, targetType: item.kind, targetId: item.id, note });
            }}
          />
        ) : item.note ? (
          <p className="mt-1 text-sm text-muted">{item.note}</p>
        ) : null}
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {collectionId ? (
            <select className="field w-auto py-1 text-sm" defaultValue="" onChange={(event) => void move(event.target.value)}>
              <option value="">Move to</option>
              {collections.filter((collection) => collection.id !== collectionId).map((collection) => (
                <option key={collection.id} value={collection.id}>{collection.name}</option>
              ))}
            </select>
          ) : null}
          <button type="button" className="text-sm font-semibold text-terra" disabled={busy} onClick={() => void drop()}>Remove</button>
        </div>
      </div>
    </li>
  );
}

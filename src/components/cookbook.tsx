"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import { CalendarIcon, CookbookIcon, GroceryIcon, SearchIcon, TimerIcon, UtensilsIcon } from "@/components/icons";
import { AddGroceryButton } from "@/components/add-grocery";
import { MediaThumb } from "@/components/media-thumb";
import { Avatar, Photo } from "@/components/ui";
import { TypeCover } from "@/components/type-cover";
import type { OwnRecipe } from "@/lib/social";
import { act } from "@/lib/client";
import { minutesLabel } from "@/lib/format";
import { tap } from "@/lib/haptics";
import type { CollectionCard, SavedItem } from "@/lib/social";

export function CookbookSwitch({ current }: { current: "cookbook" | "grocery" | "week" }) {
  return (
    <div className="flex max-w-full flex-wrap rounded-full bg-chip p-0.5 text-sm">
      <Link href="/cookbook" className={`rounded-full px-3 py-1.5 ${current === "cookbook" ? "bg-paper font-semibold text-ink" : "text-muted"}`}>
        Cookbook
      </Link>
      <Link href="/week" className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 ${current === "week" ? "bg-paper font-semibold text-ink" : "text-muted"}`}>
        <CalendarIcon size={14} />
        This week
      </Link>
      <Link href="/grocery" className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 ${current === "grocery" ? "bg-paper font-semibold text-ink" : "text-muted"}`}>
        <GroceryIcon size={14} />
        Grocery List
      </Link>
    </div>
  );
}

const PRESET_FILTERS = [
  { id: "all", label: "All" },
  { id: "quick", label: "Quick" },
  { id: "dinner", label: "Dinner" },
  { id: "baking", label: "Baking" },
] as const;

export function MyRecipesCard({ recipes }: { recipes: OwnRecipe[] }) {
  return (
    <Link href="/cookbook/mine" className="press block overflow-hidden rounded-[18px] border border-line bg-paper">
      <div className="grid aspect-[4/3] grid-cols-2 gap-px bg-line">
        {[0, 1, 2, 3].map((index) =>
          recipes[index] ? (
            recipes[index].image ? <Photo key={recipes[index].id} src={recipes[index].image} alt="" video={recipes[index].video} className="h-full w-full" /> : <TypeCover key={recipes[index].id} title={recipes[index].title} className="h-full px-2 py-2" />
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
    <ul className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0">
      {lead ? <li className="w-40 shrink-0 sm:w-auto">{lead}</li> : null}
      {cards.map((card) => (
        <li key={card.id} className="w-40 shrink-0 overflow-hidden rounded-[18px] border border-line bg-paper sm:w-auto">
          <Link href={`/cookbook/${card.id}`} className="press block">
            <div className="grid aspect-[4/3] grid-cols-2 gap-px bg-line">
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
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState<"recent" | "fastest">("recent");
  const tags = useMemo(() => [...new Set(items.flatMap((item) => item.tags))].slice(0, 8), [items]);
  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const next = items.filter((item) => {
      const hay = `${item.title} ${item.username} ${item.tags.join(" ")} ${item.note}`.toLowerCase();
      if (needle && !hay.includes(needle)) return false;
      if (filter === "quick") return item.minutes > 0 && item.minutes <= 30;
      if (filter === "dinner") return /sunday|weeknight|skillet|gumbo|pasta|chicken|salmon|dinner/.test(hay);
      if (filter === "baking") return /dessert|cake|pistachio|raspberry|bake/.test(hay);
      if (filter !== "all" && !item.tags.includes(filter)) return false;
      return true;
    });
    if (sort === "fastest") return [...next].sort((a, b) => (a.minutes || 999) - (b.minutes || 999));
    return next;
  }, [filter, items, query, sort]);

  return (
    <div>
      <div className="relative">
        <SearchIcon size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
        <input
          className="field pl-10"
          placeholder="Search saved recipes"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label="Search saved recipes"
        />
      </div>
      <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
        {PRESET_FILTERS.map((item) => (
          <FilterPill key={item.id} active={filter === item.id} onClick={() => setFilter(item.id)}>
            {item.id === "quick" ? <TimerIcon size={13} /> : null}
            {item.id === "dinner" ? <UtensilsIcon size={13} /> : null}
            {item.label}
          </FilterPill>
        ))}
        {tags.map((tag) => (
          <FilterPill key={tag} active={filter === tag} onClick={() => setFilter(tag)}>
            {tag.replace(/-/g, " ")}
          </FilterPill>
        ))}
      </div>
      <div className="mt-3 flex items-center justify-between gap-3">
        <p className="nums text-sm text-muted">{shown.length} {shown.length === 1 ? "recipe" : "recipes"}</p>
        <div className="flex rounded-full bg-chip p-0.5 text-sm">
          <button type="button" className={`rounded-full px-3 py-1 ${sort === "recent" ? "bg-paper font-semibold text-ink" : "text-muted"}`} onClick={() => setSort("recent")}>
            Recent
          </button>
          <button type="button" className={`rounded-full px-3 py-1 ${sort === "fastest" ? "bg-paper font-semibold text-ink" : "text-muted"}`} onClick={() => setSort("fastest")}>
            Fastest
          </button>
        </div>
      </div>
      {shown.length === 0 ? (
        <EmptyCookbook
          title={items.length ? "Nothing in this view" : "Your cookbook is waiting"}
          body={items.length ? "Try another filter, or browse Discovery for a plate worth saving." : "Save a dish from Discovery and it lands here, ready to cook."}
        />
      ) : (
        <ul className="mt-4 grid grid-cols-2 gap-3">
          {shown.map((item) => (
            <SavedCard key={`${item.kind}-${item.id}`} item={item} collectionId={collectionId} collections={collections} />
          ))}
        </ul>
      )}
    </div>
  );
}

function FilterPill({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={() => {
        tap(6);
        onClick();
      }}
      className={`press inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-sm capitalize ${active ? "bg-ink text-white" : "bg-chip text-ink"}`}
    >
      {children}
    </button>
  );
}

function EmptyCookbook({ title, body }: { title: string; body: string }) {
  return (
    <div className="mt-8 rounded-[22px] border border-line bg-paper px-5 py-8 text-center">
      <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-chip text-terra">
        <CookbookIcon size={24} />
      </span>
      <p className="mt-4 font-display text-3xl tracking-[-0.03em]">{title}</p>
      <p className="mx-auto mt-2 max-w-sm text-sm text-muted">{body}</p>
      <Link href="/search" className="btn btn-primary mt-5 inline-flex">Explore Discovery</Link>
    </div>
  );
}

function SavedCard({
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
  const cookHref = item.slug ? `/recipes/${item.slug}/cook` : item.href.startsWith("/recipes/") ? `${item.href}/cook` : "";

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
    <li className="overflow-hidden rounded-[18px] border border-line bg-paper">
      <Link href={item.href} className="press relative block">
        <MediaThumb src={item.image} alt={item.title} video={item.video} className="aspect-[3/4] w-full" />
      </Link>
      <div className="p-3">
        <Link href={item.href} className="block font-display text-[1.15rem] leading-tight">{item.title}</Link>
        <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted">
          <Avatar name={item.displayName || item.username} hue={item.hue} size={16} src={item.avatarUrl} />
          <span className="truncate">@{item.username}{item.minutes ? ` · ${minutesLabel(item.minutes)}` : ""}</span>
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
          <p className="mt-1 line-clamp-2 text-sm text-muted">{item.note}</p>
        ) : null}
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {cookHref ? (
            <Link href={cookHref} className="text-sm font-semibold text-terra">Cook Mode</Link>
          ) : null}
          {item.kind === "recipe" ? <AddGroceryButton recipeId={item.id} slug={item.slug} signedIn compact /> : null}
          {collectionId ? (
            <select className="field w-auto py-1 text-sm" defaultValue="" onChange={(event) => void move(event.target.value)}>
              <option value="">Move to</option>
              {collections.filter((collection) => collection.id !== collectionId).map((collection) => (
                <option key={collection.id} value={collection.id}>{collection.name}</option>
              ))}
            </select>
          ) : null}
          <button type="button" className="ml-auto text-sm font-semibold text-muted" disabled={busy} onClick={() => void drop()}>
            Unsave
          </button>
        </div>
      </div>
    </li>
  );
}

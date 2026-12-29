"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArchiveIcon,
  BeefIcon,
  CheckIcon,
  CroissantIcon,
  FlaskIcon,
  GroceryIcon,
  LeafIcon,
  MilkIcon,
  PackageIcon,
  SnowflakeIcon,
} from "@/components/icons";
import { tap } from "@/lib/haptics";
import { CookbookSwitch } from "@/components/cookbook";
import type { GroceryItem, GroceryList } from "@/lib/grocery-types";

const AISLE_ICON = {
  Produce: LeafIcon,
  "Meat & Seafood": BeefIcon,
  "Dairy & Eggs": MilkIcon,
  Pantry: ArchiveIcon,
  Bakery: CroissantIcon,
  "Spices & Condiments": FlaskIcon,
  Frozen: SnowflakeIcon,
  Other: PackageIcon,
} as const;

function line(item: GroceryItem) {
  const qty = [item.quantity, item.unit].filter(Boolean).join(" ");
  return `${qty ? `${qty} ` : ""}${item.ingredientName}`;
}

export function GroceryBoard({ initial }: { initial: GroceryList }) {
  const [list, setList] = useState(initial);
  const [draft, setDraft] = useState("");
  const [source, setSource] = useState("all");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const visible = useMemo(() => {
    if (source === "all") return list;
    const match = (item: GroceryItem) => item.sourceRecipeIds.includes(source);
    return {
      ...list,
      groups: list.groups
        .map((group) => ({ ...group, items: group.items.filter(match) }))
        .filter((group) => group.items.length > 0),
      checked: list.checked.filter(match),
    };
  }, [list, source]);

  async function send(url: string, init: RequestInit) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(url, init);
      const data = (await res.json().catch(() => ({}))) as GroceryList & { error?: string };
      if (!res.ok) throw new Error(data.error || "Could not update the list.");
      setList(data);
      tap(8);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the list.");
    } finally {
      setBusy(false);
    }
  }

  async function addManual() {
    const text = draft.trim();
    if (!text) return;
    await send("/api/grocery-list/items", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text }),
    });
    setDraft("");
  }

  const empty = list.items.length === 0;

  return (
    <div className="mx-auto max-w-[640px] pb-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">Kitchen list</p>
          <h1 className="mt-1 font-display text-4xl tracking-[-0.03em]">Grocery List</h1>
          <p className="mt-1 font-display text-lg italic text-muted">Aisles first, recipes attached, nothing extra in the cart.</p>
        </div>
        <CookbookSwitch current="grocery" />
      </div>

      <form
        className="mt-5 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void addManual();
        }}
      >
        <input
          className="field"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Add olive oil or 2 avocados"
          aria-label="Add a grocery item"
        />
        <button type="submit" className="btn btn-primary shrink-0" disabled={busy || !draft.trim()}>
          Add
        </button>
      </form>
      {error ? <p className="mt-2 text-sm text-terra">{error}</p> : null}

      {list.sources.length ? (
        <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto">
          <FilterPill active={source === "all"} onClick={() => setSource("all")}>
            All recipes
          </FilterPill>
          {list.sources.map((item) => (
            <FilterPill key={item.id} active={source === item.id} onClick={() => setSource(item.id)}>
              {item.title}
            </FilterPill>
          ))}
        </div>
      ) : null}

      {empty ? (
        <div className="mt-8 rounded-[22px] border border-line bg-paper px-5 py-8 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-chip text-terra">
            <GroceryIcon size={24} />
          </span>
          <p className="mt-4 font-display text-3xl tracking-[-0.03em]">The list is clear</p>
          <p className="mx-auto mt-2 max-w-sm text-sm text-muted">Add a recipe from Cookbook or Discovery and the aisles fill themselves.</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Link href="/cookbook" className="btn btn-primary">
              Open Cookbook
            </Link>
            <Link href="/explore" className="btn btn-ghost">
              Explore Discovery
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          {visible.groups.map((group) => {
            const Icon = AISLE_ICON[group.aisle];
            return (
              <section key={group.aisle} className="rounded-[20px] bg-paper p-4">
                <div className="flex items-center gap-2 pb-3" style={{ borderBottom: "1px solid var(--hairline)" }}>
                  <span className="text-terra">
                    <Icon size={18} />
                  </span>
                  <h2 className="font-display text-2xl">{group.aisle}</h2>
                  <span className="nums ml-auto text-xs text-muted">{group.items.length}</span>
                </div>
                <ul>
                  {group.items.map((item) => (
                    <GroceryRow
                      key={item.id}
                      item={item}
                      onToggle={() =>
                        void send(`/api/grocery-list/items/${item.id}`, {
                          method: "PATCH",
                          headers: { "content-type": "application/json" },
                          body: JSON.stringify({ checked: true }),
                        })
                      }
                      onDelete={() => void send(`/api/grocery-list/items/${item.id}`, { method: "DELETE" })}
                    />
                  ))}
                </ul>
              </section>
            );
          })}

          {visible.checked.length ? (
            <section className="rounded-[20px] border border-line bg-chip/60 p-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-2xl">Checked</h2>
                <button
                  type="button"
                  className="text-sm font-semibold text-terra"
                  disabled={busy}
                  onClick={() => void send("/api/grocery-list/checked", { method: "DELETE" })}
                >
                  Clear Checked
                </button>
              </div>
              <ul className="mt-2">
                {visible.checked.map((item) => (
                  <GroceryRow
                    key={item.id}
                    item={item}
                    onToggle={() =>
                      void send(`/api/grocery-list/items/${item.id}`, {
                        method: "PATCH",
                        headers: { "content-type": "application/json" },
                        body: JSON.stringify({ checked: false }),
                      })
                    }
                    onDelete={() => void send(`/api/grocery-list/items/${item.id}`, { method: "DELETE" })}
                  />
                ))}
              </ul>
            </section>
          ) : null}

          <div className="flex justify-end">
            <button
              type="button"
              className="text-sm font-semibold text-muted"
              disabled={busy}
              onClick={() => void send("/api/grocery-list/all", { method: "DELETE" })}
            >
              Clear All
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function GroceryRow({ item, onToggle, onDelete }: { item: GroceryItem; onToggle: () => void; onDelete: () => void }) {
  return (
    <li className="flex items-start gap-3 border-b border-line py-3 last:border-b-0">
      <button
        type="button"
        aria-label={item.checked ? `Uncheck ${item.ingredientName}` : `Check ${item.ingredientName}`}
        onClick={onToggle}
        className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-[6px] border ${item.checked ? "border-terra bg-terra text-white" : "border-line bg-bg"}`}
      >
        {item.checked ? <CheckIcon size={12} /> : null}
      </button>
      <div className="min-w-0 flex-1">
        <p className={`text-[17px] leading-snug ${item.checked ? "text-muted line-through" : ""}`}>{line(item)}</p>
        {item.sourceRecipeTitles.length ? <p className="mt-1 text-xs text-muted">{item.sourceRecipeTitles.join(" · ")}</p> : null}
      </div>
      <button type="button" className="text-xs font-semibold text-muted" onClick={onDelete}>
        Remove
      </button>
    </li>
  );
}

function FilterPill({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      onClick={() => {
        tap(6);
        onClick();
      }}
      className={`press shrink-0 rounded-full px-3 py-1.5 text-sm ${active ? "bg-ink text-white" : "bg-chip text-ink"}`}
    >
      {children}
    </button>
  );
}

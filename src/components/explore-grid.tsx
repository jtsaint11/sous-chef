"use client";

import Link from "next/link";
import { useState, type ComponentType } from "react";
import { CitrusIcon, PepperIcon, RemixIcon, SparkIcon, TimerIcon } from "@/components/icons";
import type { FeedItem } from "@/lib/types";

const FILTERS: { id: string; label: string; icon?: ComponentType<{ size?: number }> }[] = [
  { id: "all", label: "All" },
  { id: "fast", label: "Under 25m", icon: TimerIcon },
  { id: "citrus", label: "Citrus", icon: CitrusIcon },
  { id: "remix", label: "Most Remixed", icon: RemixIcon },
  { id: "spicy", label: "Bold and spicy", icon: PepperIcon },
  { id: "date", label: "Date night", icon: SparkIcon },
];

export function ExploreGrid({ items }: { items: FeedItem[] }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  const remixes = items.filter((item) => item.remixed).slice(0, 8);
  const needle = query.trim().toLowerCase();
  const visible = items.filter((item) => {
    if (needle && !`${item.title} ${item.body} ${item.displayName} ${item.tags.join(" ")}`.toLowerCase().includes(needle)) return false;
    if (filter === "fast") return item.minutes > 0 && item.minutes <= 25;
    if (filter === "citrus") return item.tags.some((tag) => /citrus|orange|lemon|lime|grapefruit/.test(tag)) || /citrus|orange|lemon|lime/.test(item.title.toLowerCase());
    if (filter === "remix") return item.remixed;
    if (filter === "spicy") return /chili|spicy|heat|pepper|calabrian/.test(`${item.title} ${item.tags.join(" ")}`.toLowerCase());
    if (filter === "date") return /date|cake|salmon|salad|night/.test(`${item.title} ${item.tags.join(" ")}`.toLowerCase());
    return true;
  });

  return (
    <div>
      <input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search dishes, cooks, citrus…"
        className="field"
        aria-label="Search"
      />
      <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFilter(item.id)}
            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-sm font-semibold shadow-sm ${filter === item.id ? "bg-ink text-white" : "bg-white text-ink"}`}
          >
            {item.icon ? <item.icon size={14} /> : null}
            {item.label}
          </button>
        ))}
      </div>
      {remixes.length ? (
        <section className="mt-5">
          <h2 className="font-display text-2xl">Trending remixes</h2>
          <div className="no-scrollbar mt-3 flex gap-3 overflow-x-auto">
            {remixes.map((item) => (
              <Link key={item.id} href={item.kind === "recipe" ? `/recipes/${item.recipeSlug}` : `/p/${item.id}`} className="relative w-40 shrink-0 overflow-hidden rounded-2xl shadow-[0_10px_24px_rgba(70,40,20,0.12)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.image} alt={item.imageAlt} className="aspect-[4/5] w-full object-cover" />
                <p className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-2 pb-2 pt-8 text-sm font-semibold text-white">{item.title}</p>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
      <div className="mt-5 grid grid-cols-2 gap-2">
        {visible.map((item) => (
          <Link key={`${item.kind}-${item.id}`} href={item.kind === "recipe" ? `/recipes/${item.recipeSlug}` : `/p/${item.id}`} className="relative overflow-hidden rounded-2xl bg-white shadow-[0_10px_24px_rgba(70,40,20,0.08)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.image} alt={item.imageAlt} className="aspect-[4/5] w-full object-cover" />
            <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-2 pb-2 pt-10 text-white">
              <span className="line-clamp-2 font-display text-lg leading-tight">{item.title}</span>
              <span className="nums text-[11px] uppercase tracking-wide text-white/75">{item.minutes ? `${item.minutes} min` : ""}</span>
            </span>
          </Link>
        ))}
      </div>
      {visible.length === 0 ? <p className="mt-6 text-muted">Nothing matches that craving yet.</p> : null}
    </div>
  );
}

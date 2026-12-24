"use client";

import Link from "next/link";
import { useState, type ComponentType } from "react";
import { CitrusIcon, PepperIcon, RemixIcon, SparkIcon, TimerIcon } from "@/components/icons";
import { MediaThumb } from "@/components/media-thumb";
import { looksLikeVideo } from "@/lib/media-url";
import type { FeedItem } from "@/lib/types";

const FILTERS: { id: string; label: string; icon?: ComponentType<{ size?: number }> }[] = [
  { id: "all", label: "All" },
  { id: "fast", label: "Under 25m", icon: TimerIcon },
  { id: "citrus", label: "Citrus", icon: CitrusIcon },
  { id: "remix", label: "Most Remixed", icon: RemixIcon },
  { id: "spicy", label: "Bold and spicy", icon: PepperIcon },
  { id: "date", label: "Date night", icon: SparkIcon },
];

export function ExploreGrid({ items, initialQuery = "" }: { items: FeedItem[]; initialQuery?: string }) {
  const [query, setQuery] = useState(initialQuery);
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
            className={`inline-flex shrink-0 items-center gap-1 border px-3 py-1 text-sm ${filter === item.id ? "border-ink bg-ink text-white" : "border-line bg-white text-ink"}`}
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
              <Link key={item.id} href={item.kind === "recipe" ? `/recipes/${item.recipeSlug}` : `/p/${item.id}`} className="relative w-36 shrink-0 overflow-hidden">
                <MediaThumb src={item.image} alt={item.imageAlt} video={item.media[0]?.kind === "video" || looksLikeVideo(item.image)} className="aspect-[4/5] w-full" />
                <p className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-2 pb-2 pt-8 text-sm font-semibold text-white">{item.title}</p>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
      <div className="mt-5 grid grid-cols-3 gap-px bg-line">
        {visible.map((item) => (
          <Link key={`${item.kind}-${item.id}`} href={item.kind === "recipe" ? `/recipes/${item.recipeSlug}` : `/p/${item.id}`} className="bg-white" title={item.title}>
            <MediaThumb src={item.image} alt={item.imageAlt || item.title} video={item.media[0]?.kind === "video" || looksLikeVideo(item.image)} className="aspect-square w-full" />
          </Link>
        ))}
      </div>
      {visible.length === 0 ? <p className="mt-6 text-muted">Nothing matches that craving yet.</p> : null}
    </div>
  );
}

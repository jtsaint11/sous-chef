"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { SearchIcon } from "@/components/icons";
import { MediaThumb } from "@/components/media-thumb";
import { Avatar } from "@/components/ui";
import { act } from "@/lib/client";
import { tap } from "@/lib/haptics";

type SearchRecipe = {
  kind: "recipe" | "post";
  id: string;
  slug: string | null;
  title: string;
  image: string;
  video: boolean;
  author: string;
  username?: string;
  minutes: number;
  tags: string[];
  notes: string;
};
type SearchPerson = {
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string;
  hue: number;
  following: boolean;
  isSelf: boolean;
};
type Vibe = { id: string; label: string };
type SearchResult = {
  recipes: SearchRecipe[];
  people: SearchPerson[];
  suggestions: string[];
  suggestedPeople: SearchPerson[];
  discover?: SearchRecipe[];
  vibes?: Vibe[];
  vibe?: string;
};

const RECENT_KEY = "souschef.recent-searches";
const RECENT_EVENT = "souschef-recent-searches";
const EMPTY_RECENT: string[] = [];
const FALLBACK_VIBES: Vibe[] = [
  { id: "curated", label: "Curated" },
  { id: "trending", label: "Trending" },
  { id: "quick", label: "Quick" },
  { id: "pasta", label: "Pasta" },
  { id: "protein", label: "High Protein" },
  { id: "comfort", label: "Comfort" },
  { id: "citrus", label: "Citrus" },
  { id: "baking", label: "Baking" },
];

function hrefFor(item: SearchRecipe) {
  return item.kind === "recipe" && item.slug ? `/recipes/${item.slug}` : `/p/${item.id}`;
}

let recentCache: string[] = [];
let recentRaw = "";

function readRecent() {
  if (typeof window === "undefined") return EMPTY_RECENT;
  try {
    const raw = window.localStorage.getItem(RECENT_KEY) ?? "";
    if (raw === recentRaw) return recentCache;
    recentRaw = raw;
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    recentCache = Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string").slice(0, 6) : [];
    return recentCache;
  } catch {
    recentRaw = "";
    recentCache = [];
    return recentCache;
  }
}

function writeRecent(query: string) {
  const next = [query, ...readRecent().filter((item) => item.toLowerCase() !== query.toLowerCase())].slice(0, 6);
  window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event(RECENT_EVENT));
}

function subscribeRecent(onStoreChange: () => void) {
  window.addEventListener(RECENT_EVENT, onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    window.removeEventListener(RECENT_EVENT, onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

export function SearchPanel({ initialQuery = "" }: { initialQuery?: string }) {
  const [query, setQuery] = useState(initialQuery);
  const [scope, setScope] = useState<"all" | "recipes" | "people">("all");
  const [vibe, setVibe] = useState("curated");
  const [result, setResult] = useState<SearchResult | null>(null);
  const [error, setError] = useState("");
  const recent = useSyncExternalStore(subscribeRecent, readRecent, () => EMPTY_RECENT);
  const searching = query.trim().length > 0;

  useEffect(() => {
    const controller = new AbortController();
    const handle = window.setTimeout(() => {
      const params = new URLSearchParams({ q: query, scope, vibe });
      fetch(`/api/search?${params}`, { signal: controller.signal })
        .then(async (res) => {
          const data = (await res.json()) as SearchResult & { error?: string };
          if (!res.ok) throw new Error(data.error || "Search failed.");
          setResult(data);
          setError("");
        })
        .catch((err) => {
          if (err instanceof DOMException && err.name === "AbortError") return;
          setError(err instanceof Error ? err.message : "Search failed.");
        });
    }, 180);
    return () => {
      controller.abort();
      window.clearTimeout(handle);
    };
  }, [query, scope, vibe]);

  function runSearch(next: string) {
    const value = next.trim();
    setQuery(value);
    if (value) writeRecent(value);
  }

  const vibes = result?.vibes?.length ? result.vibes : FALLBACK_VIBES;
  const discover = result?.discover ?? [];

  return (
    <div>
      <div className="relative">
        <SearchIcon size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") runSearch(query);
          }}
          placeholder="Search recipes, ingredients, cooks"
          className="field pl-10 pr-16"
          aria-label="Search"
        />
        {query ? (
          <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted" onClick={() => setQuery("")}>
            Clear
          </button>
        ) : null}
      </div>

      {!searching ? (
        <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
          {vibes.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                tap(6);
                setVibe(item.id);
              }}
              className={`press shrink-0 rounded-full px-3 py-1.5 text-sm ${vibe === item.id ? "bg-ink text-white" : "bg-chip text-ink"}`}
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : (
        <div className="mt-3 flex gap-2">
          {(["all", "recipes", "people"] as const).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setScope(item)}
              className={`rounded-full px-3 py-1 text-sm capitalize ${scope === item ? "bg-ink text-white" : "bg-chip text-ink"}`}
            >
              {item === "people" ? "Cooks" : item}
            </button>
          ))}
        </div>
      )}

      {error ? <p className="mt-4 text-sm text-terra">{error}</p> : null}

      {!searching && result ? (
        <div className="mt-5 space-y-6">
          {recent.length ? (
            <section>
              <div className="flex items-center justify-between">
                <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">Recent</h2>
                <button
                  type="button"
                  className="text-xs font-semibold text-muted"
                  onClick={() => {
                    window.localStorage.removeItem(RECENT_KEY);
                    window.dispatchEvent(new Event(RECENT_EVENT));
                  }}
                >
                  Clear
                </button>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {recent.map((item) => (
                  <button key={item} type="button" className="press inline-flex items-center gap-1 rounded-full bg-chip px-3 py-1 text-sm" onClick={() => runSearch(item)}>
                    {item}
                  </button>
                ))}
              </div>
            </section>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {result.suggestions.map((item) => (
              <button key={item} type="button" className="press rounded-full border border-line bg-paper px-3 py-1 text-sm font-semibold" onClick={() => runSearch(item)}>
                {item}
              </button>
            ))}
          </div>
          <SuggestedCooks people={result.suggestedPeople} onFollow={(username, following) => updateFollow(username, following, setResult)} />
          <section>
            <div className="mb-3 flex items-end justify-between">
              <h2 className="font-display text-2xl">Discover</h2>
              <p className="nums text-sm text-muted">{discover.length} plates</p>
            </div>
            {discover.length ? (
              <div className="grid grid-cols-3 gap-px overflow-hidden rounded-[18px] bg-line">
                {discover.map((item) => (
                  <Link key={`${item.kind}-${item.id}`} href={hrefFor(item)} className="press bg-paper" title={item.title} aria-label={item.title}>
                    <MediaThumb src={item.image} alt="" video={item.video} className="aspect-[3/4] w-full" />
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted">Nothing in this craving yet. Try another vibe.</p>
            )}
          </section>
        </div>
      ) : null}

      {searching && result ? (
        <div className="mt-6 space-y-8">
          {scope !== "people" ? <RecipeResults recipes={result.recipes} /> : null}
          {scope !== "recipes" ? <PeopleList people={result.people} onFollow={(username, following) => updateFollow(username, following, setResult)} /> : null}
          {result.recipes.length === 0 && result.people.length === 0 ? <p className="text-muted">Nothing matches that search yet.</p> : null}
        </div>
      ) : null}
    </div>
  );
}

function updateFollow(username: string, following: boolean, setResult: (update: (current: SearchResult | null) => SearchResult | null) => void) {
  setResult((current) => {
    if (!current) return current;
    const mark = (person: SearchPerson) => (person.username === username ? { ...person, following } : person);
    return { ...current, people: current.people.map(mark), suggestedPeople: current.suggestedPeople.map(mark) };
  });
}

function SuggestedCooks({ people, onFollow }: { people: SearchPerson[]; onFollow: (username: string, following: boolean) => void }) {
  if (!people.length) return null;
  return (
    <section>
      <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">Suggested cooks</h2>
      <div className="no-scrollbar mt-3 flex gap-3 overflow-x-auto">
        {people.map((person) => (
          <div key={person.username} className="w-36 shrink-0 rounded-[18px] border border-line bg-paper p-3">
            <Link href={`/u/${person.username}`} className="block">
              <Avatar name={person.displayName} hue={person.hue} src={person.avatarUrl} size={48} />
              <span className="mt-2 block truncate text-sm font-semibold">{person.displayName}</span>
              <span className="block truncate text-xs text-muted">@{person.username}</span>
            </Link>
            {person.isSelf ? null : (
              <button
                type="button"
                className="btn btn-ghost mt-3 w-full py-1.5 text-xs"
                onClick={() => {
                  const next = !person.following;
                  onFollow(person.username, next);
                  void act({ type: next ? "follow" : "unfollow", username: person.username }).catch(() => onFollow(person.username, !next));
                }}
              >
                {person.following ? "Following" : "Follow"}
              </button>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

function RecipeResults({ recipes }: { recipes: SearchRecipe[] }) {
  if (!recipes.length) return null;
  return (
    <section>
      <h2 className="font-display text-2xl">Recipes and dishes</h2>
      <ul className="mt-3 grid grid-cols-2 gap-3">
        {recipes.map((recipe) => (
          <li key={`${recipe.kind}-${recipe.id}`} className="overflow-hidden rounded-[18px] border border-line bg-paper">
            <Link href={hrefFor(recipe)} className="press block">
              <MediaThumb src={recipe.image} alt={recipe.title} video={recipe.video} className="aspect-[4/5] w-full" />
              <span className="block p-3">
                <span className="block font-display text-lg leading-tight">{recipe.title}</span>
                <span className="mt-1 block text-xs text-muted">
                  {recipe.kind === "post" ? `Cooked by ${recipe.author}` : recipe.author}
                  {recipe.minutes ? ` · ${recipe.minutes} min` : ""}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function PeopleList({ people, onFollow }: { people: SearchPerson[]; onFollow: (username: string, following: boolean) => void }) {
  if (!people.length) return null;
  return (
    <section>
      <h2 className="font-display text-2xl">Cooks</h2>
      <ul className="mt-3 space-y-3">
        {people.map((person) => (
          <li key={person.username} className="flex items-center gap-3">
            <Link href={`/u/${person.username}`} className="flex min-w-0 flex-1 items-center gap-3">
              <Avatar name={person.displayName} hue={person.hue} src={person.avatarUrl} />
              <span className="min-w-0">
                <span className="block truncate font-semibold">{person.displayName}</span>
                <span className="block truncate text-sm text-muted">@{person.username}</span>
              </span>
            </Link>
            {person.isSelf ? null : (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  const next = !person.following;
                  onFollow(person.username, next);
                  void act({ type: next ? "follow" : "unfollow", username: person.username }).catch(() => onFollow(person.username, !next));
                }}
              >
                {person.following ? "Following" : "Follow"}
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

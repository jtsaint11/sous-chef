"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { MediaThumb } from "@/components/media-thumb";
import { Avatar } from "@/components/ui";
import { act } from "@/lib/client";

type SearchRecipe = {
  kind: "recipe" | "post";
  id: string;
  slug: string | null;
  title: string;
  image: string;
  video: boolean;
  author: string;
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
type SearchResult = {
  recipes: SearchRecipe[];
  people: SearchPerson[];
  suggestions: string[];
  suggestedPeople: SearchPerson[];
};

export function SearchPanel({ initialQuery = "" }: { initialQuery?: string }) {
  const [query, setQuery] = useState(initialQuery);
  const [scope, setScope] = useState<"all" | "recipes" | "people">("all");
  const [result, setResult] = useState<SearchResult | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const handle = window.setTimeout(() => {
      const params = new URLSearchParams({ q: query, scope });
      fetch(`/api/search?${params}`)
        .then(async (res) => {
          const data = (await res.json()) as SearchResult & { error?: string };
          if (!res.ok) throw new Error(data.error || "Search failed.");
          setResult(data);
          setError("");
        })
        .catch((err) => setError(err instanceof Error ? err.message : "Search failed."));
    }, 220);
    return () => window.clearTimeout(handle);
  }, [query, scope]);

  return (
    <div>
      <div className="relative">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search recipes, ingredients, cooks"
          className="field pr-16"
          aria-label="Search"
        />
        {query ? (
          <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted" onClick={() => setQuery("")}>
            Clear
          </button>
        ) : null}
      </div>
      <div className="mt-3 flex gap-2">
        {(["all", "recipes", "people"] as const).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setScope(item)}
            className={`rounded-full border px-3 py-1 text-sm capitalize ${scope === item ? "border-ink bg-ink text-white" : "border-line bg-white"}`}
          >
            {item}
          </button>
        ))}
      </div>
      {error ? <p className="mt-4 text-sm text-terra">{error}</p> : null}
      {!query && result ? (
        <div className="mt-6 space-y-6">
          <div className="flex flex-wrap gap-2">
            {result.suggestions.map((item) => (
              <button key={item} type="button" className="rounded-full bg-white px-3 py-1 text-sm font-semibold" onClick={() => setQuery(item)}>
                {item}
              </button>
            ))}
          </div>
          <PeopleList people={result.suggestedPeople} onFollow={(username, following) => updateFollow(username, following, setResult)} />
        </div>
      ) : null}
      {query && result ? (
        <div className="mt-6 space-y-8">
          {scope !== "people" ? <RecipeList recipes={result.recipes} /> : null}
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

function RecipeList({ recipes }: { recipes: SearchRecipe[] }) {
  if (!recipes.length) return null;
  return (
    <section>
      <h2 className="font-display text-2xl">Recipes and dishes</h2>
      <ul className="mt-3 space-y-3">
        {recipes.map((recipe) => (
          <li key={`${recipe.kind}-${recipe.id}`}>
            <Link href={recipe.kind === "recipe" && recipe.slug ? `/recipes/${recipe.slug}` : `/p/${recipe.id}`} className="flex gap-3">
              <MediaThumb src={recipe.image} alt={recipe.title} video={recipe.video} className="h-20 w-20 shrink-0" />
              <span>
                <span className="block font-semibold">{recipe.title}</span>
                <span className="mt-1 block text-sm text-muted">
                  {recipe.kind === "post" ? `Cooked by ${recipe.author}` : recipe.author}
                  {recipe.minutes ? ` · ${recipe.minutes} min` : ""}
                  {recipe.tags.length ? ` · ${recipe.tags.join(" · ")}` : ""}
                </span>
                {recipe.kind === "post" && recipe.notes ? <span className="mt-1 block text-sm text-muted">{recipe.notes}</span> : null}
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
      <h2 className="font-display text-2xl">People</h2>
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

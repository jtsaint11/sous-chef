"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CalendarIcon, CheckIcon, GroceryIcon, PlusIcon, SearchIcon, TrashIcon } from "@/components/icons";
import { CookbookSwitch } from "@/components/cookbook";
import { CookingTonightCard } from "@/components/cooking-tonight";
import { CookedItPrompt } from "@/components/cooked-it-prompt";
import { Photo } from "@/components/ui";
import { tap } from "@/lib/haptics";
import { localTimezone, weekdayLabel } from "@/lib/timezone";
import {
  MEAL_TYPES,
  MEAL_TYPE_LABELS,
  WEEKDAYS,
  type MealType,
  type PlanCandidate,
  type PlannedMeal,
  type Weekday,
  type WeeklyPlan,
} from "@/lib/weekly-plan-types";

const DAY_OPTIONS: { id: Weekday | "anytime"; label: string }[] = [
  { id: "sun", label: "Sun" },
  { id: "mon", label: "Mon" },
  { id: "tue", label: "Tue" },
  { id: "wed", label: "Wed" },
  { id: "thu", label: "Thu" },
  { id: "fri", label: "Fri" },
  { id: "sat", label: "Sat" },
  { id: "anytime", label: "Anytime" },
];

type Draft = {
  source: "recipe" | "custom";
  recipeId: string;
  title: string;
  note: string;
  weekday: Weekday | "anytime";
  mealType: MealType;
  customMealType: string;
};

const EMPTY_DRAFT: Draft = {
  source: "recipe",
  recipeId: "",
  title: "",
  note: "",
  weekday: "anytime",
  mealType: "dinner",
  customMealType: "",
};

class PlanRequestError extends Error {
  status: number;
  missingRoute: boolean;
  constructor(message: string, status: number, missingRoute: boolean) {
    super(message);
    this.status = status;
    this.missingRoute = missingRoute;
  }
}

async function send(url: string, init: RequestInit) {
  const res = await fetch(url, init);
  const data = (await res.json().catch(() => ({}))) as WeeklyPlan & { error?: string; grocery?: { message?: string } };
  if (!res.ok) {
    throw new PlanRequestError(data.error || "Could not update this week's plan.", res.status, res.status === 404 && !data.error);
  }
  return data;
}

function dinnersFallbackUrl(url: string) {
  return url.replace("/api/weekly-plan/meals", "/api/weekly-plan/dinners");
}

async function sendMeal(url: string, init: RequestInit) {
  try {
    return await send(url, init);
  } catch (error) {
    if (error instanceof PlanRequestError && error.missingRoute && url.includes("/api/weekly-plan/meals") && !url.includes("/grocery")) {
      return send(dinnersFallbackUrl(url), init);
    }
    throw error;
  }
}

function mealsOf(plan: WeeklyPlan) {
  return plan.meals ?? plan.dinners ?? [];
}

export function WeekPlanner({ initial }: { initial: WeeklyPlan }) {
  const [plan, setPlan] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [promptId, setPromptId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const tz = localTimezone();
  const meals = mealsOf(plan);

  const grouped = useMemo(() => {
    const buckets: { key: Weekday | "anytime"; label: string; meals: PlannedMeal[] }[] = WEEKDAYS.map((day) => ({
      key: day,
      label: weekdayLabel(day),
      meals: meals.filter((meal) => meal.weekday === day),
    }));
    buckets.push({
      key: "anytime",
      label: "Anytime",
      meals: meals.filter((meal) => !meal.weekday),
    });
    return buckets;
  }, [meals]);

  const candidates = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return plan.candidates;
    return plan.candidates.filter((candidate) => `${candidate.title} ${candidate.username}`.toLowerCase().includes(needle));
  }, [plan.candidates, query]);

  async function run(work: () => Promise<WeeklyPlan>) {
    setBusy(true);
    setError("");
    try {
      const next = await work();
      setPlan(next);
      tap(8);
      return next;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update this week's plan.");
      return null;
    } finally {
      setBusy(false);
    }
  }

  function openAdd(weekday: Weekday | "anytime" = "anytime") {
    setEditingId(null);
    setDraft({ ...EMPTY_DRAFT, weekday });
    setQuery("");
    setAdding(true);
  }

  function openEdit(meal: PlannedMeal) {
    setAdding(false);
    setEditingId(meal.id);
    setDraft({
      source: meal.recipe ? "recipe" : "custom",
      recipeId: meal.recipe?.id ?? "",
      title: meal.recipe ? "" : meal.title,
      note: meal.note,
      weekday: meal.weekday ?? "anytime",
      mealType: meal.mealType,
      customMealType: meal.customMealType,
    });
    setQuery("");
  }

  async function saveDraft() {
    const selected = plan.candidates.find((candidate) => candidate.id === draft.recipeId || candidate.slug === draft.recipeId);
    const payload = {
      recipeId: draft.source === "recipe" ? draft.recipeId : null,
      slug: draft.source === "recipe" ? selected?.slug : undefined,
      title: draft.source === "custom" ? draft.title : undefined,
      note: draft.note,
      weekday: draft.weekday === "anytime" ? null : draft.weekday,
      mealType: draft.mealType,
      customMealType: draft.mealType === "custom" ? draft.customMealType : "",
      timezone: tz,
    };
    if (draft.source === "recipe" && !draft.recipeId) {
      setError("Choose a recipe from your cookbook.");
      return;
    }
    if (draft.source === "custom" && draft.title.trim().length < 1) {
      setError("Add a meal title.");
      return;
    }
    if (draft.mealType === "custom" && draft.customMealType.trim().length < 1) {
      setError("Name that custom meal type.");
      return;
    }
    const next = editingId
      ? await run(() =>
          sendMeal(`/api/weekly-plan/meals/${editingId}?tz=${encodeURIComponent(tz)}`, {
            method: "PATCH",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(payload),
          }),
        )
      : await run(() =>
          sendMeal(`/api/weekly-plan/meals?tz=${encodeURIComponent(tz)}`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(payload),
          }),
        );
    if (next) {
      setAdding(false);
      setEditingId(null);
      setDraft(EMPTY_DRAFT);
    }
  }

  return (
    <div className="mx-auto max-w-[720px] pb-4">
      <div>
        <h1 className="font-display text-4xl tracking-[-0.03em]">Cookbook</h1>
        <div className="mt-4">
          <CookbookSwitch current="week" />
        </div>
        <div className="mt-6 flex items-end justify-between gap-3">
          <h2 className="font-display text-3xl tracking-[-0.03em]">This week</h2>
          <p className="nums text-sm text-muted">
            {meals.length} {meals.length === 1 ? "meal" : "meals"}
          </p>
        </div>
      </div>

      {plan.tonight ? (
        <div className="mt-6">
          <CookingTonightCard
            dinner={plan.tonight}
            onPrivate={() => void run(() => send(`/api/weekly-plan?tz=${encodeURIComponent(tz)}`, { method: "GET" }))}
          />
        </div>
      ) : null}

      <div className="mt-5 flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => openAdd(plan.todayWeekday)}>
          <PlusIcon size={16} />
          Add meal
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          disabled={busy || meals.length === 0}
          onClick={() =>
            void run(async () => {
              const next = await send(`/api/weekly-plan/grocery?tz=${encodeURIComponent(tz)}`, { method: "POST" });
              setNote(next.grocery?.message || "Added this week's meals to the grocery list.");
              return next;
            })
          }
        >
          <GroceryIcon size={16} />
          Add week to Grocery List
        </button>
        <Link href="/grocery" className="btn btn-ghost">
          Open Grocery List
        </Link>
      </div>

      {error ? <p className="mt-3 text-sm text-terra">{error}</p> : null}
      {note ? <p className="mt-3 text-sm text-muted">{note}</p> : null}

      {adding || editingId ? (
        <MealEditor
          draft={draft}
          candidates={candidates}
          query={query}
          busy={busy}
          editing={Boolean(editingId)}
          onQuery={setQuery}
          onDraft={setDraft}
          onCancel={() => {
            setAdding(false);
            setEditingId(null);
          }}
          onSave={() => void saveDraft()}
        />
      ) : null}

      <div className="mt-6 grid gap-4">
        {grouped.map((group) => (
          <section key={group.key} className="rounded-[22px] border border-line bg-paper p-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-2xl tracking-[-0.03em]">
                {group.label}
                {group.key === plan.todayWeekday ? <span className="ml-2 text-sm font-sans font-semibold text-terra"> Today</span> : null}
              </h3>
              <button
                type="button"
                className="inline-flex items-center gap-1 text-sm font-semibold text-terra"
                onClick={() => openAdd(group.key)}
              >
                <PlusIcon size={14} />
                Add
              </button>
            </div>
            {group.meals.length === 0 ? (
              <p className="mt-3 text-sm text-muted">No meals</p>
            ) : (
              <ul className="mt-3 grid gap-2">
                {group.meals.map((meal) => (
                  <MealRow
                    key={meal.id}
                    meal={meal}
                    busy={busy}
                    promptOpen={promptId === meal.id}
                    onEdit={() => openEdit(meal)}
                    onPrompt={() => setPromptId(meal.id)}
                    onRemove={() =>
                      void run(() => sendMeal(`/api/weekly-plan/meals/${meal.id}?tz=${encodeURIComponent(tz)}`, { method: "DELETE" }))
                    }
                    onGrocery={() =>
                      void run(async () => {
                        const next = await send(`/api/weekly-plan/meals/${meal.id}/grocery?tz=${encodeURIComponent(tz)}`, {
                          method: "POST",
                        });
                        setNote(next.grocery?.message || "Added to the grocery list.");
                        return next;
                      })
                    }
                    onCookedCustom={() =>
                      void run(() =>
                        send(`/api/weekly-plan/cooked?tz=${encodeURIComponent(tz)}`, {
                          method: "POST",
                          headers: { "content-type": "application/json" },
                          body: JSON.stringify({ mealId: meal.id, dinnerId: meal.id, timezone: tz }),
                        }),
                      )
                    }
                    onCooked={() => void run(() => send(`/api/weekly-plan?tz=${encodeURIComponent(tz)}`, { method: "GET" }))}
                  />
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>

      <ReminderCard
        plan={plan}
        busy={busy}
        onSave={(enabled, time) =>
          void run(() =>
            send(`/api/weekly-plan?tz=${encodeURIComponent(tz)}`, {
              method: "PUT",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ enabled, time, timezone: tz }),
            }),
          )
        }
      />
    </div>
  );
}

function MealEditor({
  draft,
  candidates,
  query,
  busy,
  editing,
  onQuery,
  onDraft,
  onCancel,
  onSave,
}: {
  draft: Draft;
  candidates: PlanCandidate[];
  query: string;
  busy: boolean;
  editing: boolean;
  onQuery: (value: string) => void;
  onDraft: (draft: Draft) => void;
  onCancel: () => void;
  onSave: () => void;
}) {
  return (
    <section className="mt-5 rounded-[22px] border border-line bg-paper p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-3xl">{editing ? "Edit meal" : "Add meal"}</h2>
        <button type="button" className="text-sm font-semibold text-muted" onClick={onCancel}>
          Close
        </button>
      </div>

      <div className="mt-4 flex rounded-full bg-chip p-0.5 text-sm">
        <button
          type="button"
          className={`flex-1 rounded-full px-3 py-1.5 ${draft.source === "recipe" ? "bg-paper font-semibold text-ink" : "text-muted"}`}
          onClick={() => onDraft({ ...draft, source: "recipe" })}
        >
          Recipe
        </button>
        <button
          type="button"
          className={`flex-1 rounded-full px-3 py-1.5 ${draft.source === "custom" ? "bg-paper font-semibold text-ink" : "text-muted"}`}
          onClick={() => onDraft({ ...draft, source: "custom", recipeId: "" })}
        >
          Custom
        </button>
      </div>

      {draft.source === "recipe" ? (
        <div className="mt-4">
          <div className="relative">
            <SearchIcon size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
            <input
              className="field pl-10"
              placeholder="Search cookbook"
              value={query}
              onChange={(event) => onQuery(event.target.value)}
              aria-label="Search cookbook"
            />
          </div>
          {candidates.length === 0 ? (
            <p className="mt-3 text-sm text-muted">Save a recipe, or write one of your own, then pick it here.</p>
          ) : (
            <ul className="mt-3 grid max-h-64 gap-2 overflow-y-auto">
              {candidates.map((candidate) => {
                const active = draft.recipeId === candidate.id;
                return (
                  <li key={candidate.id}>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onDraft({ ...draft, recipeId: candidate.id })}
                      className={`press flex w-full items-center gap-3 rounded-[16px] border p-2 text-left ${
                        active ? "border-ink bg-chip" : "border-line bg-bg"
                      }`}
                    >
                      {candidate.image ? (
                        <Photo src={candidate.image} alt="" className="h-12 w-12 rounded-[12px]" />
                      ) : (
                        <span className="h-12 w-12 rounded-[12px] bg-chip" />
                      )}
                      <span className="min-w-0">
                        <span className="block truncate font-display text-xl leading-tight">{candidate.title}</span>
                        <span className="text-xs text-muted">@{candidate.username}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : (
        <div className="mt-4 grid gap-3">
          <input
            className="field"
            placeholder="Meal title"
            maxLength={80}
            value={draft.title}
            onChange={(event) => onDraft({ ...draft, title: event.target.value })}
            aria-label="Meal title"
          />
        </div>
      )}

      <textarea
        className="field mt-3 min-h-16 text-sm"
        placeholder="Note"
        maxLength={240}
        value={draft.note}
        onChange={(event) => onDraft({ ...draft, note: event.target.value })}
        aria-label="Meal note"
      />

      <div className="mt-4">
        <p className="text-sm font-semibold">Day</p>
        <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto">
          {DAY_OPTIONS.map((day) => (
            <button
              key={day.id}
              type="button"
              className={`press shrink-0 rounded-full px-3 py-1.5 text-sm ${
                draft.weekday === day.id ? "bg-ink text-white" : "bg-chip text-ink"
              }`}
              onClick={() => onDraft({ ...draft, weekday: day.id })}
            >
              {day.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4">
        <p className="text-sm font-semibold">Meal</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {MEAL_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              className={`press rounded-full px-3 py-1.5 text-sm ${draft.mealType === type ? "bg-ink text-white" : "bg-chip text-ink"}`}
              onClick={() => onDraft({ ...draft, mealType: type })}
            >
              {MEAL_TYPE_LABELS[type]}
            </button>
          ))}
        </div>
        {draft.mealType === "custom" ? (
          <input
            className="field mt-3"
            placeholder="Custom meal type"
            maxLength={40}
            value={draft.customMealType}
            onChange={(event) => onDraft({ ...draft, customMealType: event.target.value })}
            aria-label="Custom meal type"
          />
        ) : null}
      </div>

      <button type="button" className="btn btn-primary mt-5" disabled={busy} onClick={onSave}>
        {editing ? "Save meal" : "Add meal"}
      </button>
    </section>
  );
}

function MealRow({
  meal,
  busy,
  promptOpen,
  onEdit,
  onPrompt,
  onRemove,
  onGrocery,
  onCookedCustom,
  onCooked,
}: {
  meal: PlannedMeal;
  busy: boolean;
  promptOpen: boolean;
  onEdit: () => void;
  onPrompt: () => void;
  onRemove: () => void;
  onGrocery: () => void;
  onCookedCustom: () => void;
  onCooked: () => void;
}) {
  return (
    <li className={`rounded-[16px] border border-line bg-bg p-3 ${meal.cooked ? "opacity-70" : ""}`}>
      <div className="flex gap-3">
        {meal.recipe?.image ? (
          <Photo src={meal.recipe.image} alt="" className="h-14 w-14 rounded-[12px]" />
        ) : (
          <span className="grid h-14 w-14 place-items-center rounded-[12px] bg-chip text-terra">
            <CalendarIcon size={18} />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">{meal.mealLabel}</p>
          {meal.recipe ? (
            <Link href={`/recipes/${meal.recipe.slug}`} className="block truncate font-display text-xl leading-tight">
              {meal.title}
            </Link>
          ) : (
            <p className="truncate font-display text-xl leading-tight">{meal.title}</p>
          )}
          {meal.note ? <p className="mt-1 line-clamp-2 text-sm text-muted">{meal.note}</p> : null}
        </div>
        {meal.cooked ? (
          <span className="grid h-8 w-8 place-items-center rounded-full bg-chip text-terra" aria-label="Cooked">
            <CheckIcon size={16} />
          </span>
        ) : null}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm font-semibold">
        {meal.recipe ? (
          <Link href={`/recipes/${meal.recipe.slug}/cook`} className="text-terra">
            Cook Mode
          </Link>
        ) : null}
        <button type="button" disabled={busy} onClick={onGrocery}>
          Grocery
        </button>
        <button type="button" disabled={busy} onClick={onEdit}>
          Edit
        </button>
        {!meal.cooked ? (
          <button type="button" onClick={meal.recipe ? onPrompt : onCookedCustom}>
            Mark cooked
          </button>
        ) : null}
        <button type="button" className="ml-auto inline-flex items-center gap-1 text-muted" disabled={busy} onClick={onRemove}>
          <TrashIcon size={14} />
          Remove
        </button>
      </div>
      {promptOpen && meal.recipe ? (
        <div className="mt-3">
          <CookedItPrompt
            recipeId={meal.recipe.id}
            slug={meal.recipe.slug}
            title={meal.title}
            dinnerId={meal.id}
            onPrivate={onCooked}
          />
        </div>
      ) : null}
    </li>
  );
}

function ReminderCard({
  plan,
  busy,
  onSave,
}: {
  plan: WeeklyPlan;
  busy: boolean;
  onSave: (enabled: boolean, time: string) => void;
}) {
  const [enabled, setEnabled] = useState(plan.reminders.enabled);
  const [time, setTime] = useState(plan.reminders.time);

  async function toggle() {
    const next = !enabled;
    if (next && typeof Notification !== "undefined" && Notification.permission === "default") {
      await Notification.requestPermission().catch(() => undefined);
    }
    setEnabled(next);
    onSave(next, time);
  }

  return (
    <section className="mt-6 rounded-[22px] border border-line bg-paper p-5">
      <h2 className="font-display text-3xl">Cook-tonight reminders</h2>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          className={`btn ${enabled ? "btn-primary" : "btn-ghost"}`}
          disabled={busy}
          onClick={() => void toggle()}
          aria-pressed={enabled}
        >
          {enabled ? "Reminders on" : "Reminders off"}
        </button>
        <label className="flex items-center gap-2 text-sm">
          Time
          <input
            className="field w-auto py-1.5"
            type="time"
            value={time}
            disabled={busy}
            onChange={(event) => setTime(event.target.value)}
            onBlur={() => onSave(enabled, time)}
          />
        </label>
      </div>
    </section>
  );
}

export function WeekInviteCard({
  picked,
  tonightTitle,
}: {
  picked: number;
  tonightTitle?: string | null;
}) {
  return (
    <Link href="/week" className="press mt-5 block rounded-[22px] border border-line bg-paper px-5 py-5">
      <h2 className="font-display text-3xl tracking-[-0.03em]">{tonightTitle || "This week"}</h2>
      <p className="nums mt-2 text-sm text-muted">
        {tonightTitle ? "Cooking today" : picked ? `${picked} ${picked === 1 ? "meal" : "meals"} planned` : "Plan meals"}
      </p>
    </Link>
  );
}

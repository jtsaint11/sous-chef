"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CalendarIcon, GroceryIcon } from "@/components/icons";
import { CookbookSwitch } from "@/components/cookbook";
import { CookingTonightCard } from "@/components/cooking-tonight";
import { CookedItPrompt } from "@/components/cooked-it-prompt";
import { Photo } from "@/components/ui";
import { tap } from "@/lib/haptics";
import { localTimezone, shortWeekday, weekdayLabel } from "@/lib/timezone";
import type { PlanCandidate, PlannedDinner, Weekday, WeeklyPlan } from "@/lib/weekly-plan-types";

const DAY_OPTIONS: { id: Weekday | "week"; label: string }[] = [
  { id: "week", label: "This week" },
  { id: "sun", label: "Sun" },
  { id: "mon", label: "Mon" },
  { id: "tue", label: "Tue" },
  { id: "wed", label: "Wed" },
  { id: "thu", label: "Thu" },
  { id: "fri", label: "Fri" },
  { id: "sat", label: "Sat" },
];

async function send(url: string, init: RequestInit) {
  const res = await fetch(url, init);
  const data = (await res.json().catch(() => ({}))) as WeeklyPlan & { error?: string; grocery?: { message?: string } };
  if (!res.ok) throw new Error(data.error || "Could not update this week's plan.");
  return data;
}

export function WeekPlanner({ initial }: { initial: WeeklyPlan }) {
  const [plan, setPlan] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [picking, setPicking] = useState(false);
  const [swapId, setSwapId] = useState<string | null>(null);
  const [promptId, setPromptId] = useState<string | null>(null);
  const tz = localTimezone();

  const takenDays = useMemo(() => new Set(plan.dinners.map((dinner) => dinner.weekday).filter(Boolean)), [plan.dinners]);
  const pickedIds = useMemo(() => new Set(plan.dinners.map((dinner) => dinner.recipe.id)), [plan.dinners]);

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

  async function addRecipe(candidate: PlanCandidate) {
    const next = await run(() =>
      send(`/api/weekly-plan/dinners?tz=${encodeURIComponent(tz)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ recipeId: candidate.id, timezone: tz }),
      }),
    );
    if (next) {
      setPicking(false);
      setSwapId(null);
    }
  }

  async function swapRecipe(candidate: PlanCandidate) {
    if (!swapId) return addRecipe(candidate);
    const next = await run(() =>
      send(`/api/weekly-plan/dinners/${swapId}?tz=${encodeURIComponent(tz)}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ recipeId: candidate.id, timezone: tz }),
      }),
    );
    if (next) {
      setPicking(false);
      setSwapId(null);
    }
  }

  return (
    <div className="mx-auto max-w-[720px] pb-4">
      <div>
        <h1 className="font-display text-4xl tracking-[-0.03em]">Cookbook</h1>
        <p className="mt-1 font-display text-lg italic text-muted">A quiet plan for the week. Three plates, no more.</p>
        <div className="mt-4">
          <CookbookSwitch current="week" />
        </div>
        <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">Sunday ritual</p>
        <h2 className="mt-1 font-display text-3xl tracking-[-0.03em]">Pick three dinners</h2>
      </div>

      {plan.tonight ? (
        <div className="mt-6">
          <CookingTonightCard
            dinner={plan.tonight}
            onPrivate={() =>
              void run(() => send(`/api/weekly-plan?tz=${encodeURIComponent(tz)}`, { method: "GET" }))
            }
          />
        </div>
      ) : plan.dinners.some((dinner) => dinner.cooked && dinner.weekday === plan.todayWeekday) ? (
        <section className="mt-6 rounded-[22px] border border-line bg-paper px-5 py-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-terra">Cooking tonight</p>
          <h2 className="mt-2 font-display text-3xl tracking-[-0.03em]">
            {plan.dinners.find((dinner) => dinner.cooked && dinner.weekday === plan.todayWeekday)?.recipe.title}
          </h2>
          <p className="mt-2 text-sm text-muted">Logged privately. The rest of the week can wait.</p>
        </section>
      ) : null}

      <section className="mt-6 min-w-0 overflow-hidden rounded-[22px] border border-line bg-paper p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">This week</p>
            <h2 className="mt-1 font-display text-3xl">The three</h2>
          </div>
          <p className="nums text-sm text-muted">{plan.dinners.length} / 3</p>
        </div>

        <ul className="mt-4 grid gap-3">
          {[1, 2, 3].map((slot) => {
            const dinner = plan.dinners.find((item) => item.slot === slot);
            return (
              <li key={slot} className="min-w-0 overflow-hidden rounded-[18px] border border-line bg-bg p-3">
                {dinner ? (
                  <DinnerRow
                    dinner={dinner}
                    busy={busy}
                    takenDays={takenDays}
                    promptOpen={promptId === dinner.id}
                    onPrompt={() => setPromptId(dinner.id)}
                    onChangeDay={(weekday) =>
                      void run(() =>
                        send(`/api/weekly-plan/dinners/${dinner.id}?tz=${encodeURIComponent(tz)}`, {
                          method: "PATCH",
                          headers: { "content-type": "application/json" },
                          body: JSON.stringify({ weekday: weekday === "week" ? null : weekday, timezone: tz }),
                        }),
                      )
                    }
                    onServings={(servings) =>
                      void run(() =>
                        send(`/api/weekly-plan/dinners/${dinner.id}?tz=${encodeURIComponent(tz)}`, {
                          method: "PATCH",
                          headers: { "content-type": "application/json" },
                          body: JSON.stringify({ servings, timezone: tz }),
                        }),
                      )
                    }
                    onSwap={() => {
                      setSwapId(dinner.id);
                      setPicking(true);
                    }}
                    onRemove={() =>
                      void run(() => send(`/api/weekly-plan/dinners/${dinner.id}?tz=${encodeURIComponent(tz)}`, { method: "DELETE" }))
                    }
                    onCooked={() =>
                      void run(() => send(`/api/weekly-plan?tz=${encodeURIComponent(tz)}`, { method: "GET" }))
                    }
                  />
                ) : (
                  <button
                    type="button"
                    className="flex min-h-20 w-full items-center justify-between gap-3 px-1 text-left"
                    onClick={() => {
                      setSwapId(null);
                      setPicking(true);
                    }}
                  >
                    <span>
                      <span className="block font-display text-2xl">Dinner {slot}</span>
                      <span className="text-sm text-muted">Choose from your cookbook</span>
                    </span>
                    <CalendarIcon size={20} className="text-terra" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>

        {error ? <p className="mt-3 text-sm text-terra">{error}</p> : null}
        {note ? <p className="mt-3 text-sm text-muted">{note}</p> : null}

        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy || plan.dinners.length === 0}
            onClick={() =>
              void run(async () => {
                const next = await send(`/api/weekly-plan/grocery?tz=${encodeURIComponent(tz)}`, { method: "POST" });
                setNote(next.grocery?.message || "Added this week's dinners to the grocery list.");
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
      </section>

      {picking ? (
        <section className="mt-6 rounded-[22px] border border-line bg-paper p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-3xl">{swapId ? "Swap this dinner" : "From your cookbook"}</h2>
            <button type="button" className="text-sm font-semibold text-muted" onClick={() => { setPicking(false); setSwapId(null); }}>
              Close
            </button>
          </div>
          {plan.candidates.length === 0 ? (
            <div className="mt-4 text-sm text-muted">
              Save a recipe, or write one of your own, and it will be ready to pick.
              <div className="mt-3">
                <Link href="/explore" className="btn btn-primary">Explore Discovery</Link>
              </div>
            </div>
          ) : (
            <ul className="mt-4 grid gap-2">
              {plan.candidates.map((candidate) => {
                const taken = pickedIds.has(candidate.id) && plan.dinners.find((dinner) => dinner.id === swapId)?.recipe.id !== candidate.id;
                return (
                  <li key={candidate.id}>
                    <button
                      type="button"
                      disabled={busy || taken}
                      onClick={() => void (swapId ? swapRecipe(candidate) : addRecipe(candidate))}
                      className="press flex w-full items-center gap-3 rounded-[16px] border border-line bg-bg p-2 text-left disabled:opacity-50"
                    >
                      {candidate.image ? <Photo src={candidate.image} alt="" className="h-14 w-14 rounded-[12px]" /> : <span className="h-14 w-14 rounded-[12px] bg-chip" />}
                      <span className="min-w-0">
                        <span className="block truncate font-display text-xl leading-tight">{candidate.title}</span>
                        <span className="text-xs text-muted">
                          @{candidate.username}
                          {candidate.own ? " · yours" : ""}
                          {taken ? " · already picked" : ""}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ) : null}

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

function DinnerRow({
  dinner,
  busy,
  takenDays,
  promptOpen,
  onPrompt,
  onChangeDay,
  onServings,
  onSwap,
  onRemove,
  onCooked,
}: {
  dinner: PlannedDinner;
  busy: boolean;
  takenDays: Set<Weekday | null>;
  promptOpen: boolean;
  onPrompt: () => void;
  onChangeDay: (weekday: Weekday | "week") => void;
  onServings: (servings: number) => void;
  onSwap: () => void;
  onRemove: () => void;
  onCooked: () => void;
}) {
  return (
    <div>
      <div className="flex gap-3">
        {dinner.recipe.image ? <Photo src={dinner.recipe.image} alt="" className="h-16 w-16 rounded-[12px]" /> : <span className="h-16 w-16 rounded-[12px] bg-chip" />}
        <div className="min-w-0 flex-1">
          <Link href={`/recipes/${dinner.recipe.slug}`} className="block font-display text-2xl leading-tight">
            {dinner.recipe.title}
          </Link>
          <p className="mt-1 text-xs text-muted">
            {weekdayLabel(dinner.weekday)}
            {dinner.cooked ? " · Cooked privately" : ""}
          </p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <select
          className="field w-full max-w-full py-1.5 text-sm sm:w-auto"
          value={dinner.weekday ?? "week"}
          disabled={busy}
          onChange={(event) => onChangeDay(event.target.value as Weekday | "week")}
          aria-label={`Day for ${dinner.recipe.title}`}
        >
          {DAY_OPTIONS.map((day) => (
            <option key={day.id} value={day.id} disabled={day.id !== "week" && day.id !== dinner.weekday && takenDays.has(day.id)}>
              {day.label}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-2 text-sm text-muted">
          Servings
          <input
            className="field w-16 py-1.5 text-sm"
            type="number"
            min={1}
            max={50}
            defaultValue={dinner.servings}
            disabled={busy}
            onBlur={(event) => {
              const next = Number(event.target.value);
              if (next && next !== dinner.servings) onServings(next);
            }}
          />
        </label>
        <Link href={`/recipes/${dinner.recipe.slug}/cook`} className="text-sm font-semibold text-terra">
          Cook Mode
        </Link>
        <button type="button" className="text-sm font-semibold" disabled={busy} onClick={onSwap}>
          Swap
        </button>
        {!dinner.cooked ? (
          <button type="button" className="text-sm font-semibold" onClick={onPrompt}>
            Mark cooked
          </button>
        ) : null}
        <button type="button" className="ml-auto text-sm font-semibold text-muted" disabled={busy} onClick={onRemove}>
          Remove
        </button>
      </div>
      {promptOpen ? (
        <div className="mt-3">
          <CookedItPrompt
            recipeId={dinner.recipe.id}
            slug={dinner.recipe.slug}
            title={dinner.recipe.title}
            dinnerId={dinner.id}
            onPrivate={onCooked}
          />
        </div>
      ) : null}
    </div>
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
  const nights = plan.dinners.filter((dinner) => dinner.weekday && !dinner.cooked);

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
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">Optional</p>
      <h2 className="mt-1 font-display text-3xl">Cook-tonight reminders</h2>
      <p className="mt-2 text-sm text-muted">
        Off unless you ask. A reminder only fires on nights you assigned a dinner.
      </p>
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
      <p className="mt-3 text-sm text-muted">
        {enabled
          ? nights.length
            ? `Watching ${nights.map((dinner) => shortWeekday(dinner.weekday)).join(", ")} at ${time}.`
            : "No remaining nights with an uncooked dinner. Assign another night if you want a reminder."
          : "No reminders will be sent."}
      </p>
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
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-terra">Sunday ritual</p>
      <h2 className="mt-2 font-display text-3xl tracking-[-0.03em]">Pick three dinners</h2>
      <p className="mt-2 text-sm text-muted">
        {tonightTitle
          ? `Cooking tonight: ${tonightTitle}.`
          : picked
            ? `${picked} ${picked === 1 ? "dinner" : "dinners"} on this week's plan.`
            : "Choose three plates from your cookbook and shop once."}
      </p>
    </Link>
  );
}

"use client";

import { useState } from "react";
import { organizeNotes } from "@/lib/recipe-parse";
import type { OrganizedRecipe } from "@/lib/dictate";

export function NotesPanel({
  onOrganize,
  open: openProp,
  onOpenChange,
  hideTrigger = false,
}: {
  onOrganize: (recipe: OrganizedRecipe & { difficulty?: "easy" | "medium" | "chef" }, source: "ai" | "local") => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
}) {
  const [innerOpen, setInnerOpen] = useState(false);
  const open = openProp ?? innerOpen;
  function setOpen(next: boolean | ((value: boolean) => boolean)) {
    const value = typeof next === "function" ? next(open) : next;
    setInnerOpen(value);
    onOpenChange?.(value);
  }
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function paste() {
    try {
      const text = await navigator.clipboard.readText();
      if (text.trim()) setNotes(text);
    } catch {
      setError("Clipboard access is blocked. Paste into the box instead.");
    }
  }

  async function organize() {
    const text = notes.trim();
    if (text.length < 8) {
      setError("Paste a recipe or a few kitchen notes first.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/recipes/parse-voice", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ notes: text }),
      });
      const data = (await res.json()) as { recipe?: OrganizedRecipe & { difficulty?: "easy" | "medium" | "chef" }; source?: "ai" | "local"; error?: string };
      const recipe = res.ok && data.recipe?.ingredients?.length ? data.recipe : organizeNotes(text);
      if (!recipe.ingredients.length && !recipe.steps.length) throw new Error(data.error || "Could not find ingredients or steps.");
      onOrganize(recipe, res.ok && data.source === "ai" ? "ai" : "local");
    } catch (err) {
      const recipe = organizeNotes(text);
      if (recipe.ingredients.length || recipe.steps.length) onOrganize(recipe, "local");
      else setError(err instanceof Error ? err.message : "Could not organize those notes.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="overflow-hidden rounded-[20px] bg-paper">
      {hideTrigger ? null : (
      <button type="button" className="flex w-full items-center gap-3 px-4 py-3 text-left" onClick={() => setOpen((value) => !value)}>
        <span className="grid h-11 w-11 place-items-center rounded-full bg-chip text-ink">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
            <rect x="7" y="4" width="12" height="16" rx="2" />
            <path d="M9 4.5h6v2H9z" />
            <path d="M10 11h6M10 14h4" />
          </svg>
        </span>
        <span>
          <span className="block font-display text-xl leading-none">Paste Notes or a Recipe</span>
          <span className="mt-1 block text-sm text-muted">Paste raw kitchen notes or a full recipe from anywhere — we&apos;ll sort the ingredients, steps, and details.</span>
        </span>
      </button>
      )}
      {open ? (
        <div className="space-y-3 border-t border-line px-4 py-4">
          <textarea
            className="field min-h-36 font-normal"
            placeholder={"Lemon butter pasta\nPrep: 10 min\nServes 2\n\nIngredients\n½ lb pasta\n2 tbsp butter\n\nInstructions\nBoil the pasta. Toss with butter and lemon."}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => void paste()}>Paste</button>
            <button type="button" className="btn btn-ghost" onClick={() => { setNotes(""); setError(""); }}>Clear</button>
            <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void organize()}>
              {busy ? "Organizing..." : "Organize into Recipe"}
            </button>
          </div>
          {error ? <p className="text-sm text-terra">{error}</p> : null}
        </div>
      ) : null}
    </section>
  );
}

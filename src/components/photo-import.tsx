"use client";

import { useState } from "react";
import type { OrganizedRecipe } from "@/lib/dictate";

export function PhotoImportPanel({
  onOrganize,
}: {
  onOrganize: (recipe: OrganizedRecipe & { difficulty?: "easy" | "medium" | "chef" }, source: "ai" | "local") => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function importPhoto(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const body = new FormData();
      body.set("file", file);
      const res = await fetch("/api/recipes/import-photo", { method: "POST", body });
      const data = (await res.json()) as {
        recipe?: OrganizedRecipe & { difficulty?: "easy" | "medium" | "chef" };
        source?: "ai" | "local";
        error?: string;
      };
      if (!res.ok || !data.recipe) throw new Error(data.error || "Could not read that recipe photo.");
      onOrganize(data.recipe, data.source === "ai" ? "ai" : "local");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read that recipe photo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <label className="btn btn-primary inline-flex cursor-pointer">
        {busy ? "Reading photo" : "Choose a recipe photo"}
        <input className="sr-only" type="file" accept="image/*" capture="environment" disabled={busy} onChange={(event) => void importPhoto(event.target.files?.[0])} />
      </label>
      {error ? <p className="mt-2 text-sm text-terra">{error}</p> : null}
    </div>
  );
}

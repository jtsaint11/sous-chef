"use client";

import { useState } from "react";
import type { OrganizedRecipe } from "@/lib/dictate";

export function SocialImportPanel({
  onOrganize,
  onUseNotes,
}: {
  onOrganize: (
    recipe: OrganizedRecipe & { difficulty?: "easy" | "medium" | "chef" },
    source: "ai" | "local",
    meta?: { sourceUrl?: string; sourceCreatorName?: string; sourcePlatform?: string },
  ) => void;
  onUseNotes: () => void;
}) {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function paste() {
    try {
      const text = await navigator.clipboard.readText();
      if (text.trim()) setUrl(text.trim());
    } catch {
      setError("Clipboard access is blocked. Paste the link into the box instead.");
    }
  }

  async function importLink() {
    const text = url.trim();
    if (!text) {
      setError("Paste a recipe link.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/recipes/import-link", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url: text }),
      });
      const data = (await res.json()) as {
        recipe?: OrganizedRecipe & { difficulty?: "easy" | "medium" | "chef" };
        source?: "ai" | "local";
        error?: string;
        sourceUrl?: string;
        sourceCreatorName?: string;
        sourcePlatform?: string;
      };
      if (!res.ok || !data.recipe) throw new Error(data.error || "Could not import that recipe.");
      onOrganize(data.recipe, data.source === "ai" ? "ai" : "local", {
        sourceUrl: data.sourceUrl,
        sourceCreatorName: data.sourceCreatorName,
        sourcePlatform: data.sourcePlatform,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not import that recipe.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <input
        className="field font-normal"
        placeholder="Paste a recipe link"
        value={url}
        onChange={(event) => setUrl(event.target.value)}
        inputMode="url"
        autoCapitalize="none"
        autoCorrect="off"
      />
      <p className="text-sm text-muted">Imports the recipe text only. Imports stay private in your Cookbook until you choose to share them.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-ghost" onClick={() => void paste()}>Paste</button>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void importLink()}>
          {busy ? "Importing..." : "Import recipe"}
        </button>
      </div>
      {error ? (
        <div className="rounded-2xl bg-chip px-4 py-3 text-sm text-ink">
          <p>{error}</p>
          <button type="button" className="mt-2 font-semibold text-terra" onClick={onUseNotes}>
            Use Notes to Recipe
          </button>
        </div>
      ) : null}
    </div>
  );
}

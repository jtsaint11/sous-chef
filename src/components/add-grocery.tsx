"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { GroceryIcon } from "@/components/icons";
import { tap } from "@/lib/haptics";

export function AddGroceryButton({
  slug,
  recipeId,
  scale = 1,
  signedIn,
  compact = false,
}: {
  slug?: string;
  recipeId?: string;
  scale?: number;
  signedIn: boolean;
  compact?: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  async function add() {
    if (!signedIn) {
      router.push(`/sign-in?next=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    setBusy(true);
    setNote("");
    try {
      const res = await fetch("/api/grocery-list/add-recipe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slug, recipeId, scale }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
      if (!res.ok) throw new Error(data.error || "Could not add that recipe.");
      tap(10);
      setNote(data.message || "Added to grocery list");
    } catch (error) {
      setNote(error instanceof Error ? error.message : "Could not add that recipe.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        className={
          compact
            ? "inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-chip px-2.5 text-[12.5px] font-semibold text-ink"
            : "btn btn-ghost"
        }
        disabled={busy}
        onClick={() => void add()}
      >
        <GroceryIcon size={compact ? 15 : 16} />
        {busy ? "Adding…" : compact ? "Grocery" : "Add to Grocery List"}
      </button>
      {note ? <span className="text-xs text-muted">{note}</span> : null}
    </span>
  );
}

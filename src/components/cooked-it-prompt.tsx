"use client";

import Link from "next/link";
import { useState } from "react";
import { ImageIcon } from "@/components/icons";
import { act } from "@/lib/client";
import { tap } from "@/lib/haptics";

export function CookedItPrompt({
  recipeId,
  slug,
  title,
  dinnerId,
  onPrivate,
  tone = "page",
}: {
  recipeId: string;
  slug: string;
  title: string;
  dinnerId?: string;
  onPrivate?: () => void;
  tone?: "page" | "cook";
}) {
  const cook = tone === "cook";
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  async function markPrivate() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/weekly-plan/cooked", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ recipeId, dinnerId, mealId: dinnerId, source: "private" }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
      if (!res.ok) {
        await act({ type: "markCooked", recipeId, source: "private" });
      } else if (data.message && typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("chef-reward", { detail: { message: data.message, celebrate: false } }));
      }
      tap(10);
      setDone(true);
      onPrivate?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save that cook.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className={`rounded-[22px] border px-5 py-6 ${cook ? "border-white/15 bg-white/[0.04] text-[#f6efe6]" : "border-line bg-paper"}`}>
        <p className={`text-[11px] font-semibold uppercase tracking-[0.16em] ${cook ? "text-[#E65F29]" : "text-terra"}`}>Logged privately</p>
        <h2 className="mt-2 font-display text-3xl tracking-[-0.03em]">{title}</h2>
        <p className={`mt-2 text-sm ${cook ? "text-[#cbbbaa]" : "text-muted"}`}>This cook stays in your kitchen. No plate was posted.</p>
      </div>
    );
  }

  return (
    <div className={`rounded-[22px] border px-5 py-6 ${cook ? "border-white/15 bg-[#1c1917] text-[#f6efe6]" : "border-line bg-paper"}`}>
      <p className={`text-[11px] font-semibold uppercase tracking-[0.16em] ${cook ? "text-[#E65F29]" : "text-terra"}`}>You cooked it</p>
      <h2 className="mt-2 font-display text-3xl tracking-[-0.03em] sm:text-4xl">Keep this one quiet, or share the plate.</h2>
      <p className={`mt-2 text-sm ${cook ? "text-[#cbbbaa]" : "text-muted"}`}>
        Marking it cooked is private by default. A photo is optional.
      </p>
      {error ? <p className="mt-3 text-sm text-terra">{error}</p> : null}
      <div className="mt-5 grid gap-2">
        <button type="button" className="btn btn-primary min-h-12" disabled={busy} onClick={() => void markPrivate()}>
          {busy ? "Saving…" : "Mark cooked privately"}
        </button>
        <Link
          href={`/cook/new?recipe=${encodeURIComponent(slug)}`}
          className={`btn min-h-12 ${cook ? "bg-white/10 text-[#f6efe6]" : "btn-ghost"}`}
        >
          <ImageIcon size={16} />
          Share a photo plate
        </Link>
      </div>
    </div>
  );
}

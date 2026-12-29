"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Row = Record<string, unknown>;

export function ModerationDesk({ reports, claims, queue }: { reports: Row[]; claims: Row[]; queue: Row[] }) {
  return (
    <div className="mt-8 space-y-10">
      <Section title="Reports" empty="No pending reports." rows={reports} kind="report" />
      <Section title="Creator requests" empty="No pending claims." rows={claims} kind="claim" />
      <Section title="Automated flags" empty="The queue is clear." rows={queue} kind="queue" />
    </div>
  );
}

function Section({ title, empty, rows, kind }: { title: string; empty: string; rows: Row[]; kind: "report" | "claim" | "queue" }) {
  return (
    <section>
      <h2 className="font-display text-3xl">{title}</h2>
      {rows.length === 0 ? <p className="mt-3 text-sm text-muted">{empty}</p> : null}
      <ul className="mt-4 space-y-3">
        {rows.map((row) => (
          <li key={String(row.id)} className="rounded-[18px] border border-line bg-paper p-4">
            <p className="text-sm font-semibold">{labelFor(kind, row)}</p>
            <p className="mt-1 text-sm text-muted">{detailFor(kind, row)}</p>
            <ReviewButtons kind={kind} id={String(row.id)} recipe={kind !== "claim" && row.target_type === "recipe"} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function labelFor(kind: "report" | "claim" | "queue", row: Row) {
  if (kind === "claim") return `${String(row.kind)} · ${String(row.claimant_name)}`;
  return `${String(row.target_type)} · ${String(row.reason)}`;
}

function detailFor(kind: "report" | "claim" | "queue", row: Row) {
  if (kind === "claim") return `${String(row.claimant_email)} · ${String(row.recipe_slug || row.source_url || "No recipe")} · ${String(row.details || "")}`;
  if (kind === "queue") return `${String(row.target_id)} · ${String(row.flags || "")}`;
  return `${String(row.reporter)} · ${String(row.target_id)} · ${String(row.details || "")}`;
}

function ReviewButtons({ kind, id, recipe }: { kind: "report" | "claim" | "queue"; id: string; recipe: boolean }) {
  const router = useRouter();
  const [error, setError] = useState("");
  async function resolve(status: string, hideRecipe = false) {
    setError("");
    const res = await fetch("/api/moderation", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ kind, id, status, hideRecipe }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(data.error || "Could not update that item.");
      return;
    }
    router.refresh();
  }
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      <button type="button" className="btn btn-ghost" onClick={() => void resolve("dismissed")}>Dismiss</button>
      <button type="button" className="btn btn-ghost" onClick={() => void resolve("reviewed")}>Reviewed</button>
      <button type="button" className="btn btn-primary" onClick={() => void resolve("actioned", recipe)}>
        {recipe ? "Hide recipe" : "Actioned"}
      </button>
      {error ? <p className="w-full text-sm text-terra">{error}</p> : null}
    </div>
  );
}

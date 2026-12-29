"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Avatar } from "@/components/ui";
import { postJson } from "@/lib/client";
import type { DemoCook } from "@/lib/types";

export function AuthDemos({ demos }: { demos: DemoCook[] }) {
  return (
    <ul className="grid gap-2">
      {demos.map((demo) => (
        <li key={demo.username}>
          <AuthDemoRow demo={demo} />
        </li>
      ))}
    </ul>
  );
}

function AuthDemoRow({ demo }: { demo: DemoCook }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <button
      type="button"
      disabled={busy}
      className="flex w-full items-center gap-3 rounded-2xl border border-line bg-chip px-3 py-2.5 text-left disabled:opacity-70"
      onClick={async () => {
        setBusy(true);
        setError("");
        try {
          await postJson("/api/auth/switch", { username: demo.username });
          router.refresh();
          window.location.reload();
        } catch (err) {
          setError(err instanceof Error ? err.message : "Couldn't switch.");
          setBusy(false);
        }
      }}
    >
      <Avatar name={demo.displayName} hue={demo.hue} size={36} src={demo.avatarUrl} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[0.9375rem] font-semibold leading-tight">{demo.displayName}</span>
        <span className="mt-0.5 block truncate text-xs text-muted">@{demo.username}</span>
        {error ? <span className="mt-0.5 block text-xs text-terra">{error}</span> : null}
      </span>
      <span className="shrink-0 text-sm font-semibold text-terra">{busy ? "…" : "Enter"}</span>
    </button>
  );
}

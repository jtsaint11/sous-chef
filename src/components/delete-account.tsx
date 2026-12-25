"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function DeleteAccount() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function remove() {
    setPending(true);
    setError("");
    try {
      const res = await fetch("/api/mobile/account", { method: "DELETE" });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Could not delete that account.");
      await fetch("/api/auth/sign-out", { method: "POST" });
      router.push("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete that account.");
      setPending(false);
    }
  }

  return (
    <section className="mt-8 rounded-[20px] bg-paper p-4">
      <h2 className="font-display text-2xl">Delete account</h2>
      <p className="mt-2 text-sm text-muted">This removes your profile, recipes, plates, messages, and saved cookbook. It cannot be undone.</p>
      {open ? (
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className="btn btn-primary" disabled={pending} onClick={() => void remove()}>
            {pending ? "Deleting…" : "Delete my account"}
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>Keep account</button>
        </div>
      ) : (
        <button type="button" className="mt-4 text-sm font-semibold text-terra" onClick={() => setOpen(true)}>
          Delete account
        </button>
      )}
      {error ? <p className="mt-2 text-sm text-terra" role="alert">{error}</p> : null}
    </section>
  );
}

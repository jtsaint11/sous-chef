"use client";

import { useState, type FormEvent } from "react";

export function ClaimForm({ recipeSlug = "", sourceUrl = "" }: { recipeSlug?: string; sourceUrl?: string }) {
  const [kind, setKind] = useState<"claim" | "correct" | "remove">("claim");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [slug, setSlug] = useState(recipeSlug);
  const [url, setUrl] = useState(sourceUrl);
  const [details, setDetails] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      const res = await fetch("/api/claim", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind, claimantName: name, claimantEmail: email, recipeSlug: slug, sourceUrl: url, details }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Could not send that request.");
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send that request.");
    } finally {
      setPending(false);
    }
  }

  if (done) {
    return <p className="rounded-2xl bg-chip px-4 py-3 text-sm">Request received. We will review the attribution and follow up by email.</p>;
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <label className="block text-sm font-semibold">
        Request
        <select className="field mt-1" value={kind} onChange={(event) => setKind(event.target.value as typeof kind)}>
          <option value="claim">Claim this recipe</option>
          <option value="correct">Correct the attribution</option>
          <option value="remove">Ask for removal</option>
        </select>
      </label>
      <label className="block text-sm font-semibold">
        Your name
        <input className="field mt-1" value={name} onChange={(event) => setName(event.target.value)} required maxLength={80} />
      </label>
      <label className="block text-sm font-semibold">
        Email
        <input className="field mt-1" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required maxLength={120} />
      </label>
      <label className="block text-sm font-semibold">
        Recipe link or slug
        <input className="field mt-1" value={slug} onChange={(event) => setSlug(event.target.value)} maxLength={180} placeholder="lemon-gulf-shrimp" />
      </label>
      <label className="block text-sm font-semibold">
        Original post URL
        <input className="field mt-1" value={url} onChange={(event) => setUrl(event.target.value)} maxLength={400} placeholder="https://" />
      </label>
      <label className="block text-sm font-semibold">
        Details
        <textarea className="field mt-1 min-h-24" value={details} onChange={(event) => setDetails(event.target.value)} maxLength={1000} />
      </label>
      {error ? <p className="text-sm text-terra">{error}</p> : null}
      <button className="btn btn-primary" type="submit" disabled={pending}>
        {pending ? "Sending…" : "Send request"}
      </button>
    </form>
  );
}

"use client";

import { useState } from "react";
import { ShareIcon } from "@/components/icons";

export function ShareProfile({ username, compact = false }: { username: string; compact?: boolean }) {
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = `${window.location.origin}/u/${username}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: `@${username} on Sous Chef`, url });
        return;
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt("Copy this profile link", url);
    }
  }

  if (compact) {
    return (
      <button
        type="button"
        className="grid h-11 w-11 place-items-center rounded-full bg-chip text-ink"
        aria-label={copied ? "Profile link copied" : "Share profile"}
        onClick={() => void share()}
      >
        <ShareIcon size={18} />
      </button>
    );
  }

  return (
    <button type="button" className="btn btn-ghost" onClick={() => void share()}>
      <ShareIcon size={16} />
      {copied ? "Copied" : "Share Profile"}
    </button>
  );
}

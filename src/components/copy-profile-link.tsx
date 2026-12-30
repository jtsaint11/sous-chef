"use client";

import { useState } from "react";
import { CopyIcon } from "@/components/icons";

export function CopyProfileLink({ username }: { username: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    const url = `${window.location.origin}/u/${username}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt("Copy this profile link", url);
    }
  }

  return (
    <button type="button" className="btn btn-primary" onClick={() => void copy()}>
      <CopyIcon size={16} />
      {copied ? "Link copied" : "Copy link"}
    </button>
  );
}

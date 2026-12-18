"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { act } from "@/lib/client";
import type { ChallengeEntry } from "@/lib/types";

export function Showdown({ entries, signedIn }: { entries: ChallengeEntry[]; signedIn: boolean }) {
  const pool = entries.filter((entry) => !entry.mine);
  const [cursor, setCursor] = useState(0);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  if (pool.length < 2) return null;
  const left = pool[cursor % pool.length];
  const right = pool[(cursor + 1) % pool.length];
  if (!left || !right || left.id === right.id) return null;

  async function pick(entry: ChallengeEntry) {
    if (!signedIn) {
      router.push("/sign-in?next=/challenge");
      return;
    }
    if (busy) return;
    setBusy(true);
    try {
      if (!entry.voted) await act({ type: "vote", entryId: entry.id, on: true });
      setCursor((value) => value + 2);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-6 border-b border-line pb-6">
      <div className="pb-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">Quick vote</p>
        <h2 className="font-display text-3xl">Head to head</h2>
      </div>
      <div className="grid grid-cols-2 gap-px bg-line">
        {[left, right].map((entry) => (
          <button key={entry.id} type="button" disabled={busy} className="tap relative overflow-hidden bg-white text-left" onClick={() => pick(entry)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={entry.image} alt={entry.imageAlt} className="aspect-[4/5] w-full object-cover" />
            <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-3 pb-3 pt-12">
              <span className="block font-display text-xl leading-tight">{entry.title}</span>
              <span className="text-xs text-white/75">@{entry.username}</span>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

export function Podium({ entries }: { entries: ChallengeEntry[] }) {
  const ranked = [...entries].sort((a, b) => b.votes - a.votes).slice(0, 3);
  return (
    <ol className="mt-4 grid gap-px bg-line sm:grid-cols-3">
      {ranked.map((entry, index) => (
        <li key={entry.id} className="overflow-hidden bg-white">
          <Link href={entry.href}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={entry.image} alt={entry.imageAlt} className="aspect-[4/3] w-full object-cover" />
          </Link>
          <div className="p-3">
            <p className="nums text-xs text-muted">{index + 1}</p>
            <p className="font-display text-xl leading-tight">{entry.title}</p>
            <p className="nums mt-1 text-xs text-muted">{entry.votes} votes</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function Countdown({ endsAt }: { endsAt: string }) {
  const [label, setLabel] = useState("");
  useEffect(() => {
    function tick() {
      const left = new Date(endsAt).getTime() - Date.now();
      if (left <= 0) {
        setLabel("Closed");
        return;
      }
      const days = Math.floor(left / 86_400_000);
      const hours = Math.floor((left % 86_400_000) / 3_600_000);
      const minutes = Math.floor((left % 3_600_000) / 60_000);
      setLabel(`${days}d ${hours}h ${minutes}m`);
    }
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [endsAt]);
  return <span className="rounded-full bg-[#FFF4DE] px-3 py-1 text-sm font-bold text-[#8A5A00]">{label || "Live"}</span>;
}

"use client";

import { useEffect, useState } from "react";

let muted = true;
const listeners = new Set<() => void>();

export function feedMuted() {
  return muted;
}

export function setFeedMuted(next: boolean) {
  muted = next;
  for (const listener of listeners) listener();
}

export function useFeedMuted() {
  const [value, setValue] = useState(true);
  useEffect(() => {
    const sync = () => setValue(muted);
    listeners.add(sync);
    sync();
    return () => {
      listeners.delete(sync);
    };
  }, []);
  return value;
}

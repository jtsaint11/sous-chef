"use client";

import { useEffect, useSyncExternalStore } from "react";
import { MonitorIcon, MoonIcon, SunIcon } from "@/components/icons";
import { applyAppearance, readAppearance, resolvedTheme, type Appearance } from "@/lib/appearance";

const OPTIONS: { id: Appearance; label: string; icon: typeof SunIcon }[] = [
  { id: "light", label: "Light", icon: SunIcon },
  { id: "dark", label: "Dark", icon: MoonIcon },
  { id: "system", label: "System", icon: MonitorIcon },
];

function subscribe(onStoreChange: () => void) {
  window.addEventListener("souschef-appearance", onStoreChange);
  window.addEventListener("storage", onStoreChange);
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", onStoreChange);
  return () => {
    window.removeEventListener("souschef-appearance", onStoreChange);
    window.removeEventListener("storage", onStoreChange);
    media.removeEventListener("change", onStoreChange);
  };
}

function useAppearance() {
  return useSyncExternalStore(subscribe, readAppearance, () => "light" as const);
}

export function AppearanceToggle({ compact = false }: { compact?: boolean }) {
  const mode = useAppearance();

  useEffect(() => {
    applyAppearance(readAppearance());
  }, [mode]);

  function choose(next: Appearance) {
    applyAppearance(next);
    window.dispatchEvent(new Event("souschef-appearance"));
  }

  if (compact) {
    const dark = resolvedTheme(mode) === "dark";
    return (
      <button type="button" className="grid h-10 w-10 place-items-center text-ink" aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} onClick={() => choose(dark ? "light" : "dark")}>
        {dark ? <SunIcon size={20} /> : <MoonIcon size={20} />}
      </button>
    );
  }

  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">Appearance</p>
      <div className="mt-2 grid grid-cols-3 gap-1 rounded-full border border-line bg-chip p-1">
        {OPTIONS.map((option) => {
          const Icon = option.icon;
          const on = mode === option.id;
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={on}
              className={`inline-flex items-center justify-center gap-1 rounded-full px-2 py-1.5 text-xs font-semibold ${on ? "bg-paper text-ink" : "text-muted"}`}
              onClick={() => choose(option.id)}
            >
              <Icon size={14} />
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

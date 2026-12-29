"use client";

import { MinusIcon, PlusIcon } from "@/components/icons";
import { tap } from "@/lib/haptics";

const PILLS = [0.5, 1, 2, 3] as const;

export function ServingsScale({
  servings,
  scale,
  onChange,
  tone = "page",
}: {
  servings: number;
  scale: number;
  onChange: (scale: number) => void;
  tone?: "page" | "cook";
}) {
  const base = servings > 0 ? servings : 0;
  const currentServings = base ? Math.max(1, Math.round(base * scale)) : 0;
  const cook = tone === "cook";

  function setScale(next: number) {
    tap(6);
    onChange(next);
  }

  return (
    <div className={`rounded-[18px] border px-3 py-3 ${cook ? "border-white/15 bg-white/[0.04]" : "border-line bg-paper"}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className={`text-[11px] font-semibold uppercase tracking-[0.16em] ${cook ? "text-[#E65F29]" : "text-muted"}`}>Servings</p>
          <p className={`nums mt-1 font-display text-2xl ${cook ? "text-[#f6efe6]" : ""}`}>
            {base ? `${currentServings} ${currentServings === 1 ? "serving" : "servings"}` : `${scale}x`}
          </p>
        </div>
        {base ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              className={`grid h-10 w-10 place-items-center rounded-full ${cook ? "border border-white/20 text-[#f6efe6]" : "bg-chip text-ink"}`}
              aria-label="Fewer servings"
              onClick={() => setScale(Math.max(0.25, (currentServings - 1) / base))}
            >
              <MinusIcon size={16} />
            </button>
            <span className={`nums min-w-8 text-center text-lg font-semibold ${cook ? "text-[#f6efe6]" : ""}`}>{currentServings}</span>
            <button
              type="button"
              className={`grid h-10 w-10 place-items-center rounded-full ${cook ? "border border-white/20 text-[#f6efe6]" : "bg-chip text-ink"}`}
              aria-label="More servings"
              onClick={() => setScale(Math.min(12, (currentServings + 1) / base))}
            >
              <PlusIcon size={16} />
            </button>
          </div>
        ) : null}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {PILLS.map((pill) => {
          const active = Math.abs(scale - pill) < 0.02;
          return (
            <button
              key={pill}
              type="button"
              onClick={() => setScale(pill)}
              className={`press rounded-full px-3 py-1.5 text-sm font-semibold ${
                active
                  ? cook
                    ? "bg-[#E65F29] text-white"
                    : "bg-ink text-white"
                  : cook
                    ? "bg-white/10 text-[#f6efe6]"
                    : "bg-chip text-ink"
              }`}
            >
              {pill}x
            </button>
          );
        })}
      </div>
    </div>
  );
}

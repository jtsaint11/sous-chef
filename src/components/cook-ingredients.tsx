"use client";

import { useState } from "react";
import { CheckIcon } from "@/components/icons";
import { ingredientParts } from "@/lib/format";
import { tap } from "@/lib/haptics";
import { groupedIngredients } from "@/lib/quantity";
import type { Ingredient } from "@/lib/types";

export function CookIngredients({ items }: { items: Ingredient[] }) {
  const [checked, setChecked] = useState<boolean[]>(() => items.map(() => false));
  const groups = groupedIngredients(items);

  return (
    <div className="mt-8 grid gap-5">
      {groups.map((group, groupIndex) => {
        const offset = groups.slice(0, groupIndex).reduce((sum, entry) => sum + entry.items.length, 0);
        return (
          <section key={`${group.name}-${groupIndex}`} className="overflow-hidden rounded-[22px] border border-white/10 bg-white/[0.04]">
            {group.name ? (
              <p className="border-b border-white/10 px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#E65F29]">
                {group.name}
              </p>
            ) : null}
            <ul>
              {group.items.map((item, itemOffset) => {
                const itemIndex = offset + itemOffset;
                const on = checked[itemIndex] ?? false;
                const parts = ingredientParts(item);
                return (
                  <li key={`${item.name}-${itemIndex}`} className={itemOffset === 0 && !group.name ? "" : "border-t border-white/10"}>
                    <button
                      type="button"
                      className="press flex w-full items-start gap-3 px-4 py-3.5 text-left"
                      aria-pressed={on}
                      onClick={() => {
                        tap(8);
                        setChecked((rows) => rows.map((value, index) => (index === itemIndex ? !value : value)));
                      }}
                    >
                      <span
                        className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border ${
                          on ? "border-[#E65F29] bg-[#E65F29] text-white" : "border-white/30 text-transparent"
                        }`}
                      >
                        <CheckIcon size={13} />
                      </span>
                      <span className={`nums min-w-[4.75rem] shrink-0 pt-0.5 text-[15px] font-semibold tabular-nums ${on ? "text-[#cbbbaa] line-through" : "text-[#E65F29]"}`}>
                        {parts.qty || "—"}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={`block text-[17px] leading-snug ${on ? "text-[#cbbbaa] line-through" : "text-[#f6efe6]"}`}>{parts.name}</span>
                        {parts.note ? <span className={`mt-0.5 block text-sm leading-snug ${on ? "text-[#8d8176] line-through" : "text-[#cbbbaa]"}`}>{parts.note}</span> : null}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

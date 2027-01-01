"use client";

import { useState } from "react";
import { ingredientLine } from "@/lib/format";
import { groupedIngredients } from "@/lib/quantity";
import type { Ingredient } from "@/lib/types";

export function IngredientList({ items }: { items: Ingredient[] }) {
  const [checked, setChecked] = useState<boolean[]>(() => items.map(() => false));
  const groups = groupedIngredients(items);
  return (
    <div>
      {groups.map((group, groupIndex) => {
        const offset = groups.slice(0, groupIndex).reduce((sum, entry) => sum + entry.items.length, 0);
        return (
          <div key={`${group.name}-${groupIndex}`}>
            {group.name ? <p className="pt-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">{group.name}</p> : null}
            <ul>
              {group.items.map((item, itemOffset) => {
                const itemIndex = offset + itemOffset;
                return (
                  <li key={itemIndex} className="border-b border-line">
                    <label className="flex cursor-pointer items-start gap-3 py-3 text-[17px] leading-snug">
                      <input
                        type="checkbox"
                        className="mt-1 h-4 w-4 accent-[#E85D04]"
                        checked={checked[itemIndex] ?? false}
                        onChange={() => setChecked((rows) => rows.map((on, i) => (i === itemIndex ? !on : on)))}
                      />
                      <span className={checked[itemIndex] ? "text-muted line-through" : ""}>{ingredientLine(item)}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

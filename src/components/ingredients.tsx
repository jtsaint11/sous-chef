"use client";

import { useState } from "react";
import { ingredientLine } from "@/lib/format";
import type { Ingredient } from "@/lib/types";

export function IngredientList({ items }: { items: Ingredient[] }) {
  const [checked, setChecked] = useState<boolean[]>(() => items.map(() => false));
  return (
    <ul>
      {items.map((item, index) => (
        <li key={index} className="border-b border-line">
          <label className="flex cursor-pointer items-start gap-3 py-3 text-[17px] leading-snug">
            <input
              type="checkbox"
              className="mt-1 h-4 w-4 accent-[#E85D04]"
              checked={checked[index] ?? false}
              onChange={() => setChecked((rows) => rows.map((on, i) => (i === index ? !on : on)))}
            />
            <span className={checked[index] ? "text-muted line-through" : ""}>{ingredientLine(item)}</span>
          </label>
        </li>
      ))}
    </ul>
  );
}

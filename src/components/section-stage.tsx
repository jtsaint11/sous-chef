"use client";

import { usePathname } from "next/navigation";
import { useState, type CSSProperties, type ReactNode } from "react";
import { mainSection, prefersReducedMotion, sectionIndex, type MainSection } from "@/lib/sections";

export function SectionStage({ children, profilePath }: { children: ReactNode; profilePath: string | null }) {
  const path = usePathname();
  const section = mainSection(path, profilePath);
  const [prev, setPrev] = useState<MainSection | null>(section);
  const [motion, setMotion] = useState<{ dir: number; tick: number } | null>(null);

  if (section !== prev) {
    const from = prev;
    setPrev(section);
    if (from && section && from !== section && !prefersReducedMotion()) {
      const dir = Math.sign(sectionIndex(section) - sectionIndex(from)) || 1;
      setMotion((current) => ({ dir, tick: (current?.tick ?? 0) + 1 }));
    } else {
      setMotion(null);
    }
  }

  const entering = Boolean(motion);
  const phase = motion ? (motion.tick % 2 === 0 ? "is-entering-a" : "is-entering-b") : "";

  return (
    <div
      className={`section-stage${entering ? ` is-entering ${phase}` : ""}`}
      style={motion ? ({ "--section-dir": String(motion.dir) } as CSSProperties) : undefined}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) setMotion(null);
      }}
    >
      {children}
    </div>
  );
}

"use client";

import type { ReactNode } from "react";

export function SectionStage({ children, profilePath: _profilePath }: { children: ReactNode; profilePath: string | null }) {
  void _profilePath;
  return <div className="section-stage">{children}</div>;
}

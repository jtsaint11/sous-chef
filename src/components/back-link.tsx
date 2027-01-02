"use client";

import Link from "next/link";
import { ChevronIcon } from "@/components/icons";
import { tap } from "@/lib/haptics";

export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="press inline-flex min-h-[38px] items-center gap-1 rounded-full border border-line bg-white px-3.5 text-sm font-semibold text-ink"
      onClick={() => tap(8)}
    >
      <ChevronIcon dir="left" size={16} />
      {label}
    </Link>
  );
}

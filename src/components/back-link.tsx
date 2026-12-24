import Link from "next/link";
import { ChevronIcon } from "@/components/icons";

export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-line bg-white px-3.5 text-sm font-semibold text-ink"
    >
      <ChevronIcon dir="left" size={16} />
      {label}
    </Link>
  );
}

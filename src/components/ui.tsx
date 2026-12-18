import Link from "next/link";
import type { Role } from "@/lib/types";

export function Avatar({ name, hue, size = 40 }: { name: string; hue: number; size?: number }) {
  const letter = name.trim().charAt(0).toUpperCase() || "C";
  return (
    <span
      aria-hidden
      className="inline-grid shrink-0 place-items-center rounded-full font-display text-white shadow-sm"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.42,
        background: `linear-gradient(145deg, hsl(${hue} 52% 42%), hsl(${(hue + 24) % 360} 42% 26%))`,
      }}
    >
      {letter}
    </span>
  );
}

export function Photo({ src, alt, className = "" }: { src: string; alt: string; className?: string }) {
  return (
    <div className={`relative overflow-hidden bg-chip ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} className="absolute inset-0 h-full w-full object-cover" />
    </div>
  );
}

export function Badge({ role }: { role: Role }) {
  if (role !== "chef") return null;
  return <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-olive">Chef</span>;
}

export function AuthorLine({
  username,
  displayName,
  hue,
  role,
}: {
  username: string;
  displayName: string;
  hue: number;
  role: Role;
  neighborhood?: string;
}) {
  return (
    <Link href={`/u/${username}`} className="flex min-w-0 items-center gap-3">
      <Avatar name={displayName} hue={hue} size={42} />
      <span className="min-w-0">
        <span className="flex flex-wrap items-center gap-2">
          <span className="truncate font-semibold">{displayName}</span>
          <Badge role={role} />
        </span>
        <span className="block truncate text-sm text-muted">
          @{username}
        </span>
      </span>
    </Link>
  );
}

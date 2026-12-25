import Link from "next/link";
import type { Role } from "@/lib/types";

const chefFallback = {
  hat: "M20 24C19 18 21 12 25 11C24.5 6 29 4 32 6.5C35 4 39.5 6 39 11C43 12 45 18 44 24Z",
  band: "M21 23.2h22a1.7 1.7 0 0 1 0 3.4h-22a1.7 1.7 0 0 1 0-3.4z",
  head: "M32 41.9a6.4 6.4 0 1 0 0-12.8 6.4 6.4 0 0 0 0 12.8z",
  shoulders: "M17 56c1.8-7.4 6.8-10.6 15-10.6s13.2 3.2 15 10.6z",
};

export function Avatar({ size = 40, src = "" }: { name: string; hue: number; size?: number; src?: string }) {
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt="" width={size} height={size} className="inline-block shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
    );
  }
  return (
    <span
      aria-hidden
      className="inline-grid shrink-0 place-items-center overflow-hidden rounded-full bg-chip text-muted"
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 64 64" width={size} height={size} fill="currentColor" aria-hidden>
        <path d={chefFallback.hat} />
        <path d={chefFallback.band} />
        <path d={chefFallback.head} />
        <path d={chefFallback.shoulders} />
      </svg>
    </span>
  );
}

export { MediaThumb as Photo } from "@/components/media-thumb";

export function Badge({ role }: { role: Role }) {
  if (role !== "chef") return null;
  return <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted">Chef</span>;
}

export function AuthorLine({
  username,
  displayName,
  hue,
  role,
  avatarUrl = "",
}: {
  username: string;
  displayName: string;
  hue: number;
  role: Role;
  avatarUrl?: string;
  neighborhood?: string;
}) {
  return (
    <Link href={`/u/${username}`} className="flex min-w-0 items-center gap-3">
      <Avatar name={displayName} hue={hue} size={42} src={avatarUrl} />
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

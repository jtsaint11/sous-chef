import Link from "next/link";
import type { Role } from "@/lib/types";

export function Avatar({ name, hue, size = 40, src = "" }: { name: string; hue: number; size?: number; src?: string }) {
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt="" width={size} height={size} className="inline-block shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
    );
  }
  const letter = name.trim().charAt(0).toUpperCase() || "C";
  return (
    <span
      aria-hidden
      className="inline-grid shrink-0 place-items-center rounded-full font-display text-white"
      style={{
        width: size,
        height: size,
        fontSize: Math.max(10, size * 0.4),
        background: `hsl(${hue} 28% 32%)`,
      }}
    >
      {letter}
    </span>
  );
}

export function Photo({ src, alt, className = "" }: { src: string; alt: string; className?: string }) {
  const video = /\.(mp4|mov|m4v|webm|3gp)(\?|$)/i.test(src);
  return (
    <div className={`relative overflow-hidden bg-chip ${className}`}>
      {video ? (
        <video src={src} muted playsInline className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} className="absolute inset-0 h-full w-full object-cover" />
      )}
    </div>
  );
}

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

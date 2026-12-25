import Link from "next/link";
import type { Role } from "@/lib/types";

const monolineChef = [
  { d: "M22.2 23.2C18.8 22.3 17.5 19.3 18.7 16.4C19.8 13.7 22.7 12.6 25.3 13.4C26.7 10.6 29.2 9.2 32 9.2C34.8 9.2 37.3 10.6 38.7 13.4C41.3 12.6 44.2 13.7 45.3 16.4C46.5 19.3 45.2 22.3 41.8 23.2", width: 2.35 },
  { d: "M24.2 22.3L22.5 19.8", width: 2 },
  { d: "M28.2 21.3L27.2 17.7", width: 2 },
  { d: "M35.8 21.3L36.8 17.7", width: 2 },
  { d: "M39.8 22.3L41.5 19.8", width: 2 },
  { d: "M22.2 23.2C25.3 21.6 38.7 21.6 41.8 23.2V29.8C38.7 28 25.3 28 22.2 29.8V23.2Z", width: 2.35 },
  { d: "M22.2 29.8C21.8 36.8 26.2 43.2 32 43.2C37.8 43.2 42.2 36.8 41.8 29.8", width: 2.35 },
  { d: "M27.3 42.2V45.4", width: 2.35 },
  { d: "M36.7 42.2V45.4", width: 2.35 },
  { d: "M26.2 44.6C25.3 47.4 27.6 49.4 31.1 49.8C31.1 47.9 30.2 46.8 26.2 44.6Z", width: 2.2 },
  { d: "M37.8 44.6C38.7 47.4 36.4 49.4 32.9 49.8C32.9 47.9 33.8 46.8 37.8 44.6Z", width: 2.2 },
  { d: "M25.5 46.6C19.2 48.2 15.6 51.6 15.2 56.8", width: 2.35 },
  { d: "M38.5 46.6C44.8 48.2 48.4 51.6 48.8 56.8", width: 2.35 },
  { d: "M31.6 49.9C27.2 50.8 25.6 53.2 25.6 57.5", width: 2.2 },
  { d: "M32.4 49.9C35.8 50.7 37.6 52.2 38.6 54.6", width: 2.2 },
] as const;

export function Avatar({ size = 40, src = "" }: { name: string; hue: number; size?: number; src?: string }) {
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt="" width={size} height={size} className="inline-block shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
    );
  }
  const mark = Math.round(size * 0.89);
  return (
    <span
      aria-hidden
      className="inline-grid shrink-0 place-items-center overflow-hidden rounded-full"
      style={{
        width: size,
        height: size,
        background: "var(--avatar-fill)",
        color: "var(--avatar-stroke)",
        boxShadow: "inset 0 0 0 1px var(--avatar-border)",
      }}
    >
      <svg viewBox="0 0 64 64" width={mark} height={mark} fill="none" aria-hidden>
        {monolineChef.map((stroke) => (
          <path
            key={stroke.d}
            d={stroke.d}
            stroke="currentColor"
            strokeWidth={stroke.width}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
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

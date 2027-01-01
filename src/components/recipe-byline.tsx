import Link from "next/link";
import { Avatar, Badge } from "@/components/ui";
import type { Role } from "@/lib/types";

export function RecipeByline({
  username,
  displayName,
  hue,
  role,
  avatarUrl = "",
  neighborhood = "",
}: {
  username: string;
  displayName: string;
  hue: number;
  role: Role;
  avatarUrl?: string;
  neighborhood?: string;
}) {
  const place = neighborhood.trim();
  return (
    <Link href={`/u/${username}`} className="flex min-w-0 items-center gap-3">
      <Avatar name={displayName} hue={hue} size={44} src={avatarUrl} />
      <span className="min-w-0">
        <span className="flex flex-wrap items-center gap-2">
          <span className="truncate font-display text-[1.15rem] leading-none tracking-[-0.02em]">{displayName}</span>
          <Badge role={role} />
        </span>
        <span className="mt-1 block truncate text-[13px] text-muted">
          @{username}
          {place ? ` · ${place}` : ""}
        </span>
      </span>
    </Link>
  );
}

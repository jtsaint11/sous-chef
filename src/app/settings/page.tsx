import Link from "next/link";
import { redirect } from "next/navigation";
import { AppearanceToggle } from "@/components/appearance";
import { DeleteAccount } from "@/components/delete-account";
import { SettingsSignOut } from "@/components/settings-sign-out";
import { Avatar } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";

export const metadata = { title: "Settings" };

export default async function Page() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in?next=/settings");
  return (
    <div className="mx-auto max-w-[560px] pb-8">
      <h1 className="font-display text-4xl tracking-[-0.03em]">Settings</h1>

      <p className="mt-8 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">Account</p>
      <div className="mt-2 overflow-hidden rounded-[20px] bg-paper">
        <Link href={`/u/${user.username}?edit=1`} className="flex items-center gap-3 px-4 py-3">
          <Avatar name={user.displayName} hue={user.hue} size={44} src={user.avatarUrl} />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">{user.displayName}</span>
            <span className="block truncate text-sm text-muted">@{user.username}</span>
          </span>
          <span className="text-sm font-semibold text-terra">Edit</span>
        </Link>
      </div>

      <div className="mt-8 rounded-[20px] bg-paper p-4">
        <AppearanceToggle />
      </div>

      <p className="mt-8 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">Community and support</p>
      <div className="mt-2 overflow-hidden rounded-[20px] bg-paper">
        <Link href="/privacy" className="block px-4 py-3.5 font-semibold" style={{ borderBottom: "1px solid var(--hairline)" }}>
          Privacy
        </Link>
        <Link href="/terms" className="block px-4 py-3.5 font-semibold" style={{ borderBottom: "1px solid var(--hairline)" }}>
          Terms
        </Link>
        <Link href="/claim" className="block px-4 py-3.5 font-semibold">
          Claim a recipe
        </Link>
      </div>

      <div className="mt-8">
        <SettingsSignOut />
      </div>
      {user.isDemo ? <p className="mt-4 text-center text-sm text-muted">Demo cooks stay at the table.</p> : <DeleteAccount />}
    </div>
  );
}

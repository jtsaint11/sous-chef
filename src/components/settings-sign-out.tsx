"use client";

import { useRouter } from "next/navigation";
import { postJson } from "@/lib/client";

export function SettingsSignOut() {
  const router = useRouter();
  return (
    <button
      type="button"
      className="flex w-full items-center justify-center rounded-full bg-chip px-4 py-3 text-sm font-semibold"
      onClick={async () => {
        await postJson("/api/auth/sign-out", {});
        router.push("/");
        router.refresh();
      }}
    >
      Sign out
    </button>
  );
}

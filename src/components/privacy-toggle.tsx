"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { act } from "@/lib/client";

export function PrivacyToggle({ slug, visibility, imported }: { slug: string; visibility: "public" | "private"; imported: boolean }) {
  const router = useRouter();
  const [value, setValue] = useState(visibility);
  const [error, setError] = useState("");
  async function toggle() {
    const next = value === "private" ? "public" : "private";
    setError("");
    try {
      await act({ type: "setRecipeVisibility", slug, visibility: next });
      setValue(next);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update privacy.");
    }
  }
  return (
    <div className="mt-4 rounded-2xl border border-line bg-paper px-4 py-3">
      <p className="text-sm font-semibold">{value === "private" ? "Private in your Cookbook" : "Public recipe"}</p>
      <p className="mt-1 text-sm text-muted">
        {imported
          ? "Imports default to private in your Cookbook. Only you can open this recipe until you share it."
          : "Private recipes stay in your Cookbook and stay out of Home, Search, and profiles."}
      </p>
      <button type="button" className="btn btn-ghost mt-3" onClick={() => void toggle()}>
        {value === "private" ? "Make public" : "Keep private"}
      </button>
      {error ? <p className="mt-2 text-sm text-terra">{error}</p> : null}
    </div>
  );
}

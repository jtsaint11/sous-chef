"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { DeleteContent } from "@/components/delete-content";
import { MoreIcon, PencilIcon } from "@/components/icons";
import { act } from "@/lib/client";

export function RecipeOwnerMenu({
  slug,
  visibility,
  authorUsername,
}: {
  slug: string;
  visibility: "public" | "private";
  authorUsername: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState("");
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointer(event: MouseEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("mousedown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function togglePrivacy() {
    const next = visibility === "private" ? "public" : "private";
    setError("");
    try {
      await act({ type: "setRecipeVisibility", slug, visibility: next });
      setOpen(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update privacy.");
    }
  }

  return (
    <div ref={root} className="relative shrink-0">
      <button
        type="button"
        aria-label="Recipe options"
        aria-expanded={open}
        data-testid="recipe-owner-menu"
        className="grid h-10 w-10 place-items-center rounded-full text-ink hover:bg-chip"
        onClick={() => setOpen((current) => !current)}
      >
        <MoreIcon size={20} />
      </button>
      {open ? (
        <div
          role="menu"
          className="absolute right-0 z-30 mt-1 w-52 overflow-hidden rounded-2xl border border-line bg-paper py-1 shadow-[0_16px_40px_rgba(20,20,19,0.12)]"
        >
          <Link
            href={`/recipes/${slug}/edit`}
            role="menuitem"
            className="flex items-center gap-2 px-3 py-2.5 text-sm font-semibold text-ink hover:bg-chip"
            onClick={() => setOpen(false)}
          >
            <PencilIcon size={15} /> Edit recipe
          </Link>
          <button
            type="button"
            role="menuitem"
            className="flex w-full items-center px-3 py-2.5 text-left text-sm font-semibold text-ink hover:bg-chip"
            onClick={() => void togglePrivacy()}
          >
            {visibility === "private" ? "Make public" : "Keep private"}
          </button>
          <button
            type="button"
            role="menuitem"
            data-testid="delete-recipe"
            className="flex w-full items-center px-3 py-2.5 text-left text-sm font-semibold text-terra hover:bg-chip"
            onClick={() => {
              setOpen(false);
              setConfirmDelete(true);
            }}
          >
            Delete
          </button>
          {error ? <p className="px-3 py-2 text-xs text-terra">{error}</p> : null}
        </div>
      ) : null}
      <DeleteContent
        kind="recipe"
        endpoint={`/api/recipes/${slug}`}
        afterHref={`/u/${authorUsername}`}
        hideTrigger
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
      />
    </div>
  );
}

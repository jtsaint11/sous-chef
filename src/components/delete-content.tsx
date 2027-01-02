"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { CloseIcon } from "@/components/icons";
import { tap } from "@/lib/haptics";

export function DeleteContent({
  kind,
  endpoint,
  afterHref,
  hideTrigger = false,
  open: openProp,
  onOpenChange,
}: {
  kind: "recipe" | "post";
  endpoint: string;
  afterHref: string;
  hideTrigger?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const router = useRouter();
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const open = openProp ?? uncontrolledOpen;
  function setOpen(next: boolean) {
    onOpenChange?.(next);
    if (openProp == null) setUncontrolledOpen(next);
  }
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const noun = kind === "recipe" ? "recipe" : "post";
  const title = kind === "recipe" ? "Delete this recipe?" : "Delete this post?";
  const copy =
    kind === "recipe"
      ? "This removes the recipe, its photos, comments, and saves. Remixes stay in the kitchen. This cannot be undone."
      : "This removes the plate, its photos, comments, and saves. This cannot be undone.";

  function close() {
    if (pending) return;
    setOpen(false);
    setError("");
  }

  async function confirm() {
    setPending(true);
    setError("");
    try {
      const res = await fetch(endpoint, { method: "DELETE", credentials: "same-origin" });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || `Could not delete that ${noun}.`);
      setOpen(false);
      router.push(afterHref);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : `Could not delete that ${noun}.`);
      setPending(false);
    }
  }

  return (
    <>
      {hideTrigger ? null : (
        <button
          type="button"
          className="text-sm font-semibold text-terra"
          data-testid={`delete-${kind}`}
          onClick={() => {
            tap(12);
            setOpen(true);
          }}
        >
          Delete
        </button>
      )}
      {open ? (
        <DeleteSheet title={title} onClose={close}>
          <p className="text-sm leading-relaxed text-muted">{copy}</p>
          {error ? (
            <p className="mt-3 text-sm text-terra" role="alert">
              {error}
            </p>
          ) : null}
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-primary"
              data-testid={`confirm-delete-${kind}`}
              disabled={pending}
              onClick={() => {
                tap(16);
                void confirm();
              }}
            >
              {pending ? "Deleting…" : "Delete"}
            </button>
            <button type="button" className="btn btn-ghost" data-testid={`cancel-delete-${kind}`} disabled={pending} onClick={close}>
              Cancel
            </button>
          </div>
        </DeleteSheet>
      ) : null}
    </>
  );
}

function DeleteSheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-50 bg-black/40" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-sheet-title"
        data-testid="delete-confirm"
        className="absolute inset-x-0 bottom-0 max-h-[88vh] overflow-auto rounded-t-3xl border border-line bg-paper p-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:inset-auto md:left-1/2 md:top-1/2 md:w-[26rem] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-3xl md:pb-4"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <p id="delete-sheet-title" className="font-display text-2xl">
            {title}
          </p>
          <button type="button" aria-label="Close" onClick={onClose}>
            <CloseIcon size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

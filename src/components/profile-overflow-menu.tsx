"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CopyIcon, MoreIcon, ShareIcon } from "@/components/icons";

export function ProfileOverflowMenu({ username }: { username: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [coords, setCoords] = useState({ top: 0, right: 0 });
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const url = typeof window === "undefined" ? `/u/${username}` : `${window.location.origin}/u/${username}`;

  useEffect(() => {
    if (!open) return;
    function place() {
      const rect = button.current?.getBoundingClientRect();
      if (!rect) return;
      setCoords({ top: rect.bottom + 8, right: window.innerWidth - rect.right });
    }
    place();
    function onPointer(event: MouseEvent) {
      const target = event.target as Node;
      if (button.current?.contains(target) || menu.current?.contains(target)) return;
      setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("mousedown", onPointer);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("mousedown", onPointer);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt("Copy this profile link", url);
    }
    setOpen(false);
  }

  async function share() {
    try {
      if (navigator.share) {
        await navigator.share({ title: `@${username} on passata`, url });
        setOpen(false);
        return;
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setOpen(false);
        return;
      }
    }
    await copy();
  }

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-label="Profile options"
        aria-expanded={open}
        data-testid="profile-overflow-menu"
        className="grid h-11 w-11 place-items-center rounded-full bg-paper/85 text-ink shadow-[0_8px_24px_rgba(20,20,19,0.08)] backdrop-blur-md"
        onClick={() => setOpen((current) => !current)}
      >
        <MoreIcon size={18} />
      </button>
      {open
        ? createPortal(
            <div
              ref={menu}
              role="menu"
              className="fixed z-50 w-48 overflow-hidden rounded-2xl border border-line bg-paper py-1 shadow-[0_16px_40px_rgba(20,20,19,0.12)]"
              style={{ top: coords.top, right: coords.right }}
            >
              <button
                type="button"
                role="menuitem"
                className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm font-semibold text-ink hover:bg-chip"
                onClick={() => void copy()}
              >
                <CopyIcon size={15} />
                {copied ? "Link copied" : "Copy link"}
              </button>
              <button
                type="button"
                role="menuitem"
                className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm font-semibold text-ink hover:bg-chip"
                onClick={() => void share()}
              >
                <ShareIcon size={15} />
                Share profile
              </button>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

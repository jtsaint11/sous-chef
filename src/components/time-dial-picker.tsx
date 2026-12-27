"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { formatCookTime, joinCookMinutes, MAX_COOK_HOURS, splitCookMinutes } from "@/lib/cook-time";

const ITEM = 44;
const HOURS = Array.from({ length: MAX_COOK_HOURS + 1 }, (_, index) => index);
const MINUTES = Array.from({ length: 60 }, (_, index) => index);

export function TimeDialField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const display = formatCookTime(value);

  return (
    <>
      <button
        type="button"
        className="flex w-full items-center justify-between gap-3 rounded-[18px] bg-chip px-4 py-3 text-left"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <span className="text-sm font-semibold">{label}</span>
        <span className={`whitespace-nowrap font-display text-2xl leading-none ${value > 0 ? "text-ink" : "text-muted"}`}>{display}</span>
      </button>
      {open ? <TimeDialSheet label={label} value={value} onClose={() => setOpen(false)} onChange={onChange} /> : null}
    </>
  );
}

function TimeDialSheet({
  label,
  value,
  onClose,
  onChange,
}: {
  label: string;
  value: number;
  onClose: () => void;
  onChange: (value: number) => void;
}) {
  const titleId = useId();
  const start = splitCookMinutes(value);
  const [hours, setHours] = useState(start.hours);
  const [minutes, setMinutes] = useState(start.minutes);
  const total = joinCookMinutes(hours, minutes);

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

  function commit(next: number) {
    onChange(next);
    onClose();
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <button type="button" className="absolute inset-0 bg-black/40" aria-label="Close time picker" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 w-full max-w-md rounded-t-[28px] bg-paper p-4 shadow-xl sm:rounded-[28px]"
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <button type="button" className="text-sm font-semibold text-muted" onClick={() => commit(0)}>
            Clear
          </button>
          <p id={titleId} className="font-display text-2xl">
            {label}
          </p>
          <button type="button" className="text-sm font-semibold text-terra" onClick={() => commit(total)}>
            Done
          </button>
        </div>
        <p className="mb-3 text-center font-display text-3xl">{formatCookTime(total)}</p>
        <div className="relative overflow-hidden rounded-[22px] bg-chip">
          <div className="pointer-events-none absolute inset-x-3 top-1/2 z-10 h-11 -translate-y-1/2 rounded-2xl border border-line bg-paper/70" />
          <div className="pointer-events-none absolute inset-x-0 top-0 z-20 h-16 bg-gradient-to-b from-chip to-transparent" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-16 bg-gradient-to-t from-chip to-transparent" />
          <div className="relative z-0 flex">
            <WheelColumn
              label="Hours"
              items={HOURS}
              value={hours}
              format={(item) => `${item} hr`}
              onChange={(next) => {
                setHours(next);
                if (next >= MAX_COOK_HOURS) setMinutes(0);
              }}
            />
            <WheelColumn
              label="Minutes"
              items={MINUTES}
              value={hours >= MAX_COOK_HOURS ? 0 : minutes}
              format={(item) => `${item} min`}
              onChange={(next) => setMinutes(hours >= MAX_COOK_HOURS ? 0 : next)}
            />
          </div>
        </div>
        <p className="mt-3 text-center text-xs text-muted">Spin the wheels, or tap a value such as 15 min or 30 min.</p>
      </div>
    </div>,
    document.body,
  );
}

function WheelColumn({
  label,
  items,
  value,
  format,
  onChange,
}: {
  label: string;
  items: number[];
  value: number;
  format: (value: number) => string;
  onChange: (value: number) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const frame = useRef(0);
  const ignore = useRef(false);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const target = value * ITEM;
    if (Math.abs(el.scrollTop - target) <= ITEM / 2) return;
    ignore.current = true;
    el.scrollTop = target;
    const id = window.setTimeout(() => {
      ignore.current = false;
    }, 40);
    return () => window.clearTimeout(id);
  }, [value]);

  function readIndex() {
    const el = scroller.current;
    if (!el) return 0;
    return Math.max(0, Math.min(items.length - 1, Math.round(el.scrollTop / ITEM)));
  }

  function settle() {
    const el = scroller.current;
    if (!el) return;
    const index = readIndex();
    const next = items[index] ?? 0;
    if (next !== value) onChange(next);
    if (Math.abs(el.scrollTop - index * ITEM) > 1) el.scrollTo({ top: index * ITEM, behavior: "smooth" });
  }

  return (
    <div className="relative min-w-0 flex-1">
      <p className="sr-only">{label}</p>
      <div
        ref={scroller}
        className="time-dial-wheel h-[220px] overflow-y-auto overscroll-contain"
        style={{ scrollSnapType: "y mandatory" }}
        onScroll={() => {
          if (ignore.current) return;
          window.cancelAnimationFrame(frame.current);
          frame.current = window.requestAnimationFrame(() => {
            const next = items[readIndex()] ?? 0;
            if (next !== value) onChange(next);
          });
        }}
        onPointerUp={settle}
        onTouchEnd={settle}
        onWheel={() => {
          window.setTimeout(settle, 80);
        }}
      >
        <div style={{ height: ITEM * 2 }} />
        {items.map((item) => (
          <button
            key={item}
            type="button"
            className={`flex w-full items-center justify-center text-lg ${item === value ? "font-semibold text-ink" : "text-muted"}`}
            style={{ height: ITEM, scrollSnapAlign: "center" }}
            onClick={() => {
              onChange(item);
              scroller.current?.scrollTo({ top: item * ITEM, behavior: "smooth" });
            }}
          >
            {format(item)}
          </button>
        ))}
        <div style={{ height: ITEM * 2 }} />
      </div>
    </div>
  );
}

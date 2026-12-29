"use client";

import { useEffect } from "react";
import { localTimezone } from "@/lib/timezone";
import type { WeeklyPlan } from "@/lib/weekly-plan-types";

const timers = new Map<string, number>();

function clearTimers() {
  for (const id of timers.values()) window.clearTimeout(id);
  timers.clear();
}

function fire(title: string) {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  try {
    new Notification("Cooking tonight", { body: title, silent: false });
  } catch {
    // Some browsers only allow notifications from a service worker.
  }
}

function schedule(plan: WeeklyPlan) {
  clearTimers();
  if (!plan.reminders.enabled) return;
  const [hours, minutes] = plan.reminders.time.split(":").map(Number);
  for (const night of plan.reminderNights) {
    const when = new Date(`${night.date}T${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:00`);
    const delay = when.getTime() - Date.now();
    if (delay <= 0 || delay > 8 * 24 * 60 * 60 * 1000) continue;
    const handle = window.setTimeout(() => fire(night.title), delay);
    timers.set(night.dinnerId, handle);
  }
}

export function CookReminders({ signedIn }: { signedIn: boolean }) {
  useEffect(() => {
    if (!signedIn) return;
    let cancelled = false;
    const tz = localTimezone();
    fetch(`/api/weekly-plan?tz=${encodeURIComponent(tz)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((plan: WeeklyPlan | null) => {
        if (!cancelled && plan) schedule(plan);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      clearTimers();
    };
  }, [signedIn]);
  return null;
}

export function localTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "America/New_York";
  } catch {
    return "America/New_York";
  }
}

export function weekdayLabel(day: string | null) {
  if (!day) return "This week";
  const labels: Record<string, string> = {
    sun: "Sunday",
    mon: "Monday",
    tue: "Tuesday",
    wed: "Wednesday",
    thu: "Thursday",
    fri: "Friday",
    sat: "Saturday",
  };
  return labels[day] ?? "This week";
}

export function shortWeekday(day: string | null) {
  if (!day) return "This week";
  return day.slice(0, 1).toUpperCase() + day.slice(1);
}

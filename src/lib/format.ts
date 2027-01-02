export function ago(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.round(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  if (d < 14) return `${d}d ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function prettyDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric" });
}

export function dayLabel(iso: string) {
  const date = new Date(iso);
  const today = new Date();
  const start = (value: Date) => new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
  const diff = Math.round((start(today) - start(date)) / 86_400_000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  return date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

export function clockTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

export function minutesLabel(n: number) {
  if (n <= 0) return "0 min";
  if (n < 60) return `${n} min`;
  const h = Math.floor(n / 60);
  const m = n % 60;
  return m ? `${h} hr ${m} min` : `${h} hr`;
}

export function roleLabel(role: "chef" | "home_cook") {
  return role === "chef" ? "Chef" : "Home cook";
}

export function ingredientParts(item: { amount: string; unit: string; name: string; note: string }) {
  const qty = [item.amount, item.unit].filter(Boolean).join(" ");
  const parts = item.note.split(";").map((part) => part.trim()).filter(Boolean);
  const dual = parts[0] ?? "";
  const looksDual = Boolean(dual && /^(?:\d|[½¼¾⅓⅔⅛⅜⅝⅞⅙⅚]|two |three |four )/i.test(dual) && /\b(tsp|tbsp|cups?|oz|lbs?|lb|g|kg|ml|l|cans?)\b/i.test(dual));
  const rest = looksDual ? parts.slice(1).join("; ") : item.note.trim();
  const note = [looksDual ? dual : "", rest].filter(Boolean).join(" · ");
  return { qty, name: item.name, note };
}

export function ingredientLine(item: { amount: string; unit: string; name: string; note: string }) {
  const qty = [item.amount, item.unit].filter(Boolean).join(" ");
  const parts = item.note.split(";").map((part) => part.trim()).filter(Boolean);
  const dual = parts[0] ?? "";
  const looksDual = Boolean(dual && /^(?:\d|[½¼¾⅓⅔⅛⅜⅝⅞⅙⅚]|two |three |four )/i.test(dual) && /\b(tsp|tbsp|cups?|oz|lbs?|lb|g|kg|ml|l|cans?)\b/i.test(dual));
  const rest = looksDual ? parts.slice(1).join("; ") : item.note;
  const dualText = looksDual ? ` (${dual})` : "";
  const restText = rest ? (looksDual ? `, ${rest}` : ` (${rest})`) : "";
  return `${qty}${dualText}${qty || dualText ? " " : ""}${item.name}${restText}`.trim();
}

export function clock(seconds: number) {
  const s = Math.max(0, seconds);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, "0")}`;
}

export function asIso(value: unknown) {
  if (value instanceof Date) return value.toISOString();
  return new Date(String(value)).toISOString();
}

export function asNum(value: unknown) {
  return Number(value ?? 0);
}

export function asFlag(value: unknown) {
  return value === true || value === "t" || value === "true" || value === 1;
}

export function asRole(value: unknown): "chef" | "home_cook" {
  return value === "chef" ? "chef" : "home_cook";
}

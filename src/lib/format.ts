import type { Unit } from "@/types/domain";

/* Fixed display timezone so server and client render identical strings. */
const TZ = "Asia/Manila";

export function fmtDateTime(iso: string) {
  return new Intl.DateTimeFormat("en-PH", { timeZone: TZ, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(iso));
}
export function fmtDate(iso: string) {
  return new Intl.DateTimeFormat("en-PH", { timeZone: TZ, month: "short", day: "numeric", year: "numeric" }).format(new Date(iso));
}
export function fmtTime(iso: string) {
  return new Intl.DateTimeFormat("en-PH", { timeZone: TZ, hour: "numeric", minute: "2-digit" }).format(new Date(iso));
}

const UNIT_LABEL: Record<Unit, [string, string]> = {
  kg: ["kg", "kg"],
  servings: ["serving", "servings"],
  packs: ["pack", "packs"],
  liters: ["liter", "liters"],
  pieces: ["piece", "pieces"],
};

export function fmtQty(n: number, unit: Unit) {
  const [one, many] = UNIT_LABEL[unit];
  const num = Number.isInteger(n) ? n.toString() : n.toFixed(1);
  return `${num} ${n === 1 ? one : many}`;
}

/** Hours between two ISO dates (b - a). */
export function hoursBetween(a: Date, b: string) {
  return (new Date(b).getTime() - a.getTime()) / 36e5;
}

export function timeLeftLabel(now: Date, deadline: string) {
  const h = hoursBetween(now, deadline);
  if (h <= 0) return "Deadline passed";
  if (h < 1) return `${Math.round(h * 60)} min left`;
  if (h < 24) return `${Math.round(h)} hrs left`;
  const d = Math.round(h / 24);
  return `${d} ${d === 1 ? "day" : "days"} left`;
}

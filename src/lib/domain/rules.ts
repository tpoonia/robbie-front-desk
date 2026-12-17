import type { DisplayStatus, Rental } from "./types";
import { SHOP } from "./shop";

const DAY = 86_400_000;
const toUtc = (d: string) => Date.parse(`${d}T00:00:00Z`);

export function daysUntil(due: string, today: string): number {
  return Math.round((toUtc(due) - toUtc(today)) / DAY);
}

export function addDays(d: string, n: number): string {
  return new Date(toUtc(d) + n * DAY).toISOString().slice(0, 10);
}

/** Today's date in New York, as YYYY-MM-DD. */
export function nyToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(now);
}

export function formatDate(d: string): string {
  return new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }).format(
    new Date(toUtc(d)),
  );
}

export function lateFee(
  due: string,
  today: string,
  opts: { perDay?: number; capDays?: number } = {},
): { daysLate: number; amount: number } {
  const perDay = opts.perDay ?? SHOP.lateFeePerDay;
  const capDays = opts.capDays ?? SHOP.lateFeeCapDays;
  const daysLate = Math.min(Math.max(0, -daysUntil(due, today)), capDays);
  return { daysLate, amount: daysLate * perDay };
}

export function displayStatus(r: Rental, today: string): DisplayStatus {
  if (r.status !== "out") return r.status;
  const d = daysUntil(r.dueDate, today);
  if (d === 0) return "due-today";
  if (d < 0) return "overdue";
  return "out";
}

/** The reminder the 10am job should send today, or null. */
export function reminderToSend(r: Rental, today: string): "d2" | "d1" | "d0" | "overdue" | null {
  if (r.status !== "out" || !r.consent) return null;
  const d = daysUntil(r.dueDate, today);
  const key = d === 2 ? "d2" : d === 1 ? "d1" : d === 0 ? "d0" : d < 0 ? "overdue" : null;
  if (!key) return null;
  const sentKey = key === "overdue" ? `overdue:${today}` : key;
  return r.remindersSent.includes(sentKey) ? null : key;
}

export function sentKeyFor(key: string, today: string): string {
  return key === "overdue" ? `overdue:${today}` : key;
}

/** Whether the 3pm job should call this renter today. */
export function shouldCall(r: Rental, today: string): boolean {
  return r.status === "out" && r.consent && daysUntil(r.dueDate, today) === 0 && !r.remindersSent.includes("call");
}

/** What can still be charged: fee so far minus what was already charged. */
export function outstandingFee(r: Rental, today: string): { daysLate: number; amount: number; due: number } {
  const end = r.status === "returned" ? today : today;
  const f = lateFee(r.dueDate, end);
  return { ...f, due: Math.max(0, f.amount - r.lateFeeCharged) };
}

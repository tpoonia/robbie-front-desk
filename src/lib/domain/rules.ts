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
  if (r.status === "cancelled") return "cancelled";
  // Booked but never collected, and the return date has passed: nobody owes a late fee, staff should follow up.
  if ((r.status === "reserved" || r.status === "ready") && daysUntil(r.dueDate, today) < 0) return "missed";
  if (r.status !== "out") return r.status;
  const d = daysUntil(r.dueDate, today);
  if (d === 0) return "due-today";
  if (d < 0) return "overdue";
  return "out";
}

/** Days before the due date that get a text and email (0 = the due date). */
export const REMINDER_DAYS = [4, 3, 2, 1, 0] as const;
export type ReminderKey = "d4" | "d3" | "d2" | "d1" | "d0" | "overdue";

/** The reminder the 10am job should send today, or null. */
export function reminderToSend(r: Rental, today: string): ReminderKey | null {
  if (r.status !== "out" || !r.consent) return null;
  const d = daysUntil(r.dueDate, today);
  const key: ReminderKey | null = d < 0 ? "overdue" : (REMINDER_DAYS as readonly number[]).includes(d) ? (`d${d}` as ReminderKey) : null;
  if (!key) return null;
  if (key === "overdue" && !overdueNoticeDays().includes(-d)) return null;
  const sentKey = key === "overdue" ? `overdue:${today}` : key;
  return r.remindersSent.includes(sentKey) ? null : key;
}

export function sentKeyFor(key: string, today: string): string {
  return key === "overdue" ? `overdue:${today}` : key;
}

/** Whether the 3pm job should call this renter today: once, the day before it's due. */
export function shouldCall(r: Rental, today: string): boolean {
  return r.status === "out" && r.consent && daysUntil(r.dueDate, today) === 1 && !r.remindersSent.includes("call");
}

/** Overdue notices go out on these days late, then stop once the fee is capped. */
export function overdueNoticeDays(capDays = SHOP.lateFeeCapDays): number[] {
  return [...new Set([1, 2, 3, 5, 7, capDays])].filter((n) => n <= capDays).sort((a, b) => a - b);
}

/** What can still be charged: fee so far minus what was already charged. Stops counting on the return date. */
export function outstandingFee(r: Rental, today: string): { daysLate: number; amount: number; due: number } {
  // Nothing accrues until the customer has the clothes: a booking never picked up owes no late fee.
  if (r.status !== "out" && r.status !== "returned") return { daysLate: 0, amount: 0, due: 0 };
  // Returns logged before return dates were recorded count as on time.
  const end = r.status === "returned" ? (r.returnedDate ?? r.dueDate) : today;
  const f = lateFee(r.dueDate, end, { perDay: feeRate(r) });
  return { ...f, due: Math.max(0, f.amount - r.lateFeeCharged) };
}

/** "+12125550142" for US numbers; international numbers must start with "+". Null if it can't be a phone number. */
export function normalizePhone(input: string): string | null {
  const raw = input.trim();
  const digits = raw.replace(/\D/g, "");
  if (raw.startsWith("+") && !raw.startsWith("+1")) return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null;
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
  return null;
}

export const feeRate = (r: Pick<Rental, "lateFeePerDay">) => r.lateFeePerDay ?? SHOP.lateFeePerDay;

/** Price, what's been paid, what's left, and whether the deposit is still owed. */
export function paymentSummary(r: Pick<Rental, "price" | "deposit" | "paidAmount">) {
  const price = r.price ?? 0;
  const paid = r.paidAmount ?? 0;
  return { price, paid, balance: Math.max(0, price - paid), depositDue: Math.max(0, Math.min(r.deposit ?? 0, price) - paid) };
}

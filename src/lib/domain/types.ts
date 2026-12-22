export type RentalStatus = "reserved" | "ready" | "out" | "returned" | "cancelled";
export type DisplayStatus = "reserved" | "ready" | "missed" | "out" | "due-today" | "overdue" | "returned" | "cancelled";
export type MessageKey = "ready" | "d4" | "d3" | "d2" | "d1" | "d0" | "overdue" | "call" | "thanks";
export type Fit = "men" | "women";
export type CallOutcome = "ringing" | "confirmed" | "transferred" | "voicemail" | "no-answer";

export interface Measurements {
  fit?: Fit;
  // men
  chest?: string;
  neck?: string;
  jacketSize?: string;
  // women
  bust?: string;
  dressSize?: string;
  // both
  waist?: string;
  hips?: string;
  inseam?: string;
  sleeve?: string;
  shoulder?: string;
  shoe?: string;
  height?: string;
  weight?: string;
  notes?: string;
  submittedAt?: string;
}

export interface Rental {
  id: string;
  customerName: string;
  phone: string;
  email: string;
  items: string;
  pickupDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  status: RentalStatus;
  /** Date it came back (YYYY-MM-DD). The late fee stops counting here. */
  returnedDate?: string;
  /** Booking called off before pickup (YYYY-MM-DD), and why. Any deposit refund is a separate, staff-approved step. */
  cancelledDate?: string;
  cancelReason?: string;
  consent: boolean;
  weddingId?: string;
  measureToken?: string;
  measurements?: Measurements;
  squareCustomerId: string;
  squareCardId: string;
  cardLast4: string;
  cardBrand?: string;
  /** keys like "d2", "call", "overdue:2026-12-23" */
  remindersSent: string[];
  lateFeeCharged: number;
  /** Rental price, deposit and what has been paid so far (USD). */
  /** Catalog style (see domain/catalog.ts); drives stock. */
  styleId?: string;
  /** Every card charge, by Square payment id. Totals are kept in step and never double-count an id. */
  payments?: PaymentRecord[];
  /** Refunded back to the card: rental charges and late fees. Refunds never reopen a balance. */
  refundedAmount?: number;
  /** Failed charge attempts; part of the Square idempotency key so a retry after a decline is a new attempt. */
  chargeAttempts?: number;
  lateFeeRefunded?: number;
  /** When the customer agreed the card may be charged for this rental and its late fees. */
  cardAuthorizedAt?: string;
  packageId?: string;
  price?: number;
  deposit?: number;
  paidAmount?: number;
  /** Late fee for this rental; falls back to the shop rate. */
  lateFeePerDay?: number;
  /** What happened on the reminder call the day before. */
  callOutcome?: CallOutcome;
  createdAt: string;
}

export interface Wedding {
  id: string;
  name: string;
  weddingDate: string;
  groomName: string;
  groomPhone: string;
  groomEmail: string;
  fittingDate?: string;
  statusToken: string;
  createdAt: string;
}

export type Channel = "sms" | "email" | "call" | "note";
export type Direction = "out" | "in";

export interface Message {
  id: string;
  rentalId?: string;
  channel: Channel;
  direction: Direction;
  to?: string;
  from?: string;
  subject?: string;
  body: string;
  key?: string;
  status: "sent" | "delivered" | "failed" | "received" | "flagged" | "handled";
  ai?: { kind: "auto" | "flag"; reason: string; suggestedReply?: string };
  error?: string;
  at: string; // ISO
}

export interface Settings {
  demoToday?: string; // YYYY-MM-DD; overrides the real date in demo
  /** Units on hand per catalog style id. Missing ids use the placeholder count. */
  stock?: Record<string, number>;
  /** Day (YYYY-MM-DD, New York) each automatic job last ran on this computer. */
  scheduler?: { reminders?: string; calls?: string };
}

export type PaymentKind = "deposit" | "balance" | "late";
export interface RefundRecord {
  id: string; // Square refund id
  amount: number;
  reason: string;
  status: string; // Square: PENDING, COMPLETED, ... ("DEMO" in demo)
  at: string;
}
export interface PaymentRecord {
  id: string; // Square payment id
  kind: PaymentKind;
  amount: number;
  at: string;
  refunds?: RefundRecord[];
}

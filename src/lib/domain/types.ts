export type RentalStatus = "reserved" | "ready" | "out" | "returned";
export type DisplayStatus = "reserved" | "ready" | "out" | "due-today" | "overdue" | "returned";
export type MessageKey = "ready" | "d2" | "d1" | "d0" | "overdue" | "call" | "thanks";

export interface Measurements {
  chest?: string;
  waist?: string;
  inseam?: string;
  sleeve?: string;
  neck?: string;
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
}

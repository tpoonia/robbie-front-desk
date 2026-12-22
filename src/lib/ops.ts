import { createHash, randomUUID } from "node:crypto";
import type { CallOutcome, Measurements, PaymentKind, PaymentRecord, Rental } from "@/lib/domain/types";
import { cleanMeasurements, validateMeasurements } from "@/lib/domain/measurements";
import { SHOP } from "@/lib/domain/shop";
import { nyToday, outstandingFee, paymentSummary, reminderToSend, sentKeyFor, shouldCall } from "@/lib/domain/rules";
import { template } from "@/lib/domain/templates";
import { demoClockEnabled } from "@/lib/services/config";
import { getStore } from "@/lib/services/store";
import { TEST_MODE_CARD, addCard, chargeCard, createCustomerWithCard, disableCard, isTestModeCard, refundCard, refundStatus } from "@/lib/services/payments";
import { logMessage, placeCall, sendEmail, sendSms } from "@/lib/services/messaging";
import { triage } from "@/lib/services/ai";
import { fmtPhone } from "@/lib/format";
import { nyIso } from "@/lib/services/clock";
import { GROUP_LABEL, STYLES, available, stockFor, styleById } from "@/lib/domain/catalog";

export async function today(): Promise<string> {
  if (demoClockEnabled()) {
    const s = await getStore().getSettings();
    if (s.demoToday) return s.demoToday;
  }
  return nyToday();
}

export interface NewRentalInput {
  customerName: string;
  phone: string;
  email: string;
  items: string;
  styleId?: string;
  pickupDate: string;
  dueDate: string;
  consent: boolean;
  weddingId?: string;
  cardToken?: string;
  demoLast4?: string;
  demoBrand?: string;
  packageId?: string;
  price?: number;
  deposit?: number;
  lateFeePerDay?: number;
  measurements?: Measurements;
  /** Customer agreed the saved card may be charged for this rental and late fees. Required with a card. */
  cardAuthorized?: boolean;
}

/** Every catalog style with stock and how many are free for the given dates. */
export async function inventory(pickup: string, due: string, excludeId?: string) {
  const [rentals, settings, day] = await Promise.all([getStore().listRentals(), getStore().getSettings(), today()]);
  return STYLES.map((s) => {
    const stock = stockFor(s.id, settings.stock);
    return { ...s, groupLabel: GROUP_LABEL[s.group], stock, available: available(s.id, stock, rentals, pickup, due, day, excludeId) };
  });
}

export async function setStock(styleId: string, count: number) {
  if (!styleById(styleId)) throw new Error("Unknown style");
  const s = await getStore().getSettings();
  await getStore().setSettings({ stock: { ...s.stock, [styleId]: count } });
}

export async function createRental(input: NewRentalInput): Promise<Rental> {
  const style = input.styleId ? styleById(input.styleId) : undefined;
  if (input.styleId && !style) throw new Error("Unknown style");
  if (style) {
    const item = (await inventory(input.pickupDate, input.dueDate)).find((s) => s.id === style.id)!;
    if (item.available <= 0) throw new Error(`${style.name} is out of stock for those dates`);
  }
  if (input.cardToken && !input.cardAuthorized) throw new Error("The customer must authorize charges to the card before it can be saved");
  let card = { customerId: "", cardId: "", last4: "", brand: "" };
  if (input.cardToken) {
    card = await createCustomerWithCard({
      name: input.customerName,
      email: input.email,
      phone: input.phone,
      cardToken: input.cardToken,
      demoLast4: input.demoLast4,
      demoBrand: input.demoBrand,
    });
  }
  return getStore().createRental({
    customerName: input.customerName,
    phone: input.phone,
    email: input.email,
    items: style ? [style.name, input.items.trim()].filter(Boolean).join(" — ") : input.items,
    styleId: style?.id,
    pickupDate: input.pickupDate,
    dueDate: input.dueDate,
    status: "reserved",
    consent: input.consent,
    weddingId: input.weddingId || undefined,
    measureToken: input.weddingId ? randomUUID().replace(/-/g, "").slice(0, 16) : undefined,
    squareCustomerId: card.customerId,
    squareCardId: card.cardId,
    cardLast4: card.last4,
    cardBrand: card.brand,
    cardAuthorizedAt: input.cardToken ? new Date().toISOString() : undefined,
    remindersSent: [],
    lateFeeCharged: 0,
    packageId: input.packageId,
    price: input.price,
    deposit: input.deposit,
    paidAmount: 0,
    lateFeePerDay: input.lateFeePerDay,
    measurements: input.measurements ? { ...cleanMeasurements(input.measurements), submittedAt: new Date().toISOString() } : undefined,
  });
}

const cents = (n: number) => Math.round(n * 100);
const dollars = (c: number) => c / 100;

/** One charge per rental at a time in this server; a second click while one is running is refused. */
const charging = new Set<string>();
async function oneAtATime<T>(id: string, fn: () => Promise<T>): Promise<T> {
  if (charging.has(id)) throw new Error("A charge for this rental is already going through. Wait a moment and refresh.");
  charging.add(id);
  try {
    return await fn();
  } finally {
    charging.delete(id);
  }
}

/**
 * Square idempotency key (max 45 chars). It depends on what has been paid so far, not on which
 * button was pressed: two servers acting on the same stale state send the same key, so Square
 * takes at most one payment (and refuses the second if the amounts differ).
 */
const chargeKey = (...parts: (string | number)[]) => createHash("sha256").update(parts.join("|")).digest("hex").slice(0, 40);

async function mustGetFresh(id: string) {
  const r = await getStore().getRental(id, { fresh: true });
  if (!r) throw new Error("Rental not found");
  return r;
}

const KIND_LABEL: Record<PaymentKind, string> = { deposit: "deposit", balance: "balance", late: "late fee" };
const fmt$ = (n: number) => `$${n.toFixed(2).replace(/\.00$/, "")}`;

/** A charge that didn't go through becomes an alert in the Inbox and on Today until it's fixed. */
async function alertPaymentProblem(r: Rental, kind: PaymentKind, amount: number, err: Error) {
  await logMessage({
    rentalId: r.id, channel: "note", direction: "out", status: "flagged", key: `payfail:${kind}`,
    body: `Payment problem: the ${fmt$(amount)} ${KIND_LABEL[kind]} didn't go through on the card ending ${r.cardLast4 || "—"}. ${err.message.replace(/^Square: /, "Square said: ")}. Call the customer for another card, or try again from the rental page.`,
    ai: { kind: "flag", reason: "Payment failed" },
  });
}

/** Once the money is in, close any open alert for that kind of charge. */
async function clearPaymentAlerts(rentalId: string, kinds: PaymentKind[]) {
  const store = getStore();
  for (const m of await store.listMessages(rentalId)) {
    if (m.status === "flagged" && kinds.some((k) => m.key === `payfail:${k}`)) await store.updateMessage(m.id, { status: "handled" });
  }
}

/**
 * Record a charge once per Square payment id. Re-reads the rental first, so a second server (or a
 * retry) that gets the same payment back from Square adds nothing.
 */
export async function recordPayment(id: string, rec: PaymentRecord) {
  const r = await mustGetFresh(id);
  const existing = r.payments?.find((p) => p.id === rec.id);
  if (existing) {
    if (existing.kind !== rec.kind || cents(existing.amount) !== cents(rec.amount)) throw new Error("Another charge just went through on this rental. Refresh and check before charging again.");
    return { rental: r, duplicate: true };
  }
  const total = rec.kind === "late" ? { lateFeeCharged: dollars(cents(r.lateFeeCharged) + cents(rec.amount)) } : { paidAmount: dollars(cents(r.paidAmount ?? 0) + cents(rec.amount)) };
  return { rental: await getStore().updateRental(id, { ...total, payments: [...(r.payments ?? []), rec] }), duplicate: false };
}

async function take(r: Rental, kind: PaymentKind, amount: number, note: string, key: string) {
  if (!r.squareCardId) throw new Error("No saved card on file for this rental");
  // A card saved in demo mode isn't in Square: say so plainly instead of raising a false payment alert.
  if (isTestModeCard(r.squareCardId, r.squareCustomerId)) throw new Error(TEST_MODE_CARD);
  let res;
  try {
    res = await chargeCard({ customerId: r.squareCustomerId, cardId: r.squareCardId, amountDollars: amount, note, idempotencyKey: key, referenceId: r.id });
  } catch (e) {
    // A declined key stays declined at Square, so count the attempt: the next try gets a new key.
    await getStore().updateRental(r.id, { chargeAttempts: ((await mustGetFresh(r.id)).chargeAttempts ?? 0) + 1 });
    await alertPaymentProblem(r, kind, amount, e as Error);
    throw e;
  }
  const { rental, duplicate } = await recordPayment(r.id, { id: res.paymentId, kind, amount, at: new Date().toISOString() });
  if (!duplicate) {
    await logMessage({ rentalId: r.id, channel: "note", direction: "out", body: `Charged ${fmt$(amount)} ${KIND_LABEL[kind]} to card ending ${r.cardLast4} (${res.paymentId}).`, status: "handled" });
    await clearPaymentAlerts(r.id, kind === "late" ? ["late"] : ["deposit", "balance"]);
  }
  return { rental, charged: amount, ...res };
}

/** Put a new card on the rental (the customer gave another one after a decline, say). */
export async function replaceCard(id: string, input: { cardToken: string; cardAuthorized: boolean; demoLast4?: string; demoBrand?: string }) {
  if (!input.cardAuthorized) throw new Error("The customer must authorize charges to the new card before it can be saved");
  return oneAtATime(id, async () => {
    const r = await mustGetFresh(id);
    const card = await addCard({ customerId: r.squareCustomerId, name: r.customerName, email: r.email, phone: r.phone, cardToken: input.cardToken, demoLast4: input.demoLast4, demoBrand: input.demoBrand });
    const updated = await getStore().updateRental(id, { squareCustomerId: card.customerId, squareCardId: card.cardId, cardLast4: card.last4, cardBrand: card.brand, cardAuthorizedAt: new Date().toISOString() });
    if (r.squareCardId && r.squareCardId !== card.cardId) await disableCard(r.squareCardId);
    await logMessage({ rentalId: id, channel: "note", direction: "out", body: `Card replaced: now ${card.brand} ending ${card.last4}${r.cardLast4 ? ` (was ending ${r.cardLast4})` : ""}. Customer authorized charges.`, status: "handled" });
    return updated;
  });
}

/** Take the deposit or the remaining balance for the rental itself, on the card in Square. */
export async function chargeRental(id: string, kind: "deposit" | "balance") {
  return oneAtATime(id, async () => {
    const r = await mustGetFresh(id);
    const p = paymentSummary(r);
    const amount = dollars(cents(kind === "deposit" ? p.depositDue : p.balance));
    if (amount <= 0) throw new Error(kind === "deposit" ? "No deposit is owed" : "Nothing left to pay");
    return take(r, kind, amount, `Rental ${kind} — ${r.customerName}: ${r.items}`.slice(0, 200), chargeKey(id, "rental", cents(p.paid), r.chargeAttempts ?? 0));
  });
}

/** Refunds Square hasn't finished yet (anything not completed, rejected, failed, or a demo). */
export const unsettledRefunds = (r: Rental) =>
  (r.payments ?? []).flatMap((p) => (p.refunds ?? []).filter((x) => !["COMPLETED", "REJECTED", "FAILED", "DEMO"].includes(x.status)).map((x) => x.id));

/** Ask Square for the latest status of this rental's unfinished refunds and save any change. Never throws. */
export async function syncRefunds(id: string): Promise<Rental | undefined> {
  try {
    // Fresh: the rental page shows what this returns, and another server may have just changed it.
    const r = await getStore().getRental(id, { fresh: true });
    if (!r || unsettledRefunds(r).length === 0) return r;
    const latest = new Map<string, string>();
    for (const refundId of unsettledRefunds(r)) latest.set(refundId, await refundStatus(refundId));
    const fresh = await mustGetFresh(id);
    let changed = false;
    const payments = (fresh.payments ?? []).map((p) => ({
      ...p,
      refunds: p.refunds?.map((x) => {
        const s = latest.get(x.id);
        if (s && s !== x.status) { changed = true; return { ...x, status: s }; }
        return x;
      }),
    }));
    if (!changed) return fresh;
    const updated = await getStore().updateRental(id, { payments });
    for (const p of payments) for (const x of p.refunds ?? []) {
      if (latest.get(x.id) && ["REJECTED", "FAILED"].includes(x.status)) {
        await logMessage({ rentalId: id, channel: "note", direction: "out", status: "flagged", key: `payfail:refund:${x.id}`, ai: { kind: "flag", reason: "Refund failed" },
          body: `Payment problem: Square says the ${fmt$(x.amount)} refund (${x.id}) was ${x.status.toLowerCase()}. The customer hasn't been paid back. Check it in the Square Dashboard.` });
      }
    }
    return updated;
  } catch (e) {
    console.error("[refunds] status check failed:", (e as Error).message);
    return undefined;
  }
}

/** Refund part or all of one card payment, back to the same card. Refunds never reopen a balance. */
export async function refundPayment(id: string, paymentId: string, amount: number, reason: string) {
  return oneAtATime(id, async () => {
    const r = await mustGetFresh(id);
    const pay = r.payments?.find((p) => p.id === paymentId);
    if (!pay) throw new Error("Payment not found on this rental. Older payments can be refunded from the Square Dashboard.");
    const done = (pay.refunds ?? []).reduce((t, x) => t + cents(x.amount), 0);
    const left = cents(pay.amount) - done;
    const want = cents(amount);
    if (!(want > 0)) throw new Error("Enter an amount to refund");
    if (want > left) throw new Error(`Only ${fmt$(dollars(left))} of this payment can still be refunded`);
    if ((pay.refunds ?? []).length >= 20) throw new Error("Square allows at most 20 refunds per payment");
    if (Date.now() - Date.parse(pay.at) > 365 * 864e5) throw new Error("Square can't refund payments more than a year old");
    const why = reason.trim();
    if (why.length < 3) throw new Error("Say why you're refunding (the customer sees this on their receipt)");
    const res = await refundCard({ paymentId, amountDollars: dollars(want), reason: why, idempotencyKey: chargeKey(paymentId, "refund", done, want) });
    // Re-read and add the refund once, by refund id.
    const fresh = await mustGetFresh(id);
    const payments = (fresh.payments ?? []).map((p) => (p.id === paymentId && !(p.refunds ?? []).some((x) => x.id === res.refundId)
      ? { ...p, refunds: [...(p.refunds ?? []), { id: res.refundId, amount: dollars(want), reason: why, status: res.status, at: new Date().toISOString() }] }
      : p));
    const sum = (kind: (k: PaymentKind) => boolean) => dollars(payments.filter((p) => kind(p.kind)).flatMap((p) => p.refunds ?? []).reduce((t, x) => t + cents(x.amount), 0));
    const updated = await getStore().updateRental(id, { payments, refundedAmount: sum((k) => k !== "late"), lateFeeRefunded: sum((k) => k === "late") });
    await logMessage({ rentalId: id, channel: "note", direction: "out", body: `Refunded ${fmt$(dollars(want))} of the ${KIND_LABEL[pay.kind]} to card ending ${r.cardLast4} (${res.refundId}${res.status === "DEMO" ? "" : `, Square: ${res.status}`}). Reason: ${why}`, status: "handled" });
    return { rental: updated, refunded: dollars(want), ...res };
  });
}

/** Save men's or women's measurements taken in the shop or sent in online. */
export async function saveMeasurements(id: string, m: Measurements, source: "shop" | "online" = "shop") {
  await mustGet(id);
  const v = validateMeasurements(m);
  if (!v.ok) throw new Error(`Invalid measurements: ${v.errors.join("; ")}`);
  const updated = await getStore().updateRental(id, { measurements: { ...cleanMeasurements(m), submittedAt: new Date().toISOString() } });
  await logMessage({ rentalId: id, channel: "note", direction: source === "online" ? "in" : "out", body: source === "online" ? "Measurements submitted online." : "Measurements saved in the shop.", status: "handled" });
  return updated;
}

const OUTCOME_NOTE: Record<Exclude<CallOutcome, "ringing">, (phone: string) => string> = {
  confirmed: () => "Reminder call: customer pressed 1 and confirmed they'll return it on time.",
  transferred: (p) => `Reminder call: customer asked for the front desk and was put through to ${p}.`,
  voicemail: () => "Reminder call: went to voicemail, message left.",
  "no-answer": () => "Reminder call: no answer.",
};

/** Record what happened on the reminder call (from Twilio, or the demo phone). */
export async function recordCallOutcome(id: string, outcome: Exclude<CallOutcome, "ringing">) {
  const r = await mustGet(id);
  const updated = await getStore().updateRental(id, { callOutcome: outcome });
  await logMessage({ rentalId: id, channel: "note", direction: outcome === "confirmed" || outcome === "transferred" ? "in" : "out", body: OUTCOME_NOTE[outcome](fmtPhone(SHOP.transferPhone)), status: "handled" });
  void r;
  return updated;
}

async function notify(r: Rental, key: "ready" | "d4" | "d3" | "d2" | "d1" | "d0" | "overdue" | "thanks", day: string, at?: string) {
  if (!r.consent) return;
  const t = template(key, r, { today: day, shop: SHOP });
  await sendSms({ to: r.phone, body: t.sms, rentalId: r.id, key, at });
  await sendEmail({ to: r.email, subject: t.emailSubject, body: t.emailBody, rentalId: r.id, key, at });
}

export async function markReady(id: string) {
  const store = getStore();
  const r = await mustGet(id);
  const day = await today();
  const updated = await store.updateRental(id, { status: "ready", remindersSent: [...new Set([...r.remindersSent, "ready"])] });
  await notify(updated, "ready", day);
  return updated;
}

/** Call off a booking that hasn't been picked up. Frees the stock. Refunding a deposit stays a separate, staff-approved step. */
export async function cancelRental(id: string, reason?: string) {
  const r = await mustGet(id);
  if (r.status === "cancelled") return r;
  if (r.status !== "reserved" && r.status !== "ready") throw new Error("Only a booking that hasn't been picked up can be cancelled");
  const why = (reason ?? "").trim().slice(0, 120);
  const updated = await getStore().updateRental(id, { status: "cancelled", cancelledDate: await today(), cancelReason: why || undefined });
  const paid = (r.payments ?? []).reduce((t, p) => t + p.amount, 0) - (r.refundedAmount ?? 0);
  await logMessage({ rentalId: id, channel: "note", direction: "out", status: "handled",
    body: `Booking cancelled${why ? `: ${why}` : ""}.${paid > 0 ? ` ${fmt$(paid)} was paid; refund it from Card and payments if the deposit isn't kept.` : ""}` });
  return updated;
}

/** Undo a cancellation made by mistake: back to reserved (if the style is still free for those dates). */
export async function restoreRental(id: string) {
  const r = await mustGet(id);
  if (r.status !== "cancelled") throw new Error("This booking isn't cancelled");
  if (r.styleId) {
    const item = (await inventory(r.pickupDate, r.dueDate)).find((s) => s.id === r.styleId);
    if (item && item.available <= 0) throw new Error(`${item.name} is out of stock for those dates`);
  }
  const updated = await getStore().updateRental(id, { status: "reserved", cancelledDate: undefined, cancelReason: undefined });
  await logMessage({ rentalId: id, channel: "note", direction: "out", status: "handled", body: "Cancellation undone. Booking is reserved again." });
  return updated;
}

export async function markPickedUp(id: string) {
  await mustGet(id);
  return getStore().updateRental(id, { status: "out" });
}

export async function markReturned(id: string) {
  const r = await mustGet(id);
  const day = await today();
  if (r.status === "returned") return r;
  const updated = await getStore().updateRental(id, { status: "returned", returnedDate: day, remindersSent: [...new Set([...r.remindersSent, "thanks"])] });
  // Freeze what was owed on return day by noting it; charging stays a separate, approved step.
  const fee = outstandingFee(updated, day);
  if (fee.due > 0) await logMessage({ rentalId: id, channel: "note", direction: "out", body: `Returned ${fee.daysLate} day(s) late. Late fee outstanding: $${fee.due}.`, status: "handled" });
  await notify(updated, "thanks", day);
  return updated;
}

/** Undo a mistaken "Mark returned": back out with the customer, reminders resume, no new messages sent. */
export async function undoReturn(id: string) {
  const r = await mustGet(id);
  if (r.status !== "returned") throw new Error("This rental isn't marked returned");
  const updated = await getStore().updateRental(id, { status: "out", returnedDate: undefined, remindersSent: r.remindersSent.filter((k) => k !== "thanks") });
  await logMessage({ rentalId: id, channel: "note", direction: "out", body: "Return undone — rental is back out with the customer.", status: "handled" });
  return updated;
}

export async function chargeLateFee(id: string) {
  return oneAtATime(id, async () => {
    const r = await mustGetFresh(id);
    const fee = outstandingFee(r, await today());
    if (fee.due <= 0) throw new Error("No late fee is owed");
    return take(r, "late", fee.due, `Late fee: ${fee.daysLate} day(s) — ${r.customerName}`, chargeKey(id, "late", cents(r.lateFeeCharged), r.chargeAttempts ?? 0));
  });
}

export async function runReminders(day?: string) {
  const d = day ?? (await today());
  const store = getStore();
  const sent: { rentalId: string; name: string; key: string }[] = [];
  let n = 0;
  for (const r of await store.listRentals()) {
    const key = reminderToSend(r, d);
    if (!key) continue;
    // Record first so a crash or a second run can't double-send.
    await store.updateRental(r.id, { remindersSent: [...r.remindersSent, sentKeyFor(key, d)] });
    await notify(r, key, d, nyIso(d, 10, 0, n++)); // the 10am run
    sent.push({ rentalId: r.id, name: r.customerName, key });
  }
  return { day: d, sent };
}

export async function runCalls(day?: string) {
  const d = day ?? (await today());
  const store = getStore();
  const called: { rentalId: string; name: string }[] = [];
  for (const r of await store.listRentals()) {
    if (!shouldCall(r, d)) continue;
    await store.updateRental(r.id, { remindersSent: [...r.remindersSent, "call"], callOutcome: "ringing" });
    await placeCall({ to: r.phone, script: template("call", r, { today: d, shop: SHOP }).voice!, rentalId: r.id, at: nyIso(d, 15, 0, called.length) }); // the 3pm run
    called.push({ rentalId: r.id, name: r.customerName });
  }
  return { day: d, called };
}

const STOP = /^\s*(stop|stopall|unsubscribe|cancel|end|quit|optout|opt out)\s*[.!]?\s*$/i;
const START = /^\s*(start|unstop|yes|subscribe)\s*[.!]?\s*$/i;

export async function handleInbound(from: string, body: string) {
  const store = getStore();
  // Carrier keywords: Twilio already confirms to the customer, we just record their choice.
  if (STOP.test(body) || START.test(body)) {
    const on = START.test(body);
    const digits = from.replace(/\D/g, "").slice(-10);
    const mine = (await store.listRentals()).filter((x) => x.phone.replace(/\D/g, "").slice(-10) === digits);
    for (const x of mine) await store.updateRental(x.id, { consent: on });
    return logMessage({ rentalId: mine.at(-1)?.id, channel: "sms", direction: "in", from, body, status: "handled", ai: { kind: "auto", reason: on ? "Opted back in to reminders" : "Opted out of reminders" } });
  }
  const r = await store.findRentalByPhone(from);
  if (!r) {
    return logMessage({ channel: "sms", direction: "in", from, body, status: "flagged", ai: { kind: "flag", reason: "Unknown number" } });
  }
  const t = await triage(body, r, await today());
  const msg = await logMessage({
    rentalId: r.id,
    channel: "sms",
    direction: "in",
    from,
    body,
    status: t.kind === "auto" ? "handled" : "flagged",
    ai: { kind: t.kind, reason: t.reason, suggestedReply: t.reply },
  });
  if (t.kind === "auto") await sendSms({ to: r.phone, body: t.reply, rentalId: r.id, key: "ai-reply" });
  return msg;
}

export async function sendStaffReply(messageId: string, text: string) {
  const store = getStore();
  const m = await store.getMessage(messageId);
  if (!m) throw new Error("Message not found");
  const r = m.rentalId ? await store.getRental(m.rentalId) : undefined;
  const to = r?.phone ?? m.from;
  if (!to) throw new Error("No phone number to reply to");
  const out = await sendSms({ to, body: text.trim(), rentalId: m.rentalId, key: "staff-reply" });
  await store.updateMessage(messageId, { status: "handled" });
  return out;
}

export async function dismissFlag(messageId: string) {
  return getStore().updateMessage(messageId, { status: "handled" });
}

async function mustGet(id: string) {
  const r = await getStore().getRental(id);
  if (!r) throw new Error("Rental not found");
  return r;
}

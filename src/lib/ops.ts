import { randomUUID } from "node:crypto";
import type { Rental } from "@/lib/domain/types";
import { SHOP } from "@/lib/domain/shop";
import { nyToday, outstandingFee, reminderToSend, sentKeyFor, shouldCall } from "@/lib/domain/rules";
import { template } from "@/lib/domain/templates";
import { demoClockEnabled } from "@/lib/services/config";
import { getStore } from "@/lib/services/store";
import { chargeCard, createCustomerWithCard } from "@/lib/services/payments";
import { logMessage, placeCall, sendEmail, sendSms } from "@/lib/services/messaging";
import { triage } from "@/lib/services/ai";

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
  pickupDate: string;
  dueDate: string;
  consent: boolean;
  weddingId?: string;
  cardToken?: string;
  demoLast4?: string;
  demoBrand?: string;
}

export async function createRental(input: NewRentalInput): Promise<Rental> {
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
    items: input.items,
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
    remindersSent: [],
    lateFeeCharged: 0,
  });
}

async function notify(r: Rental, key: "ready" | "d2" | "d1" | "d0" | "overdue" | "thanks", day: string) {
  if (!r.consent) return;
  const t = template(key, r, { today: day, shop: SHOP });
  await sendSms({ to: r.phone, body: t.sms, rentalId: r.id, key });
  await sendEmail({ to: r.email, subject: t.emailSubject, body: t.emailBody, rentalId: r.id, key });
}

export async function markReady(id: string) {
  const store = getStore();
  const r = await mustGet(id);
  const day = await today();
  const updated = await store.updateRental(id, { status: "ready", remindersSent: [...new Set([...r.remindersSent, "ready"])] });
  await notify(updated, "ready", day);
  return updated;
}

export async function markPickedUp(id: string) {
  await mustGet(id);
  return getStore().updateRental(id, { status: "out" });
}

export async function markReturned(id: string) {
  const r = await mustGet(id);
  const day = await today();
  const updated = await getStore().updateRental(id, { status: "returned", remindersSent: [...new Set([...r.remindersSent, "thanks"])] });
  // Freeze what was owed on return day by noting it; charging stays a separate, approved step.
  const fee = outstandingFee(r, day);
  if (fee.due > 0) await logMessage({ rentalId: id, channel: "note", direction: "out", body: `Returned ${fee.daysLate} day(s) late. Late fee outstanding: $${fee.due}.`, status: "handled" });
  await notify(updated, "thanks", day);
  return updated;
}

export async function chargeLateFee(id: string) {
  const r = await mustGet(id);
  const day = await today();
  const fee = outstandingFee(r, day);
  if (fee.due <= 0) throw new Error("No late fee is owed");
  if (!r.squareCardId) throw new Error("No saved card on file for this rental");
  const res = await chargeCard({ customerId: r.squareCustomerId, cardId: r.squareCardId, amountDollars: fee.due, note: `Late fee: ${fee.daysLate} day(s) — ${r.customerName}` });
  const updated = await getStore().updateRental(id, { lateFeeCharged: r.lateFeeCharged + fee.due });
  await logMessage({ rentalId: id, channel: "note", direction: "out", body: `Charged $${fee.due} late fee to card ending ${r.cardLast4} (${res.paymentId}).`, status: "handled" });
  return { rental: updated, charged: fee.due, ...res };
}

export async function runReminders(day?: string) {
  const d = day ?? (await today());
  const store = getStore();
  const sent: { rentalId: string; name: string; key: string }[] = [];
  for (const r of await store.listRentals()) {
    const key = reminderToSend(r, d);
    if (!key) continue;
    // Record first so a crash or a second run can't double-send.
    await store.updateRental(r.id, { remindersSent: [...r.remindersSent, sentKeyFor(key, d)] });
    await notify(r, key, d);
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
    await store.updateRental(r.id, { remindersSent: [...r.remindersSent, "call"] });
    await placeCall({ to: r.phone, script: template("call", r, { today: d, shop: SHOP }).voice!, rentalId: r.id });
    called.push({ rentalId: r.id, name: r.customerName });
  }
  return { day: d, called };
}

export async function handleInbound(from: string, body: string) {
  const store = getStore();
  const r = await store.findRentalByPhone(from);
  if (!r) {
    return logMessage({ channel: "sms", direction: "in", from, body, status: "flagged", ai: { kind: "flag", reason: "Unknown number" } });
  }
  const t = await triage(body, r);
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

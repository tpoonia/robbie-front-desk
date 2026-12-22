import { randomUUID } from "node:crypto";
import { config, env } from "./config";

export interface SavedCard {
  customerId: string;
  cardId: string;
  last4: string;
  brand: string;
}

export interface ChargeResult {
  paymentId: string;
  receiptUrl?: string;
}

/** Latest Square API version as of Dec 2026; override with SQUARE_VERSION. */
export const SQUARE_VERSION = "2026-11-18";

const base = () => env("SQUARE_API_URL") || (env("SQUARE_ENV") === "production" ? "https://connect.squareup.com/v2" : "https://connect.squareupsandbox.com/v2");

async function square<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${base()}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${env("SQUARE_ACCESS_TOKEN")}`,
      "Square-Version": env("SQUARE_VERSION") || SQUARE_VERSION,
    },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const json = (await res.json()) as T & { errors?: { detail?: string; code: string }[] };
  if (!res.ok || json.errors?.length) throw new Error(`Square: ${json.errors?.map((e) => e.detail || e.code).join("; ") || res.statusText}`);
  return json;
}

/** The Square customer that already has this phone number (or, failing that, this email), if any. */
async function findCustomer(phone: string, email: string): Promise<string | undefined> {
  const tries: Record<string, { exact: string }>[] = [];
  if (phone) tries.push({ phone_number: { exact: phone } });
  if (email) tries.push({ email_address: { exact: email.trim().toLowerCase() } });
  for (const filter of tries) {
    const r = await square<{ customers?: { id: string }[] }>("/customers/search", { query: { filter, sort: { field: "CREATED_AT", order: "ASC" } }, limit: 1 });
    if (r.customers?.[0]) return r.customers[0].id;
  }
  return undefined;
}

/** What staff see when Square won't store a card. Square's own words stay at the end for support. */
export function cardRefused(detail: string) {
  return `Square refused this card: it was declined, or the security code or ZIP doesn't match. Ask the customer for another card. (Square: ${detail})`;
}

async function saveCardFor(customerId: string, cardToken: string) {
  try {
    return await square<{ card: { id: string; last_4: string; card_brand: string } }>("/cards", {
      idempotency_key: randomUUID(),
      source_id: cardToken,
      card: { customer_id: customerId },
    });
  } catch (e) {
    throw new Error(cardRefused((e as Error).message.replace(/^Square: /, "")));
  }
}

async function squareDelete(path: string) {
  const res = await fetch(`${base()}${path}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${env("SQUARE_ACCESS_TOKEN")}`, "Square-Version": env("SQUARE_VERSION") || SQUARE_VERSION },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Square: HTTP ${res.status}`);
}

export interface CustomerInput {
  name: string;
  email: string;
  phone: string;
  /** Token from Square's card form (live) or the demo card form. Never a card number. */
  cardToken: string;
  /** Demo only: last 4 digits and brand from the demo card form. */
  demoLast4?: string;
  demoBrand?: string;
}

export async function createCustomerWithCard(input: CustomerInput): Promise<SavedCard> {
  if (config.payments === "demo") {
    if (!input.cardToken.startsWith("demo-tok-")) throw new Error("Invalid demo card token");
    // Behave like Square's sandbox: 4000 0000 0000 0002 is refused when saving,
    // 4000 0000 0000 0010 saves fine but every charge on it is declined.
    if (input.demoLast4 === "0002") throw new Error(cardRefused("CARD_DECLINED"));
    return {
      customerId: `DEMO_CUS_${randomUUID().slice(0, 8)}`,
      cardId: `ccof:demo-${input.demoLast4 === "0010" ? "decline-" : ""}${randomUUID().slice(0, 8)}`,
      last4: input.demoLast4 ?? "0000",
      brand: input.demoBrand ?? "VISA",
    };
  }
  const [given, ...rest] = input.name.trim().split(/\s+/);
  // One Square customer per person: a returning renter keeps all their cards and payments in one place.
  const existing = await findCustomer(input.phone, input.email);
  const c = existing
    ? { customer: { id: existing } }
    : await square<{ customer: { id: string } }>("/customers", {
        idempotency_key: randomUUID(),
        given_name: given,
        family_name: rest.join(" ") || undefined,
        email_address: input.email || undefined,
        phone_number: input.phone || undefined,
        note: "Created by the Robbie & Co. Front Desk",
      });
  let card;
  try {
    card = await saveCardFor(c.customer.id, input.cardToken);
  } catch (e) {
    // Don't leave an empty customer behind when the card is refused, but never touch a returning one.
    if (!existing) await squareDelete(`/customers/${encodeURIComponent(c.customer.id)}`).catch(() => undefined);
    throw e;
  }
  return { customerId: c.customer.id, cardId: card.card.id, last4: card.card.last_4, brand: card.card.card_brand };
}

/**
 * idempotencyKey: the same key for the same intended charge, so a retry after a timeout
 * (or two servers racing) gets Square's original payment back instead of a second one.
 */
/** Cards and payments made while Square was in demo mode have fake IDs that real Square doesn't know. */
export const TEST_MODE_CARD = "This card was saved while Square was in test mode, so Square doesn't have it. Use Replace card to add the customer's card, then charge again.";
export const TEST_MODE_PAYMENT = "This payment was made while Square was in test mode, so there's nothing in Square to refund.";
export function isTestModeCard(cardId?: string, customerId?: string): boolean {
  return config.payments === "live" && (!!cardId?.startsWith("ccof:demo") || !!customerId?.startsWith("DEMO_"));
}

export async function chargeCard(opts: { customerId: string; cardId: string; amountDollars: number; note: string; idempotencyKey: string; referenceId?: string }): Promise<ChargeResult> {
  const cents = Math.round(opts.amountDollars * 100);
  if (!Number.isFinite(cents) || cents <= 0) throw new Error("Nothing to charge");
  if (config.payments === "demo") {
    if (opts.cardId.includes("decline")) throw new Error("Square: Card declined (GENERIC_DECLINE)");
    return { paymentId: `DEMO_PAY_${opts.idempotencyKey.slice(0, 8)}` };
  }
  if (isTestModeCard(opts.cardId, opts.customerId)) throw new Error(TEST_MODE_CARD);
  const p = await square<{ payment: { id: string; receipt_url?: string } }>("/payments", {
    idempotency_key: opts.idempotencyKey,
    source_id: opts.cardId,
    customer_id: opts.customerId,
    location_id: env("SQUARE_LOCATION_ID"),
    amount_money: { amount: cents, currency: "USD" },
    autocomplete: true,
    note: opts.note.slice(0, 500),
    // The rental number, so each transaction in Square points back to its rental.
    reference_id: opts.referenceId?.slice(0, 40),
  });
  return { paymentId: p.payment.id, receiptUrl: p.payment.receipt_url };
}

export interface RefundResult {
  refundId: string;
  status: string;
}

/** Refund part or all of a card payment. Same key for the same intended refund, so a retry can't refund twice. */
export async function refundCard(opts: { paymentId: string; amountDollars: number; reason: string; idempotencyKey: string }): Promise<RefundResult> {
  const cents = Math.round(opts.amountDollars * 100);
  if (!Number.isFinite(cents) || cents <= 0) throw new Error("Nothing to refund");
  if (config.payments === "demo") return { refundId: `DEMO_REF_${opts.idempotencyKey.slice(0, 8)}`, status: "DEMO" };
  if (opts.paymentId.startsWith("DEMO_")) throw new Error(TEST_MODE_PAYMENT);
  const r = await square<{ refund: { id: string; status: string } }>("/refunds", {
    idempotency_key: opts.idempotencyKey,
    payment_id: opts.paymentId,
    amount_money: { amount: cents, currency: "USD" },
    reason: opts.reason.slice(0, 190),
  });
  return { refundId: r.refund.id, status: r.refund.status };
}

/** Save another card for a customer who already exists in Square (e.g. after a decline). */
export async function addCard(input: CustomerInput & { customerId: string }): Promise<SavedCard> {
  if (config.payments === "demo" || !input.customerId || input.customerId.startsWith("DEMO_")) return createCustomerWithCard(input);
  const card = await saveCardFor(input.customerId, input.cardToken);
  return { customerId: input.customerId, cardId: card.card.id, last4: card.card.last_4, brand: card.card.card_brand };
}

/** Stop an old card on file from being charged (best effort; live only). */
export async function disableCard(cardId: string): Promise<void> {
  if (config.payments === "demo" || !cardId || cardId.startsWith("ccof:demo")) return;
  await square(`/cards/${encodeURIComponent(cardId)}/disable`, {}).catch(() => undefined);
}

/** Square's current status for a refund (PENDING, COMPLETED, REJECTED, FAILED). */
export async function refundStatus(refundId: string): Promise<string> {
  if (config.payments === "demo" || refundId.startsWith("DEMO_")) return "DEMO";
  const res = await fetch(`${base()}/refunds/${encodeURIComponent(refundId)}`, {
    headers: { Authorization: `Bearer ${env("SQUARE_ACCESS_TOKEN")}`, "Square-Version": env("SQUARE_VERSION") || SQUARE_VERSION },
    cache: "no-store",
  });
  const json = (await res.json().catch(() => ({}))) as { refund?: { status: string }; errors?: { detail?: string }[] };
  if (!res.ok || !json.refund) throw new Error(`Square: ${json.errors?.[0]?.detail ?? `HTTP ${res.status}`}`);
  return json.refund.status;
}

/**
 * Who this rental is filed under in Square, and a link to them in the Square Dashboard.
 * A new rental reuses the Square customer with the same phone (or email), so the name there can differ
 * from the name typed on the rental. Never throws: a Square hiccup just hides the line.
 */
export async function squareCustomerInfo(customerId?: string): Promise<{ name: string; url: string } | null> {
  if (config.payments !== "live" || !customerId || customerId.startsWith("DEMO_")) return null;
  try {
    const res = await fetch(`${base()}/customers/${encodeURIComponent(customerId)}`, {
      headers: { Authorization: `Bearer ${env("SQUARE_ACCESS_TOKEN")}`, "Square-Version": env("SQUARE_VERSION") || SQUARE_VERSION },
      cache: "no-store",
    });
    const json = (await res.json().catch(() => ({}))) as { customer?: { given_name?: string; family_name?: string; company_name?: string } };
    if (!res.ok || !json.customer) return null;
    const c = json.customer;
    const name = [c.given_name, c.family_name].filter(Boolean).join(" ") || c.company_name || "Unnamed customer";
    const dash = env("SQUARE_ENV") === "production" ? "https://app.squareup.com" : "https://app.squareupsandbox.com";
    return { name, url: `${dash}/dashboard/customers/directory/customer/${encodeURIComponent(customerId)}` };
  } catch {
    return null;
  }
}

export interface OutsidePayment { id: string; amount: number; at: string; note?: string; receiptUrl?: string }

/**
 * Payments this customer made in Square that the app never recorded (charged from the Square
 * Dashboard, an invoice, or the Square app). Shown on the rental so nobody charges twice.
 * Payments tagged with a different rental number belong to that rental and are left out.
 * Never throws: if Square can't be reached the warning simply doesn't show.
 */
export async function paymentsNotInApp(r: { id: string; squareCustomerId?: string; createdAt?: string; payments?: { id: string }[] }): Promise<OutsidePayment[]> {
  if (config.payments !== "live" || !r.squareCustomerId || r.squareCustomerId.startsWith("DEMO_")) return [];
  const known = new Set((r.payments ?? []).map((p) => p.id));
  const since = new Date(Date.parse(r.createdAt ?? "") - 864e5 || Date.now() - 90 * 864e5).toISOString();
  const out: OutsidePayment[] = [];
  try {
    let cursor: string | undefined;
    for (let page = 0; page < 5; page++) {
      const q = new URLSearchParams({ begin_time: since, sort_order: "ASC", limit: "100", location_id: env("SQUARE_LOCATION_ID") });
      if (cursor) q.set("cursor", cursor);
      const res = await fetch(`${base()}/payments?${q}`, {
        headers: { Authorization: `Bearer ${env("SQUARE_ACCESS_TOKEN")}`, "Square-Version": env("SQUARE_VERSION") || SQUARE_VERSION },
        cache: "no-store",
      });
      if (!res.ok) return [];
      const j = (await res.json()) as { payments?: { id: string; customer_id?: string; reference_id?: string; status: string; created_at: string; note?: string; receipt_url?: string; amount_money?: { amount: number } }[]; cursor?: string };
      for (const p of j.payments ?? []) {
        if (p.customer_id !== r.squareCustomerId || known.has(p.id)) continue;
        if (p.status !== "COMPLETED" && p.status !== "APPROVED") continue;
        if (p.reference_id && p.reference_id !== r.id) continue; // another rental's payment
        out.push({ id: p.id, amount: (p.amount_money?.amount ?? 0) / 100, at: p.created_at, note: p.note, receiptUrl: p.receipt_url });
      }
      cursor = j.cursor;
      if (!cursor) break;
    }
  } catch {
    return [];
  }
  return out;
}

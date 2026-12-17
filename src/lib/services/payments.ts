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

const base = () => (env("SQUARE_ENV") === "production" ? "https://connect.squareup.com/v2" : "https://connect.squareupsandbox.com/v2");

async function square<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${base()}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${env("SQUARE_ACCESS_TOKEN")}`,
      "Square-Version": "2025-01-23",
    },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const json = (await res.json()) as T & { errors?: { detail?: string; code: string }[] };
  if (!res.ok || json.errors?.length) throw new Error(`Square: ${json.errors?.map((e) => e.detail || e.code).join("; ") || res.statusText}`);
  return json;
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
    return {
      customerId: `DEMO_CUS_${randomUUID().slice(0, 8)}`,
      cardId: `ccof:demo-${randomUUID().slice(0, 8)}`,
      last4: input.demoLast4 ?? "0000",
      brand: input.demoBrand ?? "VISA",
    };
  }
  const [given, ...rest] = input.name.trim().split(/\s+/);
  const c = await square<{ customer: { id: string } }>("/customers", {
    idempotency_key: randomUUID(),
    given_name: given,
    family_name: rest.join(" ") || undefined,
    email_address: input.email || undefined,
    phone_number: input.phone || undefined,
  });
  const card = await square<{ card: { id: string; last_4: string; card_brand: string } }>("/cards", {
    idempotency_key: randomUUID(),
    source_id: input.cardToken,
    card: { customer_id: c.customer.id },
  });
  return { customerId: c.customer.id, cardId: card.card.id, last4: card.card.last_4, brand: card.card.card_brand };
}

export async function chargeCard(opts: { customerId: string; cardId: string; amountDollars: number; note: string }): Promise<ChargeResult> {
  const cents = Math.round(opts.amountDollars * 100);
  if (!Number.isFinite(cents) || cents <= 0) throw new Error("Nothing to charge");
  if (config.payments === "demo") return { paymentId: `DEMO_PAY_${randomUUID().slice(0, 8)}` };
  const p = await square<{ payment: { id: string; receipt_url?: string } }>("/payments", {
    idempotency_key: randomUUID(),
    source_id: opts.cardId,
    customer_id: opts.customerId,
    location_id: env("SQUARE_LOCATION_ID"),
    amount_money: { amount: cents, currency: "USD" },
    autocomplete: true,
    note: opts.note.slice(0, 500),
  });
  return { paymentId: p.payment.id, receiptUrl: p.payment.receipt_url };
}

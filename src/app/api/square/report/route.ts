import { NextResponse } from "next/server";
import { config } from "@/lib/services/config";
import { SQUARE_VERSION } from "@/lib/services/payments";

export const dynamic = "force-dynamic";

/**
 * Staff-only, read-only look at what Square holds: customers, their saved cards, and their payments
 * and refunds. Each list is fetched separately so one failure doesn't hide the rest.
 */
export async function GET() {
  if (config.payments !== "live") return NextResponse.json({ error: "Square isn't connected (demo payments)." }, { status: 400 });
  const live = process.env.SQUARE_ENV === "production";
  const base = process.env.SQUARE_API_URL || (live ? "https://connect.squareup.com/v2" : "https://connect.squareupsandbox.com/v2");
  const H = { Authorization: `Bearer ${process.env.SQUARE_ACCESS_TOKEN}`, "Square-Version": process.env.SQUARE_VERSION || SQUARE_VERSION };
  async function all(path: string, key: string) {
    const out: Record<string, unknown>[] = [];
    let cursor: string | undefined;
    try {
      do {
        const sep = path.includes("?") ? "&" : "?";
        const res = await fetch(`${base}${path}${cursor ? `${sep}cursor=${encodeURIComponent(cursor)}` : ""}`, { headers: H, cache: "no-store" });
        const j = await res.json();
        if (!res.ok) return { error: `${path.split("?")[0]}: ${j.errors?.map((e: { detail?: string; code: string }) => e.detail || e.code).join("; ") || `HTTP ${res.status}`}`, items: out };
        out.push(...(j[key] ?? []));
        cursor = j.cursor;
      } while (cursor && out.length < 2000);
      return { items: out };
    } catch (e) {
      return { error: `${path.split("?")[0]}: ${(e as Error).message}`, items: out };
    }
  }
  const [customers, cards, payments, refunds] = await Promise.all([
    all("/customers?limit=100", "customers"),
    all("/cards", "cards"),
    all("/payments?limit=100&begin_time=2020-01-01T00:00:00Z&sort_order=ASC", "payments"),
    all("/refunds?limit=100&begin_time=2020-01-01T00:00:00Z", "refunds"),
  ]);
  type Obj = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  const C = customers.items as Obj[], K = cards.items as Obj[], P = payments.items as Obj[], R = refunds.items as Obj[];
  const byPhone = new Map<string, number>();
  for (const c of C) if (c.phone_number) byPhone.set(c.phone_number, (byPhone.get(c.phone_number) ?? 0) + 1);
  return NextResponse.json({
    environment: live ? "production" : "sandbox",
    errors: [customers, cards, payments, refunds].map((x) => x.error).filter(Boolean),
    totals: { customers: C.length, cards: K.length, payments: P.length, refunds: R.length },
    customers: C.map((c) => ({
      id: c.id,
      name: [c.given_name, c.family_name].filter(Boolean).join(" "),
      phone: c.phone_number ?? null,
      email: c.email_address ?? null,
      created: c.created_at,
      duplicatePhone: (byPhone.get(c.phone_number) ?? 0) > 1,
      cards: K.filter((k) => k.customer_id === c.id).map((k) => `${k.card_brand} ${k.last_4} exp ${k.exp_month}/${k.exp_year}${k.enabled ? "" : " (disabled)"}`),
      payments: P.filter((p) => p.customer_id === c.id).map((p) => ({
        id: p.id, at: p.created_at, amount: (p.amount_money?.amount ?? 0) / 100, status: p.status,
        card: `${p.card_details?.card?.card_brand ?? ""} ${p.card_details?.card?.last_4 ?? ""}`.trim(),
        rental: p.reference_id ?? null, note: p.note ?? null,
        refunds: R.filter((r) => r.payment_id === p.id).map((r) => ({ amount: (r.amount_money?.amount ?? 0) / 100, status: r.status, reason: r.reason ?? null })),
      })),
    })),
    unlinkedPayments: P.filter((p) => !p.customer_id || !C.some((c) => c.id === p.customer_id)).map((p) => ({ id: p.id, at: p.created_at, amount: (p.amount_money?.amount ?? 0) / 100, status: p.status, note: p.note ?? null })),
  });
}

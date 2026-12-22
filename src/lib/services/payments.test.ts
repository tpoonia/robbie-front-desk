import { describe, it, expect, beforeEach, vi } from "vitest";

process.env.SQUARE_ACCESS_TOKEN = "EAAAtest";
process.env.SQUARE_LOCATION_ID = "LTEST";
process.env.NEXT_PUBLIC_SQUARE_APP_ID = "sandbox-sq0idb-x";
process.env.SQUARE_ENV = "sandbox";

const pay = await import("./payments");

type Call = { url: string; method?: string; body: Record<string, unknown>; headers: Record<string, string> };
let calls: Call[] = [];
const seen = new Map<string, unknown>();

function fakeSquare(url: string, init: { headers: Record<string, string>; body?: string; method?: string }) {
  const body = JSON.parse(init.body || "{}");
  calls.push({ url, method: init.method, body, headers: init.headers });
  if (!init.method && /\/refunds\/REF_/.test(url)) return Promise.resolve({ ok: true, status: 200, statusText: "", json: () => Promise.resolve({ refund: { id: "REF_x", status: "COMPLETED" } }) });
  if (init.method === "DELETE") return Promise.resolve({ ok: true, status: 200, statusText: "", json: () => Promise.resolve({}) });
  const path = url.replace("https://connect.squareupsandbox.com/v2", "");
  let out: unknown;
  if (body.idempotency_key && seen.has(path + body.idempotency_key)) out = seen.get(path + body.idempotency_key);
  else if (path === "/customers/search") {
    const f = (body.query as { filter: { phone_number?: { exact: string }; email_address?: { exact: string } } }).filter;
    out = f.phone_number?.exact === "+12125550999" || f.email_address?.exact === "back@again.com" ? { customers: [{ id: "CUS_OLD" }] } : {};
  }
  else if (path === "/customers") out = { customer: { id: "CUS1" } };
  else if (path === "/cards") out = body.source_id === "cnon:declined" ? { errors: [{ code: "CARD_DECLINED", detail: "Card declined." }] } : { card: { id: `CARD_${calls.length}`, last_4: "1111", card_brand: "VISA" } };
  else if (path === "/payments") out = { payment: { id: `PAY_${body.idempotency_key}`, receipt_url: "https://squareup.com/r/x" } };
  else if (path === "/refunds") out = { refund: { id: `REF_${body.idempotency_key}`, status: "PENDING" } };
  else if (/^\/cards\/.+\/disable$/.test(path)) out = { card: { enabled: false } };
  else throw new Error("unexpected " + path);
  if (body.idempotency_key) seen.set(path + body.idempotency_key, out);
  const err = (out as { errors?: unknown }).errors;
  return Promise.resolve({ ok: !err, status: err ? 400 : 200, statusText: "", json: () => Promise.resolve(out) });
}

describe("Square, live mode (simulated Square sandbox)", () => {
  beforeEach(() => { calls = []; seen.clear(); vi.stubGlobal("fetch", vi.fn(fakeSquare)); });

  it("saves a customer and card from a token, on the sandbox, with the current API version", async () => {
    const c = await pay.createCustomerWithCard({ name: "Ana Diaz Lopez", email: "", phone: "+12125550101", cardToken: "cnon:ok" });
    const create = calls.find((x) => x.url === "https://connect.squareupsandbox.com/v2/customers")!;
    const card = calls.find((x) => x.url.endsWith("/v2/cards"))!;
    expect(c).toMatchObject({ customerId: "CUS1", last4: "1111", brand: "VISA" });
    expect(create.headers["Square-Version"]).toBe("2026-11-18");
    expect(create.headers.Authorization).toBe("Bearer EAAAtest");
    expect(create.body).toMatchObject({ given_name: "Ana", family_name: "Diaz Lopez" });
    expect(create.body.email_address).toBeUndefined();
    expect(card.body).toMatchObject({ source_id: "cnon:ok", card: { customer_id: "CUS1" } });
  });

  it("explains a refused card and removes the empty customer it had to create", async () => {
    await expect(pay.createCustomerWithCard({ name: "X", email: "", phone: "", cardToken: "cnon:declined" })).rejects.toThrow(/Square refused this card.*\(Square: Card declined\.\)/);
    const del = calls.find((c) => c.url.endsWith("/customers/CUS1"));
    expect(del?.method).toBe("DELETE");
  });

  it("charges in cents at the location, and a retry with the same key gets the same payment", async () => {
    const a = await pay.chargeCard({ customerId: "CUS1", cardId: "CARD_1", amountDollars: 142.99, note: "n", idempotencyKey: "k1" });
    const b = await pay.chargeCard({ customerId: "CUS1", cardId: "CARD_1", amountDollars: 142.99, note: "n", idempotencyKey: "k1" });
    expect(a.paymentId).toBe(b.paymentId);
    expect(calls[0].body).toMatchObject({ amount_money: { amount: 14299, currency: "USD" }, location_id: "LTEST", autocomplete: true, source_id: "CARD_1" });
  });

  it("refunds against the payment id, in cents, with the reason", async () => {
    const r = await pay.refundCard({ paymentId: "PAY_k1", amountDollars: 20, reason: "Missing cufflinks", idempotencyKey: "rk" });
    expect(r.status).toBe("PENDING");
    expect(calls[0].url).toMatch(/\/v2\/refunds$/);
    expect(calls[0].body).toMatchObject({ payment_id: "PAY_k1", amount_money: { amount: 2000, currency: "USD" }, reason: "Missing cufflinks" });
  });

  it("adds a card to an existing customer and disables the old one", async () => {
    const c = await pay.addCard({ customerId: "CUS1", name: "Ana", email: "", phone: "", cardToken: "cnon:ok" });
    expect(c.customerId).toBe("CUS1");
    expect(calls).toHaveLength(1);
    await pay.disableCard("CARD_OLD");
    expect(calls[1].url).toMatch(/\/v2\/cards\/CARD_OLD\/disable$/);
  });

  it("asks Square for a refund's latest status", async () => {
    expect(await pay.refundStatus("REF_rk")).toBe("COMPLETED");
    expect(calls[0].url).toMatch(/\/v2\/refunds\/REF_rk$/);
    expect(calls[0].headers["Square-Version"]).toBe("2026-11-18");
  });

  it("reuses the Square customer a returning renter already has, found by phone", async () => {
    const c = await pay.createCustomerWithCard({ name: "Back Again", email: "", phone: "+12125550999", cardToken: "cnon:ok" });
    expect(c.customerId).toBe("CUS_OLD");
    expect(calls.map((x) => x.url.replace(/^.*\/v2/, ""))).toEqual(["/customers/search", "/cards"]);
    expect(calls[0].body).toMatchObject({ query: { filter: { phone_number: { exact: "+12125550999" } } } });
    expect(calls[1].body).toMatchObject({ card: { customer_id: "CUS_OLD" } });
  });

  it("falls back to the email when the phone doesn't match", async () => {
    const c = await pay.createCustomerWithCard({ name: "Back Again", email: "back@again.com", phone: "+12125550000", cardToken: "cnon:ok" });
    expect(c.customerId).toBe("CUS_OLD");
    expect(calls.filter((x) => x.url.endsWith("/customers/search"))).toHaveLength(2);
  });

  it("never deletes a returning customer when their new card is refused", async () => {
    await expect(pay.createCustomerWithCard({ name: "Back Again", email: "", phone: "+12125550999", cardToken: "cnon:declined" })).rejects.toThrow(/Square refused this card/);
    expect(calls.some((x) => x.method === "DELETE")).toBe(false);
  });

  it("tags each payment with its rental number", async () => {
    await pay.chargeCard({ customerId: "CUS1", cardId: "CARD_1", amountDollars: 100, note: "n", idempotencyKey: "k9", referenceId: "13825293565" });
    expect(calls[0].body).toMatchObject({ reference_id: "13825293565", customer_id: "CUS1" });
  });
});

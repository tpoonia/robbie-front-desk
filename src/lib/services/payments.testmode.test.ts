import { describe, it, expect, vi, beforeEach } from "vitest";

process.env.SQUARE_ACCESS_TOKEN = "EAAAtest";
process.env.SQUARE_LOCATION_ID = "LTEST";
process.env.NEXT_PUBLIC_SQUARE_APP_ID = "sandbox-sq0idb-x";
process.env.SQUARE_ENV = "sandbox";
const pay = await import("./payments");

describe("cards and payments saved in demo mode, once Square is live", () => {
  const fetchSpy = vi.fn();
  beforeEach(() => { fetchSpy.mockReset(); vi.stubGlobal("fetch", fetchSpy); });

  it("spots demo cards and demo customers", () => {
    expect(pay.isTestModeCard("ccof:demo", "DEMO_CUS")).toBe(true);
    expect(pay.isTestModeCard("ccof:demo-decline-9", "CUS1")).toBe(true);
    expect(pay.isTestModeCard("ccof:real", "DEMO_CUS_57f28311")).toBe(true);
    expect(pay.isTestModeCard("ccof:CA4SEreal", "34BEEQ97X7157GPYWKFWRMB8SG")).toBe(false);
  });

  it("refuses to charge a demo card with a clear message and never calls Square", async () => {
    await expect(pay.chargeCard({ customerId: "DEMO_CUS", cardId: "ccof:demo", amountDollars: 120, note: "late", idempotencyKey: "k1" })).rejects.toThrow(/test mode.*Replace card/);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("refuses to refund a demo payment and never calls Square", async () => {
    await expect(pay.refundCard({ paymentId: "DEMO_PAY_abc", amountDollars: 20, reason: "test", idempotencyKey: "k2" })).rejects.toThrow(/test mode/);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe("which Square customer a rental is filed under", () => {
  it("reads the name from Square and links to the sandbox dashboard", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ customer: { given_name: "tushar", family_name: "poonIa" } }) })));
    expect(await pay.squareCustomerInfo("K0NMCT3")).toEqual({ name: "tushar poonIa", url: "https://app.squareupsandbox.com/dashboard/customers/directory/customer/K0NMCT3" });
  });
  it("hides the line for demo customers and when Square fails", async () => {
    expect(await pay.squareCustomerInfo("DEMO_CUS")).toBeNull();
    expect(await pay.squareCustomerInfo(undefined)).toBeNull();
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("network down"); }));
    expect(await pay.squareCustomerInfo("K0NMCT3")).toBeNull();
  });
});

describe("payments made in Square outside the Front Desk", () => {
  const sq = (id: string, extra: Record<string, unknown>) => ({ id, customer_id: "CUS1", status: "COMPLETED", created_at: "2026-12-22T10:00:00Z", amount_money: { amount: 5000 }, ...extra });
  it("lists only this customer's completed payments the app didn't record and that aren't another rental's", async () => {
    let url = "";
    vi.stubGlobal("fetch", vi.fn(async (u: string) => { url = u; return { ok: true, status: 200, json: async () => ({ payments: [
      sq("RECORDED", { reference_id: "R1" }),
      sq("OTHER_RENTAL", { reference_id: "R2" }),
      sq("DASHBOARD", { note: "Late fee", receipt_url: "https://squareup.com/r/1" }),
      sq("TAGGED_HERE_NOT_RECORDED", { reference_id: "R1", amount_money: { amount: 2000 } }),
      sq("FAILED", { status: "FAILED" }),
      sq("OTHER_CUSTOMER", { customer_id: "CUS2" }),
    ] }) }; }));
    const out = await pay.paymentsNotInApp({ id: "R1", squareCustomerId: "CUS1", createdAt: "2026-12-20T12:00:00Z", payments: [{ id: "RECORDED" }] });
    expect(out.map((p) => p.id)).toEqual(["DASHBOARD", "TAGGED_HERE_NOT_RECORDED"]);
    expect(out[0]).toMatchObject({ amount: 50, note: "Late fee", receiptUrl: "https://squareup.com/r/1" });
    expect(url).toContain("location_id=LTEST");
    expect(url).toContain("begin_time=2026-12-19");
  });
  it("stays quiet for demo customers and when Square can't be reached", async () => {
    expect(await pay.paymentsNotInApp({ id: "R1", squareCustomerId: "DEMO_CUS" })).toEqual([]);
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("down"); }));
    expect(await pay.paymentsNotInApp({ id: "R1", squareCustomerId: "CUS1" })).toEqual([]);
  });
});

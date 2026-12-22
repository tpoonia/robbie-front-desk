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

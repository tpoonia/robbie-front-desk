import { afterEach, describe, expect, it, vi } from "vitest";

async function load(mondayOn: boolean) {
  vi.resetModules();
  if (mondayOn) { vi.stubEnv("MONDAY_API_TOKEN", "t"); vi.stubEnv("MONDAY_RENTALS_BOARD_ID", "1"); }
  else { vi.stubEnv("MONDAY_API_TOKEN", ""); vi.stubEnv("MONDAY_RENTALS_BOARD_ID", ""); }
  return import("./store");
}
const sampleDb = () => ({
  rentals: [{ id: "r_wed3" }, { id: "13851077497" }],
  weddings: [{ id: "w_demo" }, { id: "w_real" }],
  messages: [{ id: "m_s5", rentalId: "r_wed3" }, { id: "m1", rentalId: "13851077497" }, { id: "m2" }],
  settings: {},
}) as never;

describe("sample data when Monday is connected", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("drops sample weddings and alerts that point at sample rentals (they 404 on Monday)", async () => {
    const { withoutSamples } = await load(true);
    const db = withoutSamples(sampleDb()) as unknown as { rentals: { id: string }[]; weddings: { id: string }[]; messages: { id: string }[] };
    expect(db.rentals.map((r) => r.id)).toEqual(["13851077497"]);
    expect(db.weddings.map((w) => w.id)).toEqual(["w_real"]);
    expect(db.messages.map((m) => m.id)).toEqual(["m1", "m2"]);
  });

  it("keeps the samples in demo mode", async () => {
    const { withoutSamples } = await load(false);
    const db = withoutSamples(sampleDb()) as unknown as { messages: unknown[]; weddings: unknown[] };
    expect(db.messages).toHaveLength(3);
    expect(db.weddings).toHaveLength(2);
  });
});

describe("warning when online without a database", () => {
  it("warns only online (Vercel) without Redis", async () => {
    const { notSaving } = await load(false);
    expect(notSaving({ VERCEL: "1" }, "file")).toBe(true);
    expect(notSaving({ VERCEL: "1" }, "redis")).toBe(false);
    expect(notSaving({}, "file")).toBe(false);
  });
});

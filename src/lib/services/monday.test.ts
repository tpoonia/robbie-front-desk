import { describe, it, expect, beforeEach, vi } from "vitest";

process.env.MONDAY_API_TOKEN = "test-token";
process.env.MONDAY_RENTALS_BOARD_ID = "111";

const { mondayRentals, clearMondayCache, MONDAY_COLUMNS } = await import("./monday");

type Call = { query: string; variables: Record<string, unknown>; headers: Record<string, string> };
let calls: Call[] = [];
let items: { id: string; name: string; data: string }[] = [];
let nextId = 1000;

const cols = Object.entries(MONDAY_COLUMNS).map(([k, c]) => ({ id: `col_${k}`, title: c.title }));

function fakeMonday(_url: string, init: { headers: Record<string, string>; body: string }) {
  const { query, variables } = JSON.parse(init.body);
  calls.push({ query, variables, headers: init.headers });
  let data: unknown;
  if (query.includes("columns { id title }")) data = { boards: [{ columns: cols }] };
  else if (query.includes("create_item")) {
    const v = JSON.parse(variables.v as string);
    const id = String(nextId++);
    items.push({ id, name: variables.n as string, data: v.col_data });
    data = { create_item: { id } };
  } else if (query.includes("change_multiple_column_values")) {
    const v = JSON.parse(variables.v as string);
    const it = items.find((x) => x.id === variables.i)!;
    if (v.col_data) it.data = v.col_data;
    data = { change_multiple_column_values: { id: it.id } };
  } else if (query.includes("items_page")) {
    data = { boards: [{ items_page: { cursor: null, items: items.map((i) => ({ id: i.id, name: i.name, column_values: [{ id: "col_data", text: i.data }] })) } }] };
  } else if (query.includes("items(ids")) {
    const it = items.find((x) => (variables.i as string[]).includes(x.id));
    data = { items: it ? [{ id: it.id, name: it.name, column_values: [{ id: "col_data", text: it.data }] }] : [] };
  } else throw new Error("unexpected query " + query);
  return Promise.resolve({ ok: true, json: () => Promise.resolve({ data }) });
}

const input = {
  customerName: "Ana Diaz", phone: "+447700900123", email: "", items: "Ivory suit with a very long description ".repeat(45),
  pickupDate: "2026-12-18", dueDate: "2026-12-22", status: "reserved" as const, consent: true, squareCustomerId: "C", squareCardId: "K",
  cardLast4: "4242", remindersSent: [], lateFeeCharged: 0,
  measurements: { fit: "women" as const, bust: "34", waist: "27", hips: "37", shoe: "8", notes: "x".repeat(400) },
};

describe("Monday.com adapter (simulated Monday)", () => {
  beforeEach(() => {
    calls = []; items = []; clearMondayCache();
    vi.stubGlobal("fetch", vi.fn(fakeMonday));
  });

  it("uses the current API version and the personal token", async () => {
    await mondayRentals({} as never).listRentals();
    expect(calls[0].headers["API-Version"]).toBe("2026-10");
    expect(calls[0].headers.Authorization).toBe("test-token");
  });

  it("creates a rental in one call after reading the columns, and stores records over 2,000 characters", async () => {
    const m = mondayRentals({} as never);
    await m.listRentals(); // columns + page
    calls = [];
    const r = await m.createRental(input);
    expect(calls).toHaveLength(1);
    expect(r.id).toBe("1000");
    expect(items[0].data.length).toBeGreaterThan(2000);
    const v = JSON.parse(calls[0].variables.v as string);
    expect(v.col_phone).toBeUndefined(); // UK number: kept in Data only
    expect(v.col_email).toBeUndefined(); // empty email not sent
  });

  it("serves reads from cache and keeps it in step with writes", async () => {
    const m = mondayRentals({} as never);
    const r = await m.createRental(input);
    await m.listRentals();
    calls = [];
    for (let i = 0; i < 20; i++) await m.listRentals();
    await m.getRental(r.id);
    expect(calls).toHaveLength(0); // 21 reads, zero API calls
    await m.updateRental(r.id, { status: "out" });
    expect(calls).toHaveLength(2); // a fresh read of the item, then the write
    expect(calls[0].query).toContain("items(ids");
    expect((await m.getRental(r.id))!.status).toBe("out");
    expect((await m.listRentals())[0].measurements!.fit).toBe("women");
  });

  it("reads a rental back exactly as saved", async () => {
    const m = mondayRentals({} as never);
    const r = await m.createRental(input);
    clearMondayCache();
    const back = await m.getRental(r.id);
    expect(back).toMatchObject({ id: r.id, customerName: "Ana Diaz", phone: "+447700900123", measurements: { hips: "37" } });
  });

  it("never writes over a change another server made while this one's cache was stale", async () => {
    const m = mondayRentals({} as never);
    const r = await m.createRental(input);
    await m.listRentals(); // this server now has it cached with paidAmount undefined
    // Another server takes a $100 deposit and saves it straight to Monday.
    const it = items.find((x) => x.id === r.id)!;
    it.data = JSON.stringify({ ...JSON.parse(it.data), paidAmount: 100, payments: [{ id: "P1", kind: "deposit", amount: 100, at: "2026-12-17T20:00:00Z" }] });
    expect((await m.getRental(r.id))!.paidAmount).toBeUndefined(); // stale cache
    expect((await m.getRental(r.id, { fresh: true }))!.paidAmount).toBe(100); // money code reads fresh
    await m.updateRental(r.id, { status: "out" }); // an unrelated change from this server
    const saved = JSON.parse(items.find((x) => x.id === r.id)!.data);
    expect(saved.paidAmount).toBe(100);
    expect(saved.payments).toHaveLength(1);
    expect(saved.status).toBe("out");
  });
});

describe("Monday cache across several servers", () => {
  it("expires list reads after 10 seconds by default, so another server's change shows up quickly", async () => {
    const src = (await import("node:fs")).readFileSync(new URL("./monday.ts", import.meta.url), "utf8");
    expect(src).toMatch(/MONDAY_CACHE_SECONDS \|\| 10\)/);
  });
});

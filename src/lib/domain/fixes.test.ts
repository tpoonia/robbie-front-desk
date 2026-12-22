import { describe, it, expect } from "vitest";
import { outstandingFee, reminderToSend, normalizePhone } from "./rules";
import { triageByRules } from "./triage";
import { SHOP } from "./shop";
import type { Rental } from "./types";

const base: Rental = {
  id: "r1", customerName: "James Ortiz", phone: "+12125550142", email: "", items: "Tux",
  pickupDate: "2026-12-18", dueDate: "2026-12-22", status: "out", consent: true,
  squareCustomerId: "C", squareCardId: "K", cardLast4: "4242", remindersSent: [], lateFeeCharged: 0, createdAt: "",
};

describe("late fee freezes on return", () => {
  it("counts days only up to the return date", () => {
    const r = { ...base, status: "returned" as const, returnedDate: "2026-12-24" };
    expect(outstandingFee(r, "2027-01-05")).toMatchObject({ daysLate: 2, amount: 80, due: 80 });
  });
  it("is zero when returned on time, however long ago", () => {
    const r = { ...base, status: "returned" as const, returnedDate: "2026-12-22" };
    expect(outstandingFee(r, "2027-02-01").due).toBe(0);
  });
});

describe("older returns without a return date", () => {
  it("owe nothing extra", () => {
    expect(outstandingFee({ ...base, status: "returned" }, "2027-03-01").due).toBe(0);
  });
});

describe("overdue texts taper off and stop at the cap", () => {
  const out = (today: string) => reminderToSend(base, today);
  it("sends on days 1, 2, 3, 5, 7 and 10 late", () => {
    expect(out("2026-12-23")).toBe("overdue"); // 1
    expect(out("2026-12-24")).toBe("overdue"); // 2
    expect(out("2026-12-25")).toBe("overdue"); // 3
    expect(out("2026-12-26")).toBeNull(); // 4
    expect(out("2026-12-27")).toBe("overdue"); // 5
    expect(out("2026-12-29")).toBe("overdue"); // 7
    expect(out("2027-01-01")).toBe("overdue"); // 10
  });
  it("stops after the cap", () => {
    expect(out("2027-01-02")).toBeNull(); // 11
    expect(out("2027-01-20")).toBeNull();
  });
});

describe("AI flagging is less jumpy", () => {
  it("answers hours questions that mention a day", () => {
    expect(triageByRules("Are you open Saturday?", base, SHOP).kind).toBe("auto");
    expect(triageByRules("what time do you close tomorrow", base, SHOP).kind).toBe("auto");
  });
  it("still flags date changes and other people", () => {
    expect(triageByRules("Can I return it Saturday instead?", base, SHOP).kind).toBe("flag");
    expect(triageByRules("can I bring it back tomorrow", base, SHOP).kind).toBe("flag");
    expect(triageByRules("my brother will drop it off", base, SHOP).kind).toBe("flag");
    expect(triageByRules("can I keep it until monday", base, SHOP).kind).toBe("flag");
  });
});

describe("normalizePhone", () => {
  it("turns US numbers into +1 format", () => {
    expect(normalizePhone("(212) 555-0142")).toBe("+12125550142");
    expect(normalizePhone("1 212 555 0142")).toBe("+12125550142");
  });
  it("keeps international numbers that start with +", () => {
    expect(normalizePhone("+44 20 7946 0958")).toBe("+442079460958");
    expect(normalizePhone("+91 98765 43210")).toBe("+919876543210");
  });
  it("rejects junk", () => {
    expect(normalizePhone("12345")).toBeNull();
    expect(normalizePhone("+1")).toBeNull();
  });
});

import { outstandingFee as _of } from "./rules";
describe("late fees only after pickup", () => {
  const base = { id: "z", customerName: "", phone: "", email: "", items: "", pickupDate: "2026-12-01", dueDate: "2026-12-05", consent: true, squareCustomerId: "", squareCardId: "", cardLast4: "", remindersSent: [], lateFeeCharged: 0, createdAt: "" };
  it("charges nothing for a booking that was never picked up", () => {
    expect(_of({ ...base, status: "reserved" } as never, "2026-12-09").due).toBe(0);
    expect(_of({ ...base, status: "ready" } as never, "2026-12-09").due).toBe(0);
  });
  it("still charges a rental that is out past its due date", () => {
    expect(_of({ ...base, status: "out" } as never, "2026-12-07").due).toBe(80);
  });
});

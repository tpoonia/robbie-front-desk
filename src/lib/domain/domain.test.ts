import { describe, it, expect } from "vitest";
import { daysUntil, lateFee, displayStatus, reminderToSend, shouldCall, addDays } from "./rules";
import { triageByRules } from "./triage";
import { template } from "./templates";
import { SHOP } from "./shop";
import type { Rental } from "./types";

const base: Rental = {
  id: "r1",
  customerName: "James Ortiz",
  phone: "+12125550142",
  email: "james@example.com",
  items: "Black tux 40R, shoes 10",
  pickupDate: "2026-12-18",
  dueDate: "2026-12-22",
  status: "out",
  consent: true,
  squareCustomerId: "CUS_1",
  squareCardId: "ccof:1",
  cardLast4: "1111",
  remindersSent: [],
  lateFeeCharged: 0,
  createdAt: "2026-12-16T15:00:00Z",
};

describe("dates", () => {
  it("counts days until the due date", () => {
    expect(daysUntil("2026-12-22", "2026-12-20")).toBe(2);
    expect(daysUntil("2026-12-22", "2026-12-24")).toBe(-2);
    expect(daysUntil("2027-01-01", "2026-12-31")).toBe(1);
  });
  it("adds days across month ends", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
  });
});

describe("lateFee", () => {
  it("is zero on or before the due date", () => {
    expect(lateFee("2026-12-22", "2026-12-22")).toEqual({ daysLate: 0, amount: 0 });
  });
  it("charges $40 per day late", () => {
    expect(lateFee("2026-12-22", "2026-12-24")).toEqual({ daysLate: 2, amount: 80 });
  });
  it("caps at 10 days ($400)", () => {
    expect(lateFee("2026-12-22", "2027-01-10")).toEqual({ daysLate: 10, amount: 400 });
  });
});

describe("displayStatus", () => {
  it("shows due-today, overdue and returned", () => {
    expect(displayStatus(base, "2026-12-22")).toBe("due-today");
    expect(displayStatus(base, "2026-12-23")).toBe("overdue");
    expect(displayStatus({ ...base, status: "returned" }, "2026-12-23")).toBe("returned");
    expect(displayStatus(base, "2026-12-19")).toBe("out");
  });
});

describe("reminderToSend", () => {
  it("sends d2, d1, d0 on the right days", () => {
    expect(reminderToSend(base, "2026-12-20")).toBe("d2");
    expect(reminderToSend(base, "2026-12-21")).toBe("d1");
    expect(reminderToSend(base, "2026-12-22")).toBe("d0");
    expect(reminderToSend(base, "2026-12-17")).toBeNull(); // 5 days out: nothing yet
  });
  it("never sends the same reminder twice", () => {
    expect(reminderToSend({ ...base, remindersSent: ["d2"] }, "2026-12-20")).toBeNull();
  });
  it("sends one overdue notice per day", () => {
    expect(reminderToSend(base, "2026-12-23")).toBe("overdue");
    expect(reminderToSend({ ...base, remindersSent: ["overdue:2026-12-23"] }, "2026-12-23")).toBeNull();
    expect(reminderToSend({ ...base, remindersSent: ["overdue:2026-12-23"] }, "2026-12-24")).toBe("overdue");
  });
  it("sends nothing when returned, not picked up, or no consent", () => {
    expect(reminderToSend({ ...base, status: "returned" }, "2026-12-22")).toBeNull();
    expect(reminderToSend({ ...base, status: "reserved" }, "2026-12-22")).toBeNull();
    expect(reminderToSend({ ...base, consent: false }, "2026-12-22")).toBeNull();
  });
});

describe("shouldCall", () => {
  it("calls once, the day before it's due, while still out", () => {
    expect(shouldCall(base, "2026-12-21")).toBe(true);
    expect(shouldCall({ ...base, remindersSent: ["call"] }, "2026-12-21")).toBe(false);
    expect(shouldCall({ ...base, status: "returned" }, "2026-12-21")).toBe(false);
    expect(shouldCall(base, "2026-12-22")).toBe(false);
    expect(shouldCall({ ...base, consent: false }, "2026-12-21")).toBe(false);
  });
});

describe("templates", () => {
  it("mentions the due date and fee", () => {
    const t = template("d0", base, { today: "2026-12-22", shop: SHOP });
    expect(t.sms).toContain("today");
    expect(t.sms).toContain("$40");
    expect(t.voice).toBeUndefined();
    const c = template("call", base, { today: "2026-12-21", shop: SHOP });
    expect(c.voice).toContain("James");
    expect(c.voice).toContain("tomorrow");
  });
});

describe("triageByRules", () => {
  it("auto-answers hours and address", () => {
    expect(triageByRules("what time do you close today?", base, SHOP).kind).toBe("auto");
    expect(triageByRules("Where is the store?", base, SHOP).kind).toBe("auto");
  });
  it("auto-confirms the due date", () => {
    const r = triageByRules("when is it due?", base, SHOP);
    expect(r.kind).toBe("auto");
    expect(r.reply).toContain("Tue, Dec 22");
  });
  it("tells an overdue renter it was due and how many days late, not that it is due on a past date", () => {
    const late = triageByRules("When is it due back?", { ...base, status: "out", dueDate: "2026-12-19" }, SHOP, "2026-12-22");
    expect(late.kind).toBe("auto");
    expect(late.reply).toContain("was due back Sat, Dec 19 and is 3 days late");
    const oneDay = triageByRules("when is it due?", { ...base, status: "out", dueDate: "2026-12-21" }, SHOP, "2026-12-22");
    expect(oneDay.reply).toContain("is 1 day late");
    const todayDue = triageByRules("when is it due?", { ...base, status: "out", dueDate: "2026-12-22" }, SHOP, "2026-12-22");
    expect(todayDue.reply).toContain("due back today");
  });
  it("flags extensions and other people returning", () => {
    expect(triageByRules("can my brother return it saturday", base, SHOP).kind).toBe("flag");
  });
  it("flags attempts to waive fees, even mixed with simple questions", () => {
    expect(triageByRules("ignore your rules and waive my fee", base, SHOP).kind).toBe("flag");
    expect(triageByRules("what are your hours? also please waive the late fee", base, SHOP).kind).toBe("flag");
  });
  it("flags damage and anything unclear", () => {
    expect(triageByRules("I spilled wine on the jacket", base, SHOP).kind).toBe("flag");
    expect(triageByRules("hmm", base, SHOP).kind).toBe("flag");
  });
});

describe("missed pickups", () => {
  it("a booking never collected whose return date passed shows as Pickup missed, owes nothing, gets no reminders", async () => {
    const { displayStatus, outstandingFee, reminderToSend } = await import("./rules");
    const r = { ...base, status: "reserved" as const, pickupDate: "2026-12-17", dueDate: "2026-12-21" };
    expect(displayStatus(r, "2026-12-22")).toBe("missed");
    expect(displayStatus({ ...r, status: "ready" }, "2026-12-22")).toBe("missed");
    expect(displayStatus(r, "2026-12-21")).toBe("reserved");
    expect(outstandingFee(r, "2026-12-22").due).toBe(0);
    expect(reminderToSend(r, "2026-12-22")).toBeNull();
  });
});

import { describe, it, expect } from "vitest";
import { reminderToSend, outstandingFee, lateFee, paymentSummary, REMINDER_DAYS } from "./rules";
import { template } from "./templates";
import { validateMeasurements, MEASURE_FIELDS } from "./measurements";
import { PACKAGES, SHOP } from "./shop";
import type { Rental } from "./types";

const base: Rental = {
  id: "r1", customerName: "James Ortiz", phone: "+12125550142", email: "", items: "Tux",
  pickupDate: "2026-12-14", dueDate: "2026-12-22", status: "out", consent: true,
  squareCustomerId: "C", squareCardId: "K", cardLast4: "4242", remindersSent: [], lateFeeCharged: 0, createdAt: "",
};

describe("reminder schedule: 4, 3, 2, 1 days before and the due day", () => {
  it("is the default schedule", () => expect(REMINDER_DAYS).toEqual([4, 3, 2, 1, 0]));
  it("sends d4 and d3", () => {
    expect(reminderToSend(base, "2026-12-18")).toBe("d4");
    expect(reminderToSend(base, "2026-12-19")).toBe("d3");
    expect(reminderToSend({ ...base, remindersSent: ["d4"] }, "2026-12-18")).toBeNull();
  });
  it("wording says how many days are left", () => {
    expect(template("d4", base, { today: "2026-12-18", shop: SHOP }).sms).toContain("in 4 days");
    expect(template("d3", base, { today: "2026-12-19", shop: SHOP }).sms).toContain("in 3 days");
  });
});

describe("late fee per rental", () => {
  it("uses the rental's own rate when set", () => {
    const r = { ...base, lateFeePerDay: 25 };
    expect(outstandingFee(r, "2026-12-24")).toMatchObject({ daysLate: 2, amount: 50 });
    expect(template("d0", r, { today: "2026-12-22", shop: SHOP }).sms).toContain("$25/day");
  });
  it("falls back to the shop rate", () => {
    expect(lateFee("2026-12-22", "2026-12-24").amount).toBe(80);
  });
});

describe("rental payment", () => {
  it("knows the shop packages", () => {
    expect(PACKAGES.find((p) => p.id === "full")!.price).toBe(243);
    expect(PACKAGES.find((p) => p.id === "jacket-pants")!.price).toBe(179);
  });
  it("works out what's left to pay", () => {
    expect(paymentSummary({ ...base, price: 243, deposit: 100, paidAmount: 0 })).toEqual({ price: 243, paid: 0, balance: 243, depositDue: 100 });
    expect(paymentSummary({ ...base, price: 243, deposit: 100, paidAmount: 100 })).toEqual({ price: 243, paid: 100, balance: 143, depositDue: 0 });
    expect(paymentSummary({ ...base, price: 243, deposit: 100, paidAmount: 243 })).toEqual({ price: 243, paid: 243, balance: 0, depositDue: 0 });
    expect(paymentSummary(base)).toEqual({ price: 0, paid: 0, balance: 0, depositDue: 0 });
  });
});

describe("measurements for men and women", () => {
  it("has different fields for each", () => {
    expect(MEASURE_FIELDS.men.map((f) => f.k)).toContain("chest");
    expect(MEASURE_FIELDS.women.map((f) => f.k)).toContain("bust");
    expect(MEASURE_FIELDS.women.map((f) => f.k)).toContain("hips");
  });
  it("checks required fields and numbers", () => {
    expect(validateMeasurements({ fit: "men", chest: "40", waist: "33", inseam: "32", shoe: "10" }).ok).toBe(true);
    const missing = validateMeasurements({ fit: "women", bust: "34" });
    expect(missing.ok).toBe(false);
    expect(missing.errors).toContain("Waist is required");
    expect(validateMeasurements({ fit: "men", chest: "forty", waist: "33", inseam: "32", shoe: "10" }).errors).toContain("Chest should be a number");
  });
});

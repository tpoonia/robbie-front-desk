import { describe, it, expect } from "vitest";
import { smsSegments, smsText } from "./sms";
import { template } from "./templates";
import { triageByRules } from "./triage";
import { SHOP } from "./shop";
import type { Rental } from "./types";

const r = {
  id: "r1", customerName: "Christopher Montgomery", phone: "+12125550101", email: "", items: "Black Sterling 471",
  pickupDate: "2026-12-22", dueDate: "2026-12-26", status: "out", consent: true, remindersSent: [], lateFeeCharged: 0,
  createdAt: "", squareCustomerId: "", squareCardId: "", cardLast4: "", lateFeePerDay: 40,
} as unknown as Rental;

describe("texts cost one segment each", () => {
  it("swaps dashes and curly quotes so a text stays plain (160 per segment, not 67)", () => {
    expect(smsText("Thanks — Robbie’s “best” … Mon–Fri")).toBe(`Thanks - Robbie's "best" ... Mon-Fri`);
    expect(smsSegments("x — y").unicode).toBe(true);
    expect(smsSegments(smsText("x — y")).unicode).toBe(false);
  });

  it("every reminder fits in one plain text, even for a long first name and the 10-day fee", () => {
    const cases: [Parameters<typeof template>[0], Rental, string][] = [
      ["ready", r, "2026-12-22"], ["d4", r, "2026-12-22"], ["d3", r, "2026-12-23"], ["d2", r, "2026-12-24"],
      ["d1", r, "2026-12-25"], ["d0", r, "2026-12-26"], ["overdue", r, "2027-01-05"], ["thanks", r, "2026-12-26"],
    ];
    for (const [key, rental, today] of cases) {
      const sms = template(key, rental, { today, shop: SHOP }).sms;
      const seg = smsSegments(sms);
      expect({ key, unicode: seg.unicode, segments: seg.segments }).toEqual({ key, unicode: false, segments: 1 });
    }
  });

  it("due-today text gives that day's closing time", () => {
    expect(template("d0", { ...r, dueDate: "2026-12-26" }, { today: "2026-12-26", shop: SHOP }).sms).toContain("open until 6:30pm"); // Saturday
    expect(template("d0", { ...r, dueDate: "2026-12-27" }, { today: "2026-12-27", shop: SHOP }).sms).toContain("open until 6pm"); // Sunday
    expect(template("d0", { ...r, dueDate: "2026-12-28" }, { today: "2026-12-28", shop: SHOP }).sms).toContain("open until 7pm"); // Monday
  });

  it("AI auto-replies are one plain text once cleaned for sending", () => {
    for (const q of ["What are your hours?", "Where are you?", "When is it due?", "How much is the late fee?", "thanks"]) {
      const reply = smsText(triageByRules(q, r, SHOP, "2026-12-29").reply);
      expect(smsSegments(reply).segments).toBe(1);
    }
  });
});

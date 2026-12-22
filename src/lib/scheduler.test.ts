import { describe, expect, it } from "vitest";
import { jobsDue } from "./scheduler";

describe("automatic reminders and calls", () => {
  const day = "2026-12-19";
  it("does nothing before 10am New York time", () => {
    expect(jobsDue(9, day, {})).toEqual([]);
  });
  it("sends reminders once from 10am, calls once from 3pm", () => {
    expect(jobsDue(10, day, {})).toEqual(["reminders"]);
    expect(jobsDue(11, day, { reminders: day })).toEqual([]);
    expect(jobsDue(15, day, { reminders: day })).toEqual(["calls"]);
    expect(jobsDue(16, day, { reminders: day, calls: day })).toEqual([]);
  });
  it("catches up when the Mac was off at 10am", () => {
    expect(jobsDue(14, day, { reminders: "2026-12-18", calls: "2026-12-18" })).toEqual(["reminders"]);
    expect(jobsDue(17, day, { reminders: "2026-12-18" })).toEqual(["reminders", "calls"]);
  });
  it("doesn't phone people late at night", () => {
    expect(jobsDue(20, day, { reminders: day })).toEqual([]);
    expect(jobsDue(20, day, {})).toEqual(["reminders"]);
  });
});

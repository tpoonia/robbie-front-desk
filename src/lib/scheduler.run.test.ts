import { describe, expect, it, vi, beforeEach } from "vitest";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "robbie-sched-"));
let hour = 11;
vi.mock("@/lib/services/clock", async (orig) => ({ ...(await orig<typeof import("@/lib/services/clock")>()), nyHourNow: () => hour }));

const { getStore } = await import("@/lib/services/store");
const { tick } = await import("./scheduler");
const { nyToday } = await import("@/lib/domain/rules");

describe("the automatic schedule, end to end", () => {
  beforeEach(async () => { await getStore().reset(); await getStore().setSettings({ demoToday: undefined, scheduler: {} }); });

  it("sends today's reminders once, then calls at 3pm once", async () => {
    hour = 11;
    expect(await tick()).toEqual(["reminders"]);
    const after = (await getStore().listMessages()).length;
    expect(after).toBeGreaterThan(0);
    expect(await tick()).toEqual([]);
    expect((await getStore().listMessages()).length).toBe(after);
    hour = 15;
    expect(await tick()).toEqual(["calls"]);
    expect((await getStore().getSettings()).scheduler).toEqual({ reminders: nyToday(), calls: nyToday() });
  });

  it("stays off while the demo date is in use", async () => {
    await getStore().setSettings({ demoToday: "2030-01-01" });
    hour = 11;
    expect(await tick()).toEqual([]);
  });
});

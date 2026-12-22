/**
 * Runs the daily reminders (10am) and day-before calls (3pm) by themselves while the app is
 * running on a computer. Online, Vercel's schedule (vercel.json) does this instead.
 */
export type Job = "reminders" | "calls";

const REMINDERS_FROM = 10;
const CALLS_FROM = 15;
const CALLS_UNTIL = 19; // no automated calls in the evening; tomorrow's run covers it

/** Which jobs should run now, given the New York hour, today's date and when each last ran. */
export function jobsDue(nyHour: number, today: string, last: { reminders?: string; calls?: string }): Job[] {
  const due: Job[] = [];
  if (nyHour >= REMINDERS_FROM && last.reminders !== today) due.push("reminders");
  if (nyHour >= CALLS_FROM && nyHour < CALLS_UNTIL && last.calls !== today) due.push("calls");
  return due;
}

let running = false;

/** One check. Skipped while someone is using the demo clock, so a pretend date never triggers real sends. */
export async function tick(): Promise<Job[]> {
  if (running) return [];
  running = true;
  try {
    const [{ getStore }, { nyHourNow }, { nyToday }, ops] = await Promise.all([
      import("@/lib/services/store"), import("@/lib/services/clock"), import("@/lib/domain/rules"), import("@/lib/ops"),
    ]);
    const store = getStore();
    const settings = await store.getSettings();
    if (settings.demoToday) return [];
    const day = nyToday();
    const due = jobsDue(nyHourNow(), day, settings.scheduler ?? {});
    for (const job of due) {
      // Mark first: if a run fails halfway, it isn't retried every minute (each rental also remembers
      // what it was sent, so a later manual run can't double-send).
      await store.setSettings({ scheduler: { ...(await store.getSettings()).scheduler, [job]: day } });
      const res = job === "reminders" ? await ops.runReminders(day) : await ops.runCalls(day);
      console.log(`[scheduler] ${job} for ${day}:`, JSON.stringify(res).slice(0, 300));
    }
    return due;
  } catch (e) {
    console.error("[scheduler] failed:", (e as Error).message);
    return [];
  } finally {
    running = false;
  }
}

/** Start checking once a minute (once per server process). */
export function startScheduler() {
  const g = globalThis as unknown as { __rfdScheduler?: ReturnType<typeof setInterval> };
  if (g.__rfdScheduler) return;
  g.__rfdScheduler = setInterval(() => void tick(), 60_000);
  setTimeout(() => void tick(), 15_000);
  console.log("[scheduler] on: reminders from 10am, calls 3pm to 7pm, New York time");
}

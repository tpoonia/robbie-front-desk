import { demoClockEnabled } from "./config";
import { getStore } from "./store";

const TZ = "America/New_York";

function nyParts(ms: number) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
      .formatToParts(new Date(ms))
      .map((x) => [x.type, x.value]),
  );
  return { y: +p.year, mo: +p.month, d: +p.day, h: +p.hour, mi: +p.minute, s: +p.second };
}

/** The UTC instant for a New York wall-clock time (handles summer/winter time). */
export function nyIso(date: string, hour: number, minute = 0, second = 0): string {
  const [y, mo, d] = date.split("-").map(Number);
  const wall = Date.UTC(y, mo - 1, d, hour, minute, second);
  let guess = wall;
  for (let i = 0; i < 2; i++) {
    const p = nyParts(guess);
    const seen = Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi, p.s);
    guess += wall - seen;
  }
  return new Date(guess).toISOString();
}

export const nyHourNow = () => nyParts(Date.now()).h;

/** "Now" for message timestamps: today's real time of day, on the demo date when the demo clock is set. */
export async function stamp(): Promise<string> {
  if (demoClockEnabled()) {
    const { demoToday } = await getStore().getSettings();
    if (demoToday) {
      const p = nyParts(Date.now());
      return nyIso(demoToday, p.h, p.mi, p.s);
    }
  }
  return new Date().toISOString();
}

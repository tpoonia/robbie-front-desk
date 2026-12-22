import { cookies, headers } from "next/headers";
import { runReminders } from "@/lib/ops";
import { cronAuthorized, SESSION_COOKIE, validSession } from "@/lib/server/auth";
import { nyHourNow } from "@/lib/services/clock";
import { handle, ok } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/**
 * Vercel calls this at two UTC hours (see vercel.json) because New York switches
 * between winter and summer time. Only the call that lands at 10:00 New York time runs.
 * A signed-in staff member (the demo buttons) can run it any time.
 */
async function run(req: Request) {
  const h = await headers();
  const signedIn = await validSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!signedIn && !cronAuthorized(h.get("authorization"))) return ok({ error: "Not allowed" }, 401);
  const want = new URL(req.url).searchParams.get("nyHour");
  if (!signedIn && want && Number(want) !== nyHourNow()) return ok({ skipped: true, reason: `Not ${want}:00 in New York` });
  return handle(() => runReminders());
}
export const GET = run;
export const POST = run;

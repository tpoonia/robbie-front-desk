import { cookies, headers } from "next/headers";
import { runCalls } from "@/lib/ops";
import { cronAuthorized, SESSION_COOKIE, validSession } from "@/lib/server/auth";
import { handle, ok } from "@/lib/server/http";

export const dynamic = "force-dynamic";

async function run() {
  const h = await headers();
  const signedIn = await validSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!signedIn && !cronAuthorized(h.get("authorization"))) return ok({ error: "Not allowed" }, 401);
  return handle(() => runCalls());
}
export const GET = run;
export const POST = run;

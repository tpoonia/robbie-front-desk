import { NextResponse } from "next/server";
import { ZodError } from "zod";

export function ok(data: unknown, init?: number) {
  return NextResponse.json(data, { status: init ?? 200 });
}

export async function handle(fn: () => Promise<unknown>) {
  try {
    return ok(await fn());
  } catch (e) {
    if (e instanceof ZodError) return ok({ error: friendlyIssues(e) }, 400);
    const msg = (e as Error).message || "Something went wrong";
    const status = /not found/i.test(msg) ? 404 : /out of stock/i.test(msg) ? 409 : /no late fee|nothing to charge|nothing to refund|nothing left|no deposit|no saved card|invalid|unknown style|authoriz|refund|declined|another charge|already going through|test mode|can be cancelled|isn.t cancelled|out of stock/i.test(msg) ? 400 : 500;
    if (status === 500) console.error(e);
    return ok({ error: msg }, status);
  }
}

/** "weddingDate: Invalid string: must match pattern …" becomes "Wedding date isn't valid." */
export function friendlyIssues(e: ZodError): string {
  const seen = new Set<string>();
  const lines: string[] = [];
  for (const i of e.issues) {
    const key = String(i.path.at(-1) ?? "");
    if (seen.has(key)) continue;
    seen.add(key);
    const label = key ? key.replace(/([a-z])([A-Z])/g, (_m, a: string, b: string) => `${a} ${b.toLowerCase()}`).replace(/^./, (c) => c.toUpperCase()).replace(/ id$/, "") : "Request";
    const what =
      i.code === "too_small" ? ((i as { minimum?: number | bigint }).minimum ?? 0) <= 1 ? "is required" : "is too short"
      : i.code === "too_big" ? "is too long"
      : i.code === "invalid_type" ? "is missing or the wrong type"
      : /email/i.test(i.message) ? "isn't a valid email"
      : "isn't valid";
    lines.push(`${label.trim()} ${what}.`);
  }
  return lines.join(" ");
}

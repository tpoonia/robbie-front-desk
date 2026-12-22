import { NextResponse } from "next/server";
import { ZodError } from "zod";

export function ok(data: unknown, init?: number) {
  return NextResponse.json(data, { status: init ?? 200 });
}

export async function handle(fn: () => Promise<unknown>) {
  try {
    return ok(await fn());
  } catch (e) {
    if (e instanceof ZodError) return ok({ error: e.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") }, 400);
    const msg = (e as Error).message || "Something went wrong";
    const status = /not found/i.test(msg) ? 404 : /out of stock/i.test(msg) ? 409 : /no late fee|nothing to charge|nothing to refund|nothing left|no deposit|no saved card|invalid|unknown style|authoriz|refund|declined|another charge|already going through/i.test(msg) ? 400 : 500;
    if (status === 500) console.error(e);
    return ok({ error: msg }, status);
  }
}

import { getStore } from "@/lib/services/store";
import { saveMeasurements } from "@/lib/ops";
import { handle } from "@/lib/server/http";
import type { Measurements } from "@/lib/domain/types";

/** Public: a groomsman or bridesmaid submits measurements with their private link. */
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  return handle(async () => {
    const { token } = await params;
    const r = await getStore().findRentalByToken(token);
    if (!r) throw new Error("This link isn't valid. Please ask the shop for a new one. (not found)");
    const body = (await req.json()) as Record<string, unknown>;
    const m = Object.fromEntries(Object.entries(body).filter(([, v]) => typeof v === "string").map(([k, v]) => [k, String(v).slice(0, 400)])) as Measurements;
    await saveMeasurements(r.id, m, "online");
    return { ok: true };
  });
}

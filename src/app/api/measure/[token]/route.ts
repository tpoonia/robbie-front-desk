import { z } from "zod";
import { getStore } from "@/lib/services/store";
import { logMessage } from "@/lib/services/messaging";
import { handle } from "@/lib/server/http";

const m = z.string().trim().max(20).optional();
const Body = z.object({
  chest: z.string().trim().min(1, "Chest is required").max(20), waist: z.string().trim().min(1, "Waist is required").max(20),
  inseam: z.string().trim().min(1, "Inseam is required").max(20), sleeve: m, neck: m, shoe: z.string().trim().min(1, "Shoe size is required").max(20),
  height: m, weight: m, notes: z.string().trim().max(400).optional(),
});

/** Public: an out-of-town groomsman submits measurements with his private link. */
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  return handle(async () => {
    const { token } = await params;
    const r = await getStore().findRentalByToken(token);
    if (!r) throw new Error("This link isn't valid. Please ask the shop for a new one. (not found)");
    const b = Body.parse(await req.json());
    await getStore().updateRental(r.id, { measurements: { ...b, submittedAt: new Date().toISOString() } });
    await logMessage({ rentalId: r.id, channel: "note", direction: "in", body: "Measurements submitted online.", status: "handled" });
    return { ok: true };
  });
}

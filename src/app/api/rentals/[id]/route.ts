import { z } from "zod";
import { getStore } from "@/lib/services/store";
import { markPickedUp, markReady, markReturned, saveMeasurements, today, undoReturn, cancelRental, restoreRental } from "@/lib/ops";
import type { Measurements } from "@/lib/domain/types";
import { rentalView } from "@/lib/server/views";
import { handle } from "@/lib/server/http";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export async function GET(_: Request, { params }: Ctx) {
  return handle(async () => {
    const { id } = await params;
    const r = await getStore().getRental(id);
    if (!r) throw new Error("Rental not found");
    return { rental: rentalView(r, await today()), messages: await getStore().listMessages(id) };
  });
}

const Action = z.discriminatedUnion("action", [
  z.object({ action: z.enum(["ready", "pickup", "return", "undo-return", "undo-cancel"]) }),
  z.object({ action: z.literal("cancel"), reason: z.string().trim().max(120).optional() }),
  z.object({ action: z.literal("measurements"), measurements: z.record(z.string(), z.string().max(400)) }),
]);

export async function PATCH(req: Request, { params }: Ctx) {
  return handle(async () => {
    const { id } = await params;
    const body = Action.parse(await req.json());
    if (body.action === "measurements") return { rental: rentalView(await saveMeasurements(id, body.measurements as Measurements), await today()) };
    if (body.action === "cancel") return { rental: rentalView(await cancelRental(id, body.reason), await today()) };
    if (body.action === "undo-cancel") return { rental: rentalView(await restoreRental(id), await today()) };
    const action = body.action;
    const r = action === "ready" ? await markReady(id) : action === "pickup" ? await markPickedUp(id) : action === "undo-return" ? await undoReturn(id) : await markReturned(id);
    return { rental: rentalView(r, await today()) };
  });
}

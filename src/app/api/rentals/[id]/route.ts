import { z } from "zod";
import { getStore } from "@/lib/services/store";
import { markPickedUp, markReady, markReturned, today } from "@/lib/ops";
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

const Action = z.object({ action: z.enum(["ready", "pickup", "return"]) });

export async function PATCH(req: Request, { params }: Ctx) {
  return handle(async () => {
    const { id } = await params;
    const { action } = Action.parse(await req.json());
    const r = action === "ready" ? await markReady(id) : action === "pickup" ? await markPickedUp(id) : await markReturned(id);
    return { rental: rentalView(r, await today()) };
  });
}

import { z } from "zod";
import { chargeRental, today } from "@/lib/ops";
import { rentalView } from "@/lib/server/views";
import { handle } from "@/lib/server/http";

const Body = z.object({ kind: z.enum(["deposit", "balance"]) });

/** Charge the rental deposit or the remaining balance to the card on file. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const { id } = await params;
    const { kind } = Body.parse(await req.json());
    const res = await chargeRental(id, kind);
    return { ...res, rental: rentalView(res.rental, await today()) };
  });
}

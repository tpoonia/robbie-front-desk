import { z } from "zod";
import { replaceCard, today } from "@/lib/ops";
import { rentalView } from "@/lib/server/views";
import { handle } from "@/lib/server/http";

const Body = z.object({
  cardToken: z.string().min(5).max(500),
  cardAuthorized: z.boolean().refine((v) => v, "The customer must authorize charges to the card"),
  demoLast4: z.string().regex(/^\d{4}$/).optional(),
  demoBrand: z.string().max(20).optional(),
});

/** Save a new card on the rental (e.g. after the old one was declined). */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const { id } = await params;
    const r = await replaceCard(id, Body.parse(await req.json()));
    return { rental: rentalView(r, await today()) };
  });
}

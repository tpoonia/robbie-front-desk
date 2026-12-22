import { z } from "zod";
import { refundPayment, today } from "@/lib/ops";
import { rentalView } from "@/lib/server/views";
import { handle } from "@/lib/server/http";

const Body = z.object({
  paymentId: z.string().min(3).max(200),
  amount: z.number().positive().max(20000),
  reason: z.string().trim().min(3, "Say why you're refunding").max(190),
});

/** Refund part or all of one card payment on this rental. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const { id } = await params;
    const { paymentId, amount, reason } = Body.parse(await req.json());
    const res = await refundPayment(id, paymentId, amount, reason);
    return { ...res, rental: rentalView(res.rental, await today()) };
  });
}

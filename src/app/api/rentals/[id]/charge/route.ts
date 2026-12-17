import { chargeLateFee, today } from "@/lib/ops";
import { rentalView } from "@/lib/server/views";
import { handle } from "@/lib/server/http";

export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const { id } = await params;
    const res = await chargeLateFee(id);
    return { ...res, rental: rentalView(res.rental, await today()) };
  });
}

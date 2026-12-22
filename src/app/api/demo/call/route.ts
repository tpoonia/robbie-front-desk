import { z } from "zod";
import { recordCallOutcome } from "@/lib/ops";
import { demoClockEnabled } from "@/lib/services/config";
import { handle, ok } from "@/lib/server/http";

const Body = z.object({ rentalId: z.string().min(1), choice: z.enum(["1", "2", "none"]) });

/** Demo only: act as the customer answering the reminder call. */
export async function POST(req: Request) {
  if (!demoClockEnabled()) return ok({ error: "Demo tools are off" }, 403);
  return handle(async () => {
    const { rentalId, choice } = Body.parse(await req.json());
    const outcome = choice === "1" ? "confirmed" : choice === "2" ? "transferred" : "voicemail";
    return { rental: await recordCallOutcome(rentalId, outcome) };
  });
}

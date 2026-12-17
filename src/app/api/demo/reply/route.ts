import { z } from "zod";
import { handleInbound } from "@/lib/ops";
import { demoClockEnabled } from "@/lib/services/config";
import { handle, ok } from "@/lib/server/http";

const Body = z.object({ phone: z.string().min(7), body: z.string().trim().min(1).max(600) });

/** Demo only: pretend a customer texted the shop. */
export async function POST(req: Request) {
  if (!demoClockEnabled()) return ok({ error: "Demo tools are off" }, 403);
  return handle(async () => {
    const { phone, body } = Body.parse(await req.json());
    return { message: await handleInbound(phone, body) };
  });
}

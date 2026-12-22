import { getStore } from "@/lib/services/store";
import { recordCallOutcome } from "@/lib/ops";
import { twilioRequest, xml } from "../twilio";

export const dynamic = "force-dynamic";

/** Twilio reports how the call ended; we only care when nobody picked up. */
export async function POST(req: Request) {
  const { ok, params, url } = await twilioRequest(req);
  if (!ok) return xml("<Response/>", 403);
  const id = url.searchParams.get("r") ?? "";
  const r = await getStore().getRental(id);
  if (r?.callOutcome === "ringing" && ["no-answer", "busy", "failed", "canceled"].includes(params.CallStatus ?? "")) await recordCallOutcome(id, "no-answer");
  return xml("<Response/>");
}

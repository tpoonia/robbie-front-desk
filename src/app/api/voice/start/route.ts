import { getStore } from "@/lib/services/store";
import { SHOP } from "@/lib/domain/shop";
import { template } from "@/lib/domain/templates";
import { startTwiml } from "@/lib/services/voice";
import { recordCallOutcome, today } from "@/lib/ops";
import { menuUrl, twilioRequest, xml } from "../twilio";

export const dynamic = "force-dynamic";

/** Twilio asks what to say when the call connects. */
export async function POST(req: Request) {
  const { ok, params, url } = await twilioRequest(req);
  if (!ok) return xml("<Response/>", 403);
  const id = url.searchParams.get("r") ?? "";
  const r = await getStore().getRental(id);
  if (!r) return xml("<Response><Hangup/></Response>");
  const script = template("call", r, { today: await today(), shop: SHOP }).voice!;
  if (/^(machine|fax)/.test(params.AnsweredBy ?? "")) await recordCallOutcome(id, "voicemail");
  return xml(startTwiml(params.AnsweredBy, script, menuUrl(id)));
}

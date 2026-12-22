import { SHOP } from "@/lib/domain/shop";
import { menuTwiml, parseChoice } from "@/lib/services/voice";
import { recordCallOutcome } from "@/lib/ops";
import { menuUrl, twilioRequest, xml } from "../twilio";

export const dynamic = "force-dynamic";

/** The customer pressed a key or said something. */
export async function POST(req: Request) {
  const { ok, params, url } = await twilioRequest(req);
  if (!ok) return xml("<Response/>", 403);
  const id = url.searchParams.get("r") ?? "";
  const choice = parseChoice(params.Digits, params.SpeechResult);
  if (choice === "confirm") await recordCallOutcome(id, "confirmed").catch(() => {});
  if (choice === "transfer") await recordCallOutcome(id, "transferred").catch(() => {});
  return xml(menuTwiml(choice, SHOP.transferPhone, menuUrl(id, true), url.searchParams.has("retry")));
}

import { handleInbound } from "@/lib/ops";
import { config } from "@/lib/services/config";
import { validTwilioSignature } from "@/lib/services/messaging";

export const dynamic = "force-dynamic";

const twiml = (status = 200) => new Response("<Response></Response>", { status, headers: { "Content-Type": "text/xml" } });

/** Twilio calls this when a customer texts the shop number. */
export async function POST(req: Request) {
  const form = await req.formData();
  const params = Object.fromEntries([...form.entries()].map(([k, v]) => [k, String(v)]));
  if (config.sms === "live") {
    const url = process.env.PUBLIC_URL ? `${process.env.PUBLIC_URL.replace(/\/$/, "")}/api/sms/inbound` : req.url;
    if (!validTwilioSignature(url, params, req.headers.get("x-twilio-signature"))) return twiml(403);
  }
  if (params.From && params.Body) await handleInbound(params.From, params.Body);
  return twiml();
}

import { validTwilioSignature } from "@/lib/services/messaging";
import { config } from "@/lib/services/config";

export const xml = (body: string, status = 200) => new Response(body, { status, headers: { "Content-Type": "text/xml" } });

/** Read Twilio's form post and check it really came from Twilio (live mode). */
export async function twilioRequest(req: Request): Promise<{ ok: boolean; params: Record<string, string>; url: URL }> {
  const url = new URL(req.url);
  const form = await req.formData();
  const params = Object.fromEntries([...form.entries()].map(([k, v]) => [k, String(v)]));
  if (config.sms !== "live") return { ok: true, params, url };
  const base = (process.env.PUBLIC_URL ?? "").replace(/\/$/, "");
  const full = base ? `${base}${url.pathname}${url.search}` : req.url;
  return { ok: validTwilioSignature(full, params, req.headers.get("x-twilio-signature")), params, url };
}

export const menuUrl = (rentalId: string, retry = false) => `${(process.env.PUBLIC_URL ?? "").replace(/\/$/, "")}/api/voice/menu?r=${encodeURIComponent(rentalId)}${retry ? "&retry=1" : ""}`;

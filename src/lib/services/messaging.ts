import { createHmac, timingSafeEqual } from "node:crypto";
import type { Message } from "@/lib/domain/types";
import { config, env } from "./config";
import { getStore } from "./store";
import { mondayNote } from "./monday";
import { stamp } from "./clock";
import { esc as xmlEsc } from "./voice";
import { smsText } from "@/lib/domain/sms";

const twilioAuth = () => "Basic " + Buffer.from(`${env("TWILIO_ACCOUNT_SID")}:${env("TWILIO_AUTH_TOKEN")}`).toString("base64");

async function twilio(path: string, form: Record<string, string>) {
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${env("TWILIO_ACCOUNT_SID")}/${path}`, {
    method: "POST",
    headers: { Authorization: twilioAuth(), "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(form),
    cache: "no-store",
  });
  const json = (await res.json()) as { sid?: string; message?: string };
  if (!res.ok) throw new Error(`Twilio: ${json.message ?? res.statusText}`);
  return json;
}


async function log(m: Omit<Message, "id" | "at"> & { at?: string }) {
  let at = m.at;
  if (!at) {
    // Never stamp a new message before the latest one, so threads always read in order.
    at = await stamp();
    const last = (await getStore().listMessages(m.rentalId)).at(-1)?.at;
    if (last && last >= at) at = new Date(Date.parse(last) + 1000).toISOString();
  }
  const msg = await getStore().addMessage({ ...m, at });
  if (m.rentalId && config.store === "live" && m.channel !== "email" && process.env.MONDAY_POST_UPDATES !== "false") {
    const label = m.channel === "call" ? "Call" : m.channel === "note" ? "Note" : m.direction === "in" ? "Text received" : "Text sent";
    void mondayNote(m.rentalId, `${label}${m.status === "failed" ? " (FAILED)" : ""}: ${m.subject ? m.subject + " — " : ""}${m.body}`);
  }
  return msg;
}

export async function sendSms(opts: { to: string; body: string; rentalId?: string; key?: string; at?: string }) {
  // Plain characters only, so a text is billed as 1 segment, not 3 (see lib/domain/sms.ts).
  opts = { ...opts, body: smsText(opts.body) };
  try {
    if (config.sms === "live") await twilio("Messages.json", { To: opts.to, From: env("TWILIO_FROM"), Body: opts.body });
    return await log({ rentalId: opts.rentalId, channel: "sms", direction: "out", to: opts.to, body: opts.body, key: opts.key, at: opts.at, status: config.sms === "live" ? "sent" : "delivered" });
  } catch (e) {
    return await log({ rentalId: opts.rentalId, channel: "sms", direction: "out", to: opts.to, body: opts.body, key: opts.key, at: opts.at, status: "failed", error: (e as Error).message });
  }
}

/**
 * Reminder call. With a public URL, Twilio fetches the two-way menu from /api/voice/start
 * (press 1 to confirm, 2 for the front desk) and tells us if nobody answered.
 * Without one (e.g. on a laptop), it plays the reminder as a one-way message.
 */
export async function placeCall(opts: { to: string; script: string; rentalId?: string; at?: string }) {
  try {
    if (config.sms === "live") {
      const base = env("PUBLIC_URL").replace(/\/$/, "");
      const q = `r=${encodeURIComponent(opts.rentalId ?? "")}`;
      const form: Record<string, string> = base
        ? { To: opts.to, From: env("TWILIO_FROM"), Url: `${base}/api/voice/start?${q}`, MachineDetection: "Enable", StatusCallback: `${base}/api/voice/status?${q}` }
        : { To: opts.to, From: env("TWILIO_FROM"), Twiml: `<Response><Say voice="Polly.Joanna">${xmlEsc(opts.script)} If you have questions, call us at 2 1 2, 9 0 4, 1 3 8 4. Thank you.</Say></Response>` };
      await twilio("Calls.json", form);
    }
    return await log({ rentalId: opts.rentalId, channel: "call", direction: "out", to: opts.to, key: "call", body: opts.script, at: opts.at, status: config.sms === "live" ? "sent" : "delivered" });
  } catch (e) {
    return await log({ rentalId: opts.rentalId, channel: "call", direction: "out", to: opts.to, key: "call", body: opts.script, at: opts.at, status: "failed", error: (e as Error).message });
  }
}

export async function sendEmail(opts: { to: string; subject: string; body: string; rentalId?: string; key?: string; at?: string }) {
  if (!opts.to) return null;
  try {
    if (config.email === "live") {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${env("RESEND_API_KEY")}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: env("EMAIL_FROM"), to: [opts.to], subject: opts.subject, text: opts.body }),
        cache: "no-store",
      });
      if (!res.ok) throw new Error(`Email: ${((await res.json()) as { message?: string }).message ?? res.statusText}`);
    }
    return await log({ rentalId: opts.rentalId, channel: "email", direction: "out", to: opts.to, subject: opts.subject, body: opts.body, key: opts.key, at: opts.at, status: config.email === "live" ? "sent" : "delivered" });
  } catch (e) {
    return await log({ rentalId: opts.rentalId, channel: "email", direction: "out", to: opts.to, subject: opts.subject, body: opts.body, key: opts.key, at: opts.at, status: "failed", error: (e as Error).message });
  }
}

export { log as logMessage };

/** Twilio webhook signature check (HMAC-SHA1 of URL + sorted params). */
export function validTwilioSignature(url: string, params: Record<string, string>, signature: string | null): boolean {
  if (!signature) return false;
  const data = url + Object.keys(params).sort().map((k) => k + params[k]).join("");
  const expected = createHmac("sha1", env("TWILIO_AUTH_TOKEN")).update(data).digest("base64");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}

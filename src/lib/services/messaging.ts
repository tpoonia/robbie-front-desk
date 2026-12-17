import { createHmac, timingSafeEqual } from "node:crypto";
import type { Message } from "@/lib/domain/types";
import { config, env } from "./config";
import { getStore } from "./store";
import { mondayNote } from "./monday";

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

const esc = (s: string) => s.replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[c]!);

async function log(m: Omit<Message, "id" | "at">) {
  const msg = await getStore().addMessage(m);
  if (m.rentalId && config.store === "live") {
    const label = m.channel === "call" ? "Call" : m.channel === "email" ? "Email" : m.direction === "in" ? "Text received" : "Text sent";
    void mondayNote(m.rentalId, `${label}${m.status === "failed" ? " (FAILED)" : ""}: ${m.subject ? m.subject + " — " : ""}${m.body}`);
  }
  return msg;
}

export async function sendSms(opts: { to: string; body: string; rentalId?: string; key?: string }) {
  try {
    if (config.sms === "live") await twilio("Messages.json", { To: opts.to, From: env("TWILIO_FROM"), Body: opts.body });
    return await log({ rentalId: opts.rentalId, channel: "sms", direction: "out", to: opts.to, body: opts.body, key: opts.key, status: config.sms === "live" ? "sent" : "delivered" });
  } catch (e) {
    return await log({ rentalId: opts.rentalId, channel: "sms", direction: "out", to: opts.to, body: opts.body, key: opts.key, status: "failed", error: (e as Error).message });
  }
}

export async function placeCall(opts: { to: string; script: string; rentalId?: string }) {
  try {
    if (config.sms === "live") {
      const twiml = `<Response><Say voice="Polly.Joanna">${esc(opts.script)}</Say><Pause length="1"/><Say voice="Polly.Joanna">${esc(opts.script)}</Say></Response>`;
      await twilio("Calls.json", { To: opts.to, From: env("TWILIO_FROM"), Twiml: twiml });
    }
    return await log({ rentalId: opts.rentalId, channel: "call", direction: "out", to: opts.to, key: "call", body: opts.script, status: config.sms === "live" ? "sent" : "delivered" });
  } catch (e) {
    return await log({ rentalId: opts.rentalId, channel: "call", direction: "out", to: opts.to, key: "call", body: opts.script, status: "failed", error: (e as Error).message });
  }
}

export async function sendEmail(opts: { to: string; subject: string; body: string; rentalId?: string; key?: string }) {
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
    return await log({ rentalId: opts.rentalId, channel: "email", direction: "out", to: opts.to, subject: opts.subject, body: opts.body, key: opts.key, status: config.email === "live" ? "sent" : "delivered" });
  } catch (e) {
    return await log({ rentalId: opts.rentalId, channel: "email", direction: "out", to: opts.to, subject: opts.subject, body: opts.body, key: opts.key, status: "failed", error: (e as Error).message });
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

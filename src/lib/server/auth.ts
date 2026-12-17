// Works in both the Edge (middleware) and Node runtimes via Web Crypto.
export const SESSION_COOKIE = "rfd_session";

export const staffPassword = () => process.env.STAFF_PASSWORD || "robbie-demo";
const secret = () => process.env.SESSION_SECRET || `dev-only-${staffPassword()}`;

async function hmac(data: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret()), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Session value: "<expiry ms>.<signature>" — 12 hour sessions. */
export async function makeSession(now = Date.now()): Promise<string> {
  const exp = String(now + 12 * 3600_000);
  return `${exp}.${await hmac(exp)}`;
}

export async function validSession(value: string | undefined, now = Date.now()): Promise<boolean> {
  if (!value) return false;
  const [exp, sig] = value.split(".");
  if (!exp || !sig || Number(exp) < now) return false;
  const expected = await hmac(exp);
  if (expected.length !== sig.length) return false;
  let diff = 0;
  for (let i = 0; i < sig.length; i++) diff |= expected.charCodeAt(i) ^ sig.charCodeAt(i);
  return diff === 0;
}

export const cronAuthorized = (header: string | null) => !!process.env.CRON_SECRET && header === `Bearer ${process.env.CRON_SECRET}`;

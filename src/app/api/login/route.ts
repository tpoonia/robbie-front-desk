import { NextResponse } from "next/server";
import { loginBlocked, makeSession, SESSION_COOKIE, staffPassword } from "@/lib/server/auth";
import { verifyTotp } from "@/lib/server/totp";

let lastStep = -1; // an authenticator code can only be used once

const attempts = new Map<string, { n: number; until: number }>();

export async function POST(req: Request) {
  const blocked = loginBlocked();
  if (blocked) return NextResponse.json({ error: blocked }, { status: 503 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const a = attempts.get(ip);
  if (a && a.until > Date.now()) return NextResponse.json({ error: "Too many tries. Wait a minute and try again." }, { status: 429 });
  const { password, code } = (await req.json().catch(() => ({}))) as { password?: string; code?: string };
  const secret = process.env.STAFF_TOTP_SECRET?.trim();
  const codeOk = () => {
    if (!secret) return true;
    const v = verifyTotp(secret, (code ?? "").replace(/\s/g, ""));
    if (!v.ok || v.step! <= lastStep) return false;
    lastStep = v.step!;
    return true;
  };
  if (password !== staffPassword() || !codeOk()) {
    const n = (a?.n ?? 0) + 1;
    attempts.set(ip, { n, until: n >= 5 ? Date.now() + 60_000 : 0 });
    return NextResponse.json({ error: secret ? "That password or code isn't right." : "That password isn't right." }, { status: 401 });
  }
  attempts.delete(ip);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, await makeSession(), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 12 * 3600 });
  return res;
}

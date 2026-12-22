import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, validSession } from "@/lib/server/auth";

const PUBLIC = [/^\/api\/voice\//, /^\/pitch/, /^\/photos\//, /^\/manifest\.webmanifest/, /^\/login/, /^\/api\/login/, /^\/api\/sms\/inbound/, /^\/api\/cron\//, /^\/m\//, /^\/api\/measure\//, /^\/status\//, /^\/_next\//, /^\/favicon/, /^\/icon/];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLIC.some((p) => p.test(pathname))) return NextResponse.next();
  if (await validSession(req.cookies.get(SESSION_COOKIE)?.value)) return NextResponse.next();
  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Please sign in" }, { status: 401 });
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = pathname === "/" ? "" : `?next=${encodeURIComponent(pathname)}`;
  return NextResponse.redirect(url);
}

export const config = { matcher: ["/((?!_next/static|_next/image|.*\\.(?:png|svg|ico|webmanifest)$).*)"] };

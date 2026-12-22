"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "motion/react";
import { Boxes, CalendarDays, Gem, Inbox, LayoutGrid, LogOut, Plus, Shirt } from "lucide-react";
import { cn } from "./ui";
import { DemoBar } from "./demo-bar";
import { GarmentArt } from "./art/garments";
import { fmtDate } from "@/lib/format";

const NAV = [
  { href: "/", label: "Today", icon: LayoutGrid },
  { href: "/rentals", label: "Rentals", icon: Shirt },
  { href: "/rentals/new", label: "New rental", icon: Plus },
  { href: "/inbox", label: "Inbox", icon: Inbox },
  { href: "/weddings", label: "Weddings", icon: Gem },
  { href: "/inventory", label: "Inventory", icon: Boxes, desktopOnly: true },
];

const isActive = (path: string, href: string) => (href === "/" ? path === "/" : href === "/rentals" ? path === "/rentals" || (path.startsWith("/rentals/") && path !== "/rentals/new") : path.startsWith(href));

export interface ShellProps {
  today: string;
  demoClock: boolean;
  modes: Record<string, "demo" | "live">;
  flagged: number;
  demoData: boolean;
  children: React.ReactNode;
}

export function Shell({ today, demoClock, modes, flagged, demoData, children }: ShellProps) {
  const path = usePathname();
  const router = useRouter();
  const logout = async () => {
    await fetch("/api/logout", { method: "POST" });
    router.replace("/login");
  };
  return (
    <div className="min-h-dvh lg:pl-64">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[70] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:shadow-lift">
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside className="weave fixed inset-y-0 left-0 z-40 hidden w-64 flex-col text-white lg:flex">
        <Brand />
        <nav aria-label="Main" className="mt-4 flex-1 space-y-1 px-3">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = isActive(path, href);
            return (
              <Link key={href} href={href} aria-current={active ? "page" : undefined} className={cn("relative flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] transition-colors", active ? "text-white" : "text-white/65 hover:bg-white/5 hover:text-white")}>
                {active && <motion.span layoutId="nav-active" className="absolute inset-0 rounded-xl bg-white/10 ring-1 ring-white/10" />}
                <Icon className="relative size-[18px]" aria-hidden />
                <span className="relative flex-1">{label}</span>
                {href === "/inbox" && flagged > 0 && <span className="relative rounded-full bg-brass px-2 py-0.5 text-xs font-semibold text-white">{flagged}</span>}
              </Link>
            );
          })}
        </nav>
        <div className="pointer-events-none flex justify-center gap-5 px-6 pb-4 text-brass/35" aria-hidden>
          <GarmentArt kind="jacket" className="h-28" delay={0.4} />
          <GarmentArt kind="trousers" className="h-32" delay={0.8} />
        </div>
        <div className="space-y-3 border-t border-white/10 p-4">
          <div className="flex items-center gap-2 text-sm text-white/70">
            <CalendarDays className="size-4" aria-hidden />
            {fmtDate(today, { weekday: "long", month: "long", day: "numeric" })}
          </div>
          <ServiceDots modes={modes} />
          <button onClick={logout} className="flex min-h-10 items-center gap-2 rounded-lg text-sm text-white/60 hover:text-white">
            <LogOut className="size-4" aria-hidden /> Sign out
          </button>
        </div>
      </aside>

      {/* Mobile header */}
      <header className="weave sticky top-0 z-30 flex items-center justify-between px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] text-white lg:hidden">
        <Link href="/" className="font-display text-xl">Robbie <span className="text-brass">&amp;</span> Co.</Link>
        <div className="flex items-center gap-1">
          <span className="text-sm text-white/70">{fmtDate(today)}</span>
          <button onClick={logout} aria-label="Sign out" className="grid size-11 place-items-center rounded-lg text-white/70 hover:text-white">
            <LogOut className="size-5" />
          </button>
        </div>
      </header>

      {demoClock && <DemoBar today={today} demoData={demoData} />}

      <main id="main" className="mx-auto w-full max-w-6xl px-4 pb-32 pt-5 sm:px-6 lg:px-10 lg:pb-16 lg:pt-8">{children}</main>

      {/* Mobile bottom navigation */}
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        <ul className="mx-auto grid max-w-lg grid-cols-5">
          {NAV.filter((n) => !n.desktopOnly).map(({ href, label, icon: Icon }) => {
            const active = isActive(path, href);
            const isNew = href === "/rentals/new";
            return (
              <li key={href}>
                <Link href={href} aria-current={active ? "page" : undefined} className="relative flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium">
                  {isNew ? (
                    <span className="-mt-6 grid size-12 place-items-center rounded-2xl bg-brass text-white shadow-lift ring-4 ring-white">
                      <Icon className="size-6" aria-hidden />
                    </span>
                  ) : (
                    <span className="relative">
                      <Icon className={cn("size-[22px]", active ? "text-ink" : "text-muted")} aria-hidden />
                      {href === "/inbox" && flagged > 0 && <span className="absolute -right-2 -top-1.5 grid min-w-4 place-items-center rounded-full bg-brass px-1 text-[10px] font-bold text-white">{flagged}</span>}
                    </span>
                  )}
                  <span className={active ? "text-ink" : "text-muted"}>{isNew ? "New" : label}</span>
                  {active && !isNew && <motion.span layoutId="tab-active" className="absolute inset-x-5 top-0 h-0.5 rounded-full bg-brass" />}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

function Brand() {
  return (
    <div className="px-6 pt-7">
      <Link href="/" className="block">
        <span className="font-display text-[26px] leading-none">
          Robbie <span className="text-brass">&amp;</span> Co.
        </span>
        <span className="mt-1.5 block text-[11px] font-medium uppercase tracking-[0.22em] text-white/50">Front desk</span>
      </Link>
    </div>
  );
}

function ServiceDots({ modes }: { modes: Record<string, "demo" | "live"> }) {
  return (
    <details className="group text-xs text-white/60">
      <summary className="flex min-h-8 cursor-pointer list-none items-center gap-2 hover:text-white">
        <span className="flex gap-1" aria-hidden>
          {Object.values(modes).map((m, i) => (
            <span key={i} className={cn("size-2 rounded-full", m === "live" ? "bg-emerald-400" : "bg-brass")} />
          ))}
        </span>
        Connections
      </summary>
      <ul className="mt-2 space-y-1.5">
        {Object.entries(modes).map(([k, m]) => (
          <li key={k} className="flex justify-between gap-2">
            <span>{k}</span>
            <span className={m === "live" ? "text-emerald-300" : "text-brass"}>{m === "live" ? "Connected" : "Demo"}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}

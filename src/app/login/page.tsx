import { Suspense } from "react";
import Link from "next/link";
import { config } from "@/lib/services/config";
import { loginBlocked } from "@/lib/server/auth";
import { LoginForm } from "@/components/login-form";
import { Wardrobe } from "@/components/three/wardrobe";

export const metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

export default function LoginPage() {
  const blocked = loginBlocked();
  // The demo password is only ever shown on a computer running the app, never online.
  const demo = !process.env.STAFF_PASSWORD && !blocked && process.env.NODE_ENV !== "production";
  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.15fr_1fr]">
      <section className="weave relative isolate flex min-h-[300px] flex-col justify-between overflow-hidden p-6 text-white sm:p-10 lg:min-h-dvh lg:p-12">
        <Wardrobe className="absolute inset-0 -z-10" layout="sides" />
        <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,rgb(19_32_58/0.55),rgb(19_32_58/0.15)_60%,transparent)]" />
        <p className="font-display text-2xl sm:text-3xl">Robbie <span className="text-brass">&amp;</span> Co.</p>
        <div className="mx-auto max-w-lg text-center">
          <p className="font-display text-3xl leading-[1.05] drop-shadow-[0_2px_12px_rgb(0_0_0/0.5)] sm:text-5xl lg:text-6xl">The front desk that chases returns for you.</p>
          <p className="mt-4 hidden text-white/75 drop-shadow sm:block">Rentals saved to Square and Monday.com. Reminders, calls and replies handled automatically.</p>
        </div>
        <div className="flex items-center justify-between text-sm text-white/55">
          <span className="hidden sm:inline">149 West 36th Street · New York</span><span className="sm:hidden" />
          <Link href="/pitch" className="rounded-full bg-white/10 px-3 py-1.5 text-white/80 ring-1 ring-white/15 backdrop-blur hover:bg-white/15">See the pitch →</Link>
        </div>
      </section>
      <section className="flex items-center justify-center px-5 py-12">
        <Suspense><LoginForm blocked={blocked ?? undefined} demoHint={demo ? "robbie-demo" : undefined} storeMode={config.store} needsCode={!!process.env.STAFF_TOTP_SECRET} /></Suspense>
      </section>
    </main>
  );
}

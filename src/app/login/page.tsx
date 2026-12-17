import { Suspense } from "react";
import { config } from "@/lib/services/config";
import { LoginForm } from "@/components/login-form";

export const metadata = { title: "Sign in" };

export default function LoginPage() {
  const demo = !process.env.STAFF_PASSWORD;
  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      <section className="weave relative hidden flex-col justify-between overflow-hidden p-12 text-white lg:flex">
        <p className="font-display text-3xl">Robbie <span className="text-brass">&amp;</span> Co.</p>
        <div>
          <p className="font-display max-w-md text-5xl leading-[1.05]">The front desk that chases returns for you.</p>
          <p className="mt-5 max-w-md text-white/65">Rentals saved to Square and Monday.com. Reminders, calls and replies handled automatically.</p>
        </div>
        <p className="text-sm text-white/40">149 West 36th Street · New York</p>
      </section>
      <section className="flex items-center justify-center px-5 py-12">
        <Suspense><LoginForm demoHint={demo ? "robbie-demo" : undefined} storeMode={config.store} /></Suspense>
      </section>
    </main>
  );
}

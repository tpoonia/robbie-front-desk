"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, ChevronRight, Clock3, PhoneCall, RotateCcw, Smartphone, Sparkles } from "lucide-react";
import { useToast } from "./toast";
import { DemoPhone } from "./demo-phone";
import { fmtDate } from "@/lib/format";

const shift = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

export function DemoBar({ today, demoData }: { today: string; demoData: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [phoneOpen, setPhoneOpen] = useState(false);

  async function call(name: string, url: string, body?: unknown) {
    setBusy(name);
    try {
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      router.refresh();
      return json;
    } catch (e) {
      toast({ kind: "error", title: "That didn't work", body: (e as Error).message });
    } finally {
      setBusy(null);
    }
  }

  const setDay = (d: string | null) => call("day", "/api/settings", { demoToday: d });

  async function run10() {
    const r = await call("10", "/api/cron/reminders");
    if (!r) return;
    const n = r.sent.length;
    toast({ kind: n ? "success" : "info", title: n ? `Sent ${n} reminder${n > 1 ? "s" : ""}` : "No reminders due today", body: n ? r.sent.map((s: { name: string }) => s.name).join(", ") : "Everyone is either not due yet or already reminded." });
    if (n) setPhoneOpen(true);
  }
  async function run3() {
    const r = await call("3", "/api/cron/calls");
    if (!r) return;
    const n = r.called.length;
    toast({ kind: n ? "success" : "info", title: n ? `Placed ${n} day-before reminder call${n > 1 ? "s" : ""}` : "No calls needed", body: n ? r.called.map((s: { name: string }) => s.name).join(", ") : "Nobody is due back tomorrow and still out." });
    if (n) setPhoneOpen(true);
  }
  async function reset() {
    if (!confirm("Reset all demo data back to the starting sample?")) return;
    await call("reset", "/api/demo/reset");
    await setDay(null);
    toast({ kind: "success", title: "Demo data reset" });
  }

  return (
    <>
      <div className="sticky top-[calc(env(safe-area-inset-top)+3.5rem)] z-20 border-b border-brass/25 bg-brass-soft/95 backdrop-blur lg:top-0">
        <div className="mx-auto flex max-w-6xl items-center gap-2 overflow-x-auto px-4 py-2 [scrollbar-width:none] sm:px-6 lg:px-10">
          <span className="flex shrink-0 items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-brass-2">
            <Sparkles className="size-3.5" aria-hidden /> Demo
          </span>
          <div className="flex shrink-0 items-center rounded-xl border border-brass/25 bg-white/70">
            <button aria-label="Previous day" onClick={() => setDay(shift(today, -1))} disabled={!!busy} className="grid size-10 place-items-center rounded-l-xl hover:bg-white">
              <ChevronLeft className="size-4" />
            </button>
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span key={today} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }} className="min-w-[7.5rem] text-center text-sm font-semibold tabular-nums" aria-live="polite">
                {fmtDate(today)}
              </motion.span>
            </AnimatePresence>
            <button aria-label="Next day" onClick={() => setDay(shift(today, 1))} disabled={!!busy} className="grid size-10 place-items-center rounded-r-xl hover:bg-white">
              <ChevronRight className="size-4" />
            </button>
          </div>
          <Chip onClick={run10} busy={busy === "10"} icon={<Clock3 className="size-4" />}>Run 10am reminders</Chip>
          <Chip onClick={run3} busy={busy === "3"} icon={<PhoneCall className="size-4" />}>Run 3pm calls</Chip>
          <Chip onClick={() => setPhoneOpen(true)} icon={<Smartphone className="size-4" />}>Customer phone</Chip>
          {demoData && (
            <button onClick={reset} disabled={!!busy} className="ml-auto flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg px-2 text-sm text-brass-2 hover:bg-white/60">
              <RotateCcw className="size-4" aria-hidden /> Reset
            </button>
          )}
        </div>
      </div>
      <DemoPhone open={phoneOpen} onClose={() => setPhoneOpen(false)} />
    </>
  );
}

function Chip({ children, onClick, busy, icon }: { children: React.ReactNode; onClick: () => void; busy?: boolean; icon: React.ReactNode }) {
  return (
    <motion.button whileTap={{ scale: 0.96 }} onClick={onClick} disabled={busy} className="flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border border-brass/25 bg-white/70 px-3 text-sm font-medium text-ink hover:bg-white disabled:opacity-60">
      <span className={busy ? "animate-spin" : ""} aria-hidden>{icon}</span>
      {children}
    </motion.button>
  );
}

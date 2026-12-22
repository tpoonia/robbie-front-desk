"use client";
import { AnimatePresence, motion } from "motion/react";
import { CheckCircle2, CreditCard, Mail, Phone, Sparkles } from "lucide-react";
import { cn } from "@/lib/cn";

type Bubble = { id: string; from: "shop" | "me" | "sys"; text: string; tag?: string; icon?: "call" | "mail" | "card" | "ok" };

const SCRIPT: Bubble[][] = [
  [{ id: "a", from: "sys", icon: "ok", text: "Rental saved · Card ending 4242 stored by Square · Added to Monday.com" }],
  [
    { id: "b", from: "shop", text: "Hi James, a reminder that your Robbie & Co. rental is due back in 2 days (Sat, Dec 19). Late returns are $40/day." },
    { id: "b2", from: "sys", icon: "mail", text: "Email sent: Your rental is due back in 2 days" },
  ],
  [
    { id: "c", from: "shop", icon: "call", text: "Day-before call · \u201cYour rental is due back tomorrow\u2026 press 1 to confirm, press 2 for the front desk.\u201d" },
    { id: "c2", from: "sys", icon: "ok", text: "Customer pressed 1 · Return confirmed" },
  ],
  [
    { id: "d", from: "me", text: "What time do you close?" },
    { id: "d2", from: "shop", text: "We're open until 6:30pm today. — Robbie & Co.", tag: "Answered by AI" },
    { id: "d3", from: "me", text: "Can my brother drop it off Monday?" },
    { id: "d4", from: "sys", icon: "ok", text: "Flagged for staff · reply drafted" },
  ],
  [{ id: "e", from: "sys", icon: "card", text: "Late fee $40 charged to card ending 4242 · Receipt sent by Square" }],
];

const Icon = { call: Phone, mail: Mail, card: CreditCard, ok: CheckCircle2 };

/** A phone drawn in CSS 3D. Messages build up as the story moves through its steps. */
export function PitchPhone({ step, rotate }: { step: number; rotate: number }) {
  const shown = SCRIPT.slice(0, step + 1).flat();
  const ringing = step === 2;
  return (
    <div className="[perspective:1400px]">
      <div
        className="relative mx-auto aspect-[9/19] w-[min(46vw,calc(46svh*9/19),300px)] rounded-[2rem] text-ink sm:rounded-[2.8rem] bg-gradient-to-b from-[#2a3550] to-[#0c1426] p-[10px] shadow-[0_40px_80px_-20px_rgb(0_0_0/0.6)] transition-transform duration-700 [transform-style:preserve-3d] lg:w-[320px]"
        style={{ transform: `rotateY(${rotate}deg) rotateX(${Math.abs(rotate) * 0.15}deg)` }}
      >
        {/* side edge for depth */}
        <div className="absolute inset-y-6 -right-[3px] w-[6px] rounded-r-full bg-[#1b2540] [transform:translateZ(-4px)]" aria-hidden />
        <div className="relative flex h-full flex-col overflow-hidden rounded-[1.6rem] bg-paper sm:rounded-[2.2rem]">
          <div className="flex items-center justify-between px-6 pb-2 pt-3 text-[11px] font-semibold text-ink">
            <span>3:00</span>
            <span className="h-5 w-20 rounded-full bg-ink" aria-hidden />
            <span>100%</span>
          </div>
          <div className="border-b border-line px-4 pb-2 text-center">
            <p className="font-display text-sm">Robbie &amp; Co.</p>
            <p className="text-[10px] text-muted">(212) 904-1384</p>
          </div>
          <AnimatePresence>
            {ringing && (
              <motion.div initial={{ y: -60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -60, opacity: 0 }} className="absolute inset-x-3 top-16 z-10 flex items-center gap-3 rounded-2xl bg-ink p-3 text-white shadow-lift">
                <span className="relative grid size-9 shrink-0 place-items-center">
                  {[0, 0.5, 1].map((d) => (
                    <motion.span key={d} className="absolute inset-0 rounded-full border-2 border-good" initial={{ scale: 1, opacity: 0.7 }} animate={{ scale: 2, opacity: 0 }} transition={{ repeat: Infinity, duration: 1.5, delay: d }} />
                  ))}
                  <span className="relative grid size-9 place-items-center rounded-full bg-good"><Phone className="size-4" aria-hidden /></span>
                </span>
                <span className="text-xs"><span className="block font-semibold">Robbie &amp; Co.</span>Incoming call…</span>
              </motion.div>
            )}
          </AnimatePresence>
          <div className="flex flex-1 flex-col justify-end gap-2 overflow-hidden p-3">
            <AnimatePresence initial={false}>
              {shown.slice(-6).map((b) => {
                const I = b.icon ? Icon[b.icon] : null;
                return (
                  <motion.div key={b.id} layout initial={{ opacity: 0, y: 16, scale: 0.92 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }} transition={{ type: "spring", stiffness: 380, damping: 28 }} className={cn("flex", b.from === "me" ? "justify-end" : "justify-start")}>
                    <div className={cn("max-w-[88%] rounded-2xl px-3 py-2 text-[12px] leading-snug", b.from === "me" ? "rounded-br-md bg-info text-white" : b.from === "shop" ? "rounded-bl-md bg-paper-2 text-ink" : "w-full max-w-full rounded-xl border border-good/30 bg-good-soft text-good")}>
                      {I && <I className="mb-0.5 mr-1 inline size-3.5" aria-hidden />}
                      {b.text}
                      {b.tag && <span className="mt-1 flex items-center gap-1 text-[10px] text-brass-2"><Sparkles className="size-3" aria-hidden />{b.tag}</span>}
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}

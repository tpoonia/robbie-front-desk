"use client";
import { motion, useReducedMotion } from "motion/react";
import { CheckCircle2 } from "lucide-react";
import { money } from "@/lib/format";

/** Late fee card that flips over to "Paid" once the fee is charged. */
export function FeeCard({ amount, daysLate, charged, due, rate = 40 }: { amount: number; daysLate: number; charged: number; due: number; rate?: number }) {
  const paid = due === 0 && charged > 0;
  const reduce = useReducedMotion();
  return (
    <div className="[perspective:900px]">
      <motion.div
        initial={false}
        animate={{ rotateY: paid ? 180 : 0 }}
        transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 120, damping: 16 }}
        className="relative grid [transform-style:preserve-3d]"
      >
        <div className="col-start-1 row-start-1 rounded-2xl border border-line/80 bg-white p-5 shadow-card [backface-visibility:hidden]">
          <p className="text-sm font-semibold uppercase tracking-[0.08em] text-ink-soft">Late fee</p>
          <p className="font-display mt-2 text-3xl text-bad">{money(amount)}</p>
          <p className="text-sm text-muted">{daysLate} day{daysLate === 1 ? "" : "s"} × {money(rate)}{daysLate >= 10 ? " (capped)" : ""}</p>
          {charged > 0 && <p className="mt-2 text-sm text-good">{money(charged)} already charged</p>}
        </div>
        <div className="col-start-1 row-start-1 flex flex-col justify-center rounded-2xl border border-good/30 bg-good-soft p-5 shadow-card [backface-visibility:hidden] [transform:rotateY(180deg)]">
          <p className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.08em] text-good"><CheckCircle2 className="size-4" aria-hidden /> Paid</p>
          <p className="font-display mt-2 text-3xl text-good">{money(charged)}</p>
          <p className="text-sm text-ink-soft">Charged to the card on file. Square sent the receipt.</p>
        </div>
      </motion.div>
    </div>
  );
}

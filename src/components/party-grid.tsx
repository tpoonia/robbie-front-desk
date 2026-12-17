"use client";
import Link from "next/link";
import { motion } from "motion/react";
import { Check, Minus } from "lucide-react";
import { cn } from "./ui";

export interface Member { id: string; name: string; role: string; measured: boolean; paid: boolean; pickedUp: boolean; returned: boolean }
const STEPS = [
  { k: "measured", label: "Measured" },
  { k: "paid", label: "Card on file" },
  { k: "pickedUp", label: "Picked up" },
  { k: "returned", label: "Returned" },
] as const;

export function PartyGrid({ members, linkable }: { members: Member[]; linkable?: boolean }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-line/80 bg-white shadow-card">
      <div className="hidden grid-cols-[1.6fr_repeat(4,1fr)] gap-2 border-b border-line bg-paper/60 px-5 py-3 text-xs font-semibold uppercase tracking-[0.08em] text-muted sm:grid">
        <span>Name</span>
        {STEPS.map((s) => <span key={s.k} className="text-center">{s.label}</span>)}
      </div>
      <ul>
        {members.map((m, i) => {
          const Name = linkable ? Link : "span";
          return (
            <motion.li key={m.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="border-b border-line/70 px-5 py-4 last:border-0 sm:grid sm:grid-cols-[1.6fr_repeat(4,1fr)] sm:items-center sm:gap-2">
              <div className="mb-3 sm:mb-0">
                <Name href={`/rentals/${m.id}`} className={cn("font-semibold", linkable && "hover:underline")}>{m.name}</Name>
                <p className="text-sm text-muted">{m.role}</p>
              </div>
              <div className="grid grid-cols-4 gap-2 sm:contents">
                {STEPS.map((s, j) => {
                  const on = m[s.k];
                  return (
                    <div key={s.k} className="flex flex-col items-center gap-1 sm:justify-center">
                      <motion.span initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: i * 0.05 + j * 0.06 + 0.15, type: "spring", stiffness: 400, damping: 18 }} className={cn("grid size-8 place-items-center rounded-full", on ? "bg-good text-white" : "bg-paper-2 text-muted")}>
                        {on ? <Check className="size-4" aria-hidden /> : <Minus className="size-4" aria-hidden />}
                        <span className="sr-only">{s.label}: {on ? "done" : "not yet"}</span>
                      </motion.span>
                      <span className="text-[11px] text-muted sm:hidden">{s.label}</span>
                    </div>
                  );
                })}
              </div>
            </motion.li>
          );
        })}
      </ul>
    </div>
  );
}

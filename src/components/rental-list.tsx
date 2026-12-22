"use client";
import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Search, SearchX } from "lucide-react";
import type { RentalView } from "@/lib/server/views";
import type { DisplayStatus } from "@/lib/domain/types";
import { RentalRow } from "./rental-row";
import { EmptyState, cn, inputClass } from "./ui";

const FILTERS: { key: "all" | DisplayStatus; label: string }[] = [
  { key: "all", label: "All" },
  { key: "overdue", label: "Overdue" },
  { key: "due-today", label: "Due today" },
  { key: "out", label: "Out" },
  { key: "ready", label: "Ready" },
  { key: "reserved", label: "Reserved" },
  { key: "missed", label: "Pickup missed" },
  { key: "returned", label: "Returned" },
  { key: "cancelled", label: "Cancelled" },
];

export function RentalList({ rentals, initialFilter }: { rentals: RentalView[]; initialFilter?: string }) {
  const [filter, setFilter] = useState<string>(FILTERS.some((f) => f.key === initialFilter) ? initialFilter! : "all");
  const [q, setQ] = useState("");
  const counts = useMemo(() => {
    const c: Record<string, number> = { all: rentals.length };
    for (const r of rentals) c[r.display] = (c[r.display] ?? 0) + 1;
    // "Out" includes due today and overdue — everything still with the customer
    c.out = rentals.filter((r) => r.status === "out").length;
    return c;
  }, [rentals]);
  const shown = rentals.filter((r) => {
    const okF = filter === "all" || (filter === "out" ? r.status === "out" : r.display === filter);
    const s = q.trim().toLowerCase();
    const okQ = !s || [r.customerName, r.phone, r.email, r.items].some((v) => v.toLowerCase().includes(s)) || r.phone.replace(/\D/g, "").includes(s.replace(/\D/g, "") || "~");
    return okF && okQ;
  });

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
        <label htmlFor="rental-search" className="sr-only">Search rentals</label>
        <input id="rental-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, phone, email or item" className={cn(inputClass, "pl-10")} />
      </div>
      <div role="tablist" aria-label="Filter by status" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
        {FILTERS.map((f) => {
          const active = filter === f.key;
          return (
            <button key={f.key} role="tab" aria-selected={active} onClick={() => setFilter(f.key)} className={cn("relative min-h-10 shrink-0 rounded-full px-4 text-sm font-medium transition-colors", active ? "text-white" : "bg-white text-ink-soft ring-1 ring-line hover:bg-paper-2")}>
              {active && <motion.span layoutId="filter-pill" className="absolute inset-0 rounded-full bg-ink" />}
              <span className="relative">{f.label} <span className={active ? "text-white/60" : "text-muted"}>{counts[f.key] ?? 0}</span></span>
            </button>
          );
        })}
      </div>
      <motion.ul layout className="space-y-2.5" aria-live="polite">
        <AnimatePresence initial={false} mode="popLayout">
          {shown.map((r, i) => (
            <motion.li key={r.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 8) * 0.03 } }} exit={{ opacity: 0, scale: 0.98 }} className="relative">
              <RentalRow r={r} />
            </motion.li>
          ))}
        </AnimatePresence>
      </motion.ul>
      {shown.length === 0 && <EmptyState icon={<SearchX className="size-5" />} title="No rentals match" body="Try another filter or search." />}
    </div>
  );
}

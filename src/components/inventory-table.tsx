"use client";
import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { Minus, Plus, Search } from "lucide-react";
import { Card, cn, inputClass } from "./ui";
import { useToast } from "./toast";
import { Photo, type StockItem } from "./style-picker";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "in", label: "In stock" },
  { id: "out", label: "Out of stock" },
] as const;

export function InventoryTable({ initial }: { initial: StockItem[] }) {
  const router = useRouter();
  const toast = useToast();
  const [items, setItems] = useState(initial);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  function change(id: string, stock: number) {
    stock = Math.max(0, Math.min(999, stock));
    setItems((list) => list.map((s) => (s.id === id ? { ...s, available: Math.max(0, s.available + (stock - s.stock)), stock } : s)));
    clearTimeout(timers.current[id]);
    timers.current[id] = setTimeout(async () => {
      const res = await fetch("/api/inventory", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ styleId: id, stock }) });
      if (!res.ok) toast({ kind: "error", title: "Couldn't save the stock count", body: (await res.json()).error });
      else router.refresh();
    }, 500);
  }

  const groups = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const m = new Map<string, StockItem[]>();
    for (const s of items) {
      if (needle && !s.name.toLowerCase().includes(needle)) continue;
      if (filter === "in" && s.available <= 0) continue;
      if (filter === "out" && s.available > 0) continue;
      m.set(s.groupLabel, [...(m.get(s.groupLabel) ?? []), s]);
    }
    return [...m];
  }, [items, q, filter]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="relative flex-1">
          <span className="sr-only">Search styles</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search styles" className={cn(inputClass, "pl-9")} />
        </label>
        <div role="radiogroup" aria-label="Show" className="flex gap-1 rounded-xl border border-line bg-white p-1">
          {FILTERS.map((f) => (
            <button key={f.id} type="button" role="radio" aria-checked={filter === f.id} onClick={() => setFilter(f.id)}
              className={cn("min-h-10 rounded-lg px-3 text-sm transition", filter === f.id ? "bg-ink text-white" : "text-muted hover:text-ink")}>{f.label}</button>
          ))}
        </div>
      </div>

      {groups.length === 0 && <p className="text-muted">No styles match.</p>}
      {groups.map(([label, list]) => (
        <section key={label} aria-labelledby={`g-${label}`}>
          <h2 id={`g-${label}`} className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-brass-2">{label}</h2>
          <Card className="divide-y divide-line overflow-hidden">
            {list.map((s, i) => {
              const out = s.available <= 0;
              const inUse = s.stock - s.available;
              return (
                <motion.div key={s.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 12) * 0.02 }}
                  className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                  <div className="flex min-w-0 basis-full items-center gap-3 sm:basis-0 sm:flex-1">
                    <span className="h-14 w-10 shrink-0 overflow-hidden rounded-lg bg-paper-2 ring-1 ring-line"><Photo s={s} className={out ? "grayscale" : undefined} /></span>
                    <div className="min-w-0">
                    <p className="font-medium">{s.name}</p>
                    <p className="text-xs text-muted">{s.colour ? `${s.colour} · ` : ""}{inUse > 0 ? `${inUse} out or booked today` : "None out today"}</p>
                    </div>
                  </div>
                  <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", out ? "bg-bad/10 text-bad" : "bg-good/10 text-good")}>
                    {out ? "Out of stock" : `${s.available} free`}
                  </span>
                  <div className="ml-auto flex shrink-0 items-center gap-1" role="group" aria-label={`Units owned of ${s.name}`}>
                    <button type="button" onClick={() => change(s.id, s.stock - 1)} disabled={s.stock <= 0} aria-label="One fewer"
                      className="grid size-10 shrink-0 place-items-center rounded-lg border border-line bg-white text-ink transition hover:bg-paper disabled:opacity-40"><Minus className="size-4" aria-hidden /></button>
                    <input type="number" inputMode="numeric" min={0} max={999} value={s.stock} aria-label={`Units owned of ${s.name}`}
                      onChange={(e) => change(s.id, Number(e.target.value) || 0)} className="h-10 w-14 rounded-lg border border-line bg-white text-center tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-brass/40" />
                    <button type="button" onClick={() => change(s.id, s.stock + 1)} aria-label="One more"
                      className="grid size-10 shrink-0 place-items-center rounded-lg border border-line bg-white text-ink transition hover:bg-paper"><Plus className="size-4" aria-hidden /></button>
                  </div>
                </motion.div>
              );
            })}
          </Card>
        </section>
      ))}
      <p className="text-xs text-muted">Counts start as placeholders (the website doesn&apos;t publish stock). Rentals that are out past their due date stay counted until they&apos;re marked returned.</p>
    </div>
  );
}

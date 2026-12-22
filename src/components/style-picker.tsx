"use client";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, ChevronDown, Search, Shirt } from "lucide-react";
import { cn, inputClass } from "./ui";
import { TiltCard } from "./fx";

export interface StockItem {
  id: string;
  name: string;
  group: string;
  groupLabel: string;
  stock: number;
  available: number;
  photo?: string;
  swatch?: string;
  colour?: string;
}

/** "other" = something not in the catalog (bespoke, accessories only); the notes field then says what. */
export const OTHER = "other";

const FILTERS: { id: string; label: string; dot: string }[] = [
  { id: "all", label: "All", dot: "conic-gradient(#16171b 0 20%, #7c7f84 0 40%, #2f5aa8 0 60%, #efe6d2 0 80%, #a3202b 0)" },
  { id: "black", label: "Black", dot: "#16171b" },
  { id: "gray", label: "Gray", dot: "#7c7f84" },
  { id: "blue", label: "Blue", dot: "#2f5aa8" },
  { id: "white", label: "White", dot: "#efe6d2" },
  { id: "red", label: "Red", dot: "#a3202b" },
  { id: "collection", label: "Suits", dot: "#5a5d63" },
];

/** A photo from Robbie's site, or a cloth-coloured tile when the site has none (or it won't load). */
export function Photo({ s, className, eager }: { s: StockItem; className?: string; eager?: boolean }) {
  const [failed, setFailed] = useState(false);
  if (s.photo && !failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- remote photos from the shop's own site
      <img src={s.photo} alt="" loading={eager ? "eager" : "lazy"} decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)}
        className={cn("h-full w-full object-cover object-top", className)} />
    );
  }
  return (
    <div className={cn("relative grid h-full w-full place-items-center overflow-hidden", className)} style={{ background: `linear-gradient(160deg, ${s.swatch ?? "#5a5d63"}, color-mix(in oklab, ${s.swatch ?? "#5a5d63"} 55%, black))` }}>
      <span className="absolute inset-0 opacity-25 [background:repeating-linear-gradient(45deg,transparent_0_6px,rgb(255_255_255/0.25)_6px_7px)]" />
      <Shirt className="relative size-8 text-white/80 drop-shadow" aria-hidden />
    </div>
  );
}

const Swatch = ({ c, className }: { c?: string; className?: string }) => (
  <span aria-hidden className={cn("inline-block size-3 shrink-0 rounded-full ring-1 ring-black/15", className)} style={{ background: c }} />
);

export function StylePicker({ value, onChange, pickup, due, error, id = "styleId" }: { value: string; onChange: (v: string) => void; pickup: string; due: string; error?: string; id?: string }) {
  const [items, setItems] = useState<StockItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("all");
  const [focus, setFocus] = useState(0);
  const reduce = useReducedMotion();
  const uid = useId();
  const listId = `${uid}-list`;
  const trigger = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    if (!pickup || !due) return;
    const ctl = new AbortController();
    fetch(`/api/inventory?pickup=${pickup}&due=${due < pickup ? pickup : due}`, { signal: ctl.signal })
      .then((r) => r.json())
      .then((j) => { setItems(j.styles); setFailed(false); })
      .catch((e) => { if (e.name !== "AbortError") setFailed(true); });
    return () => ctl.abort();
  }, [pickup, due]);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (items ?? []).filter((s) => (filter === "all" || s.group === filter) && (!needle || s.name.toLowerCase().includes(needle)));
  }, [items, q, filter]);

  const chosen = items?.find((s) => s.id === value);
  const soldOut = !!chosen && chosen.available <= 0;
  const freeCount = items?.filter((s) => s.available > 0).length ?? 0;

  function close(refocus = true) {
    setOpen(false);
    if (refocus) requestAnimationFrame(() => trigger.current?.focus());
  }
  function pick(s: StockItem | typeof OTHER) {
    if (s !== OTHER && s.available <= 0) return;
    onChange(s === OTHER ? OTHER : s.id);
    close();
  }
  function move(i: number) {
    const n = shown.length;
    if (!n) return;
    const next = (i + n) % n;
    setFocus(next);
    optionRefs.current[next]?.focus();
  }
  function onListKey(e: React.KeyboardEvent) {
    const cols = window.matchMedia("(min-width: 640px)").matches ? 3 : 2;
    const k = e.key;
    if (k === "Escape") { e.preventDefault(); close(); }
    else if (k === "ArrowRight") { e.preventDefault(); move(focus + 1); }
    else if (k === "ArrowLeft") { e.preventDefault(); move(focus - 1); }
    else if (k === "ArrowDown") { e.preventDefault(); move(focus + cols); }
    else if (k === "ArrowUp") { e.preventDefault(); move(focus - cols); }
    else if (k === "Home") { e.preventDefault(); move(0); }
    else if (k === "End") { e.preventDefault(); move(shown.length - 1); }
    else if (k === "Enter" || k === " ") { e.preventDefault(); if (shown[focus]) pick(shown[focus]); }
  }

  const stockLine = soldOut
    ? `${chosen!.name} is out of stock for these dates. Pick another style or change the dates.`
    : chosen
      ? `${chosen.available} of ${chosen.stock} free for these dates.`
      : value === OTHER
        ? "Not in the catalog: say what they're renting below."
        : items
          ? `${freeCount} of ${items.length} styles in stock for these dates. Out-of-stock styles can't be picked.`
          : failed ? "Couldn't load styles. Check the connection and reload." : "Loading styles…";

  return (
    <div className="min-w-0 max-w-full">
      {/* Trigger */}
      <button ref={trigger} id={id} type="button" disabled={!items}
        aria-haspopup="listbox" aria-expanded={open} aria-controls={listId} aria-describedby={`${id}-stock`}
        onClick={() => { setOpen((o) => !o); setFocus(Math.max(0, shown.findIndex((s) => s.id === value))); }}
        className={cn(inputClass, "flex items-center gap-3 py-2 text-left disabled:cursor-wait", (error || soldOut) && "border-bad")}>
        {chosen ? (
          <>
            <span className="h-12 w-9 shrink-0 overflow-hidden rounded-md bg-paper-2 ring-1 ring-line"><Photo s={chosen} eager /></span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{chosen.name}</span>
              <span className="flex items-center gap-1.5 text-xs text-muted"><Swatch c={chosen.swatch} /> {chosen.colour}{chosen.group === "collection" ? " · Super 150's suit" : ""}</span>
            </span>
          </>
        ) : (
          <>
            <span className="flex shrink-0 -space-x-3" aria-hidden>
              {(items ?? []).filter((s) => s.photo).slice(0, 4).map((s, i) => (
                <span key={s.id} className="h-12 w-9 overflow-hidden rounded-md bg-paper-2 ring-2 ring-white" style={{ transform: `rotate(${(i - 1.5) * 5}deg)` }}><Photo s={s} eager /></span>
              ))}
              {!items && <span className="skeleton h-12 w-24 rounded-md" />}
            </span>
            <span className="flex-1 text-muted">{value === OTHER ? "Other / not listed" : items ? "Choose a style…" : "Loading styles…"}</span>
          </>
        )}
        <ChevronDown className={cn("size-5 shrink-0 text-muted transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      <p id={`${id}-stock`} aria-live="polite" className={cn("mt-1.5 text-xs", soldOut ? "font-medium text-bad" : chosen ? "text-good" : "text-muted")}>{stockLine}</p>

      {/* Gallery */}
      <AnimatePresence initial={false}>
        {open && items && (
          <motion.div key="gallery" initial={reduce ? { opacity: 0 } : { opacity: 0, height: 0, rotateX: -8 }} animate={reduce ? { opacity: 1 } : { opacity: 1, height: "auto", rotateX: 0 }} exit={reduce ? { opacity: 0 } : { opacity: 0, height: 0, rotateX: -6 }}
            transition={{ type: "spring", stiffness: 260, damping: 28 }} style={{ transformPerspective: 1200, transformOrigin: "top" }}
            className="min-w-0 overflow-hidden">
            <div className="mt-3 min-w-0 rounded-2xl border border-line bg-paper/70 p-3 shadow-[inset_0_1px_0_white]">
              <div className="flex min-w-0 flex-col gap-2 xl:flex-row xl:items-center">
                <label className="relative flex-1">
                  <span className="sr-only">Search styles</span>
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
                  <input type="search" autoFocus value={q} onChange={(e) => { setQ(e.target.value); setFocus(0); }} placeholder="Search styles, e.g. navy, 155, velvet"
                    onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); move(0); } if (e.key === "Escape") { e.preventDefault(); close(); } }}
                    className={cn(inputClass, "min-h-10 bg-white py-2 pl-9")} />
                </label>
                <div role="radiogroup" aria-label="Colour" className="-mx-1 flex min-w-0 gap-1 overflow-x-auto px-1 pb-1 xl:pb-0">
                  {FILTERS.map((f) => (
                    <button key={f.id} type="button" role="radio" aria-checked={filter === f.id} onClick={() => { setFilter(f.id); setFocus(0); }}
                      className={cn("flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition", filter === f.id ? "border-ink bg-ink text-white" : "border-line bg-white text-ink-soft hover:border-ink-soft/40")}>
                      <span aria-hidden className="size-2.5 rounded-full ring-1 ring-black/10" style={{ background: f.dot }} />{f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div id={listId} role="listbox" aria-label="Styles" onKeyDown={onListKey}
                className="mt-3 grid max-h-[26rem] min-w-0 grid-cols-2 gap-3 overflow-y-auto overscroll-contain p-1 sm:grid-cols-3 [perspective:1000px]">
                {shown.map((s, i) => {
                  const out = s.available <= 0;
                  const sel = s.id === value;
                  return (
                    <motion.div key={s.id} initial={reduce ? false : { opacity: 0, y: 14, rotateX: 18 }} animate={{ opacity: 1, y: 0, rotateX: 0 }}
                      transition={{ delay: Math.min(i, 11) * 0.03, type: "spring", stiffness: 300, damping: 26 }}>
                      <TiltCard max={out ? 0 : 10} className="group rounded-2xl">
                        <div ref={(el) => { optionRefs.current[i] = el; }} data-style={s.id} role="option" aria-selected={sel} aria-disabled={out} tabIndex={i === focus ? 0 : -1}
                          aria-label={`${s.name}, ${s.groupLabel}, ${out ? "out of stock" : `${s.available} in stock`}${s.photo ? "" : ", no photo on the website"}`}
                          onClick={() => pick(s)} onFocus={() => setFocus(i)}
                          className={cn("relative block cursor-pointer overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-line outline-none transition-shadow [transform-style:preserve-3d] focus-visible:ring-2 focus-visible:ring-brass",
                            sel && "ring-2 ring-brass shadow-lift", out ? "cursor-not-allowed" : "hover:shadow-lift")}>
                          <div className="relative aspect-[3/4] overflow-hidden bg-paper-2 [transform:translateZ(24px)]">
                            <Photo s={s} className={cn("transition duration-500 group-hover:scale-[1.04]", out && "grayscale opacity-50")} />
                            <span className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/70 to-transparent" />
                            <span className={cn("absolute right-2 top-2 rounded-full px-2 py-0.5 text-[11px] font-semibold shadow", out ? "bg-bad text-white" : "bg-white/90 text-good")}>
                              {out ? "Out of stock" : `${s.available} free`}
                            </span>
                            {sel && <span className="absolute left-2 top-2 grid size-6 place-items-center rounded-full bg-brass text-white shadow"><Check className="size-3.5" aria-hidden /></span>}
                            <span className="absolute inset-x-0 bottom-0 p-2.5 text-white [transform:translateZ(16px)]">
                              <span className="line-clamp-2 text-[13px] font-semibold leading-tight drop-shadow">{s.name}</span>
                              <span className="mt-1 flex items-center gap-1.5 text-[11px] text-white/80"><Swatch c={s.swatch} className="ring-white/50" />{s.colour}{s.photo ? "" : " · no photo"}</span>
                            </span>
                          </div>
                        </div>
                      </TiltCard>
                    </motion.div>
                  );
                })}
                {shown.length === 0 && <p className="col-span-full py-8 text-center text-sm text-muted">No styles match. Try another colour or search.</p>}
              </div>
              <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3 text-xs text-muted">
                <span>{shown.length} shown · photos from robbiesuitsnyc.com</span>
                <button type="button" onClick={() => pick(OTHER)} className="min-h-9 rounded-lg px-2 font-medium text-brass-2 hover:underline">Other / not listed</button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Big preview of the chosen style */}
      <AnimatePresence mode="wait">
        {chosen && !open && (
          <motion.div key={chosen.id} initial={reduce ? { opacity: 0 } : { opacity: 0, rotateY: -70, x: -20 }} animate={reduce ? { opacity: 1 } : { opacity: 1, rotateY: 0, x: 0 }} exit={reduce ? { opacity: 0 } : { opacity: 0, rotateY: 60, x: 20 }}
            transition={{ type: "spring", stiffness: 180, damping: 20 }} style={{ transformPerspective: 1000 }} className="mt-3">
            <TiltCard max={8} className="group rounded-2xl">
              <div className="flex gap-4 overflow-hidden rounded-2xl bg-white p-3 ring-1 ring-line [transform-style:preserve-3d]">
                <div className="h-40 w-28 shrink-0 overflow-hidden rounded-xl bg-paper-2 shadow-lift [transform:translateZ(30px)] sm:h-48 sm:w-36">
                  <Photo s={chosen} eager />
                </div>
                <div className="min-w-0 flex-1 py-1 [transform:translateZ(18px)]">
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-brass-2">{chosen.groupLabel}</p>
                  <p className="font-display mt-1 text-xl leading-tight">{chosen.name}</p>
                  <p className="mt-2 flex items-center gap-2 text-sm text-ink-soft"><Swatch c={chosen.swatch} className="size-4" /> {chosen.colour ?? "Colour"}</p>
                  <p className={cn("mt-3 inline-flex rounded-full px-2.5 py-1 text-xs font-semibold", soldOut ? "bg-bad/10 text-bad" : "bg-good/10 text-good")}>
                    {soldOut ? "Out of stock for these dates" : `${chosen.available} of ${chosen.stock} free for these dates`}
                  </p>
                  {!chosen.photo && <p className="mt-2 text-xs text-muted">The website has no photo of this one yet.</p>}
                  <button type="button" onClick={() => { setOpen(true); setFocus(Math.max(0, shown.findIndex((s) => s.id === value))); }} className="mt-3 block min-h-9 text-sm font-medium text-brass-2 hover:underline">Change style</button>
                </div>
              </div>
            </TiltCard>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

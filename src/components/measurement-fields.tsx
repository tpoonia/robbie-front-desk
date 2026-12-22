"use client";
import { motion } from "motion/react";
import type { Fit, Measurements } from "@/lib/domain/types";
import { MEASURE_FIELDS } from "@/lib/domain/measurements";
import { cn, Field, inputClass } from "./ui";

/** Men's or women's measurement fields with a toggle between them. */
export function MeasurementFields({ value, onChange, idPrefix = "m", errors = [] }: { value: Measurements; onChange: (m: Measurements) => void; idPrefix?: string; errors?: string[] }) {
  const fit: Fit = value.fit === "women" ? "women" : "men";
  const errFor = (label: string) => errors.find((e) => e.startsWith(label + " "));
  return (
    <div>
      <div role="radiogroup" aria-label="Measurements for" className="inline-flex rounded-xl bg-paper-2 p-1">
        {(["men", "women"] as const).map((f) => (
          <button key={f} type="button" role="radio" aria-checked={fit === f} onClick={() => onChange({ ...value, fit: f })} className={cn("relative min-h-10 rounded-lg px-5 text-sm font-medium transition-colors", fit === f ? "text-white" : "text-ink-soft hover:text-ink")}>
            {fit === f && <motion.span layoutId={`${idPrefix}-fit`} className="absolute inset-0 rounded-lg bg-ink" />}
            <span className="relative">{f === "men" ? "Men's" : "Women's"}</span>
          </button>
        ))}
      </div>
      <motion.div key={fit} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {MEASURE_FIELDS[fit].map((f) => {
          const id = `${idPrefix}-${f.k}`;
          const err = errFor(f.label);
          return (
            <Field key={f.k} label={`${f.label}${f.required ? "" : " (optional)"}`} hint={f.hint} error={err} htmlFor={id}>
              <input id={id} inputMode={f.numeric ? "decimal" : "text"} value={String(value[f.k] ?? "")} onChange={(e) => onChange({ ...value, fit, [f.k]: e.target.value })} className={cn(inputClass, "tabular-nums")} aria-invalid={!!err} />
            </Field>
          );
        })}
        <Field label="Notes (optional)" htmlFor={`${idPrefix}-notes`} className="col-span-2 sm:col-span-3">
          <input id={`${idPrefix}-notes`} value={value.notes ?? ""} onChange={(e) => onChange({ ...value, fit, notes: e.target.value })} placeholder="Fit preferences, alterations to note" className={inputClass} />
        </Field>
      </motion.div>
    </div>
  );
}

export function MeasurementSummary({ m }: { m: Measurements }) {
  const fit: Fit = m.fit === "women" ? "women" : "men";
  const filled = MEASURE_FIELDS[fit].filter((f) => String(m[f.k] ?? "").trim());
  return (
    <div>
      <p className="text-xs font-medium text-muted">{fit === "women" ? "Women's" : "Men's"} measurements</p>
      <dl className="mt-2 grid grid-cols-3 gap-2 text-sm">
        {filled.map((f) => (
          <div key={f.k} className="rounded-lg bg-paper p-2">
            <dt className="text-xs text-muted">{f.label}</dt>
            <dd className="font-semibold tabular-nums">{String(m[f.k])}</dd>
          </div>
        ))}
      </dl>
      {m.notes && <p className="mt-2 text-sm text-ink-soft">{m.notes}</p>}
    </div>
  );
}

"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Check } from "lucide-react";
import type { Measurements } from "@/lib/domain/types";
import { Button, Card, Field, cn, inputClass } from "./ui";

const FIELDS: { k: keyof Measurements; label: string; hint: string; req?: boolean }[] = [
  { k: "chest", label: "Chest", hint: "Inches, around the fullest part", req: true },
  { k: "waist", label: "Waist", hint: "Inches, where trousers sit", req: true },
  { k: "inseam", label: "Inseam", hint: "Inches, crotch to floor", req: true },
  { k: "sleeve", label: "Sleeve", hint: "Inches, shoulder to wrist" },
  { k: "neck", label: "Neck", hint: "Inches, e.g. 15.5" },
  { k: "shoe", label: "Shoe size", hint: "US size, e.g. 10.5", req: true },
  { k: "height", label: "Height", hint: "e.g. 5'11\"" },
  { k: "weight", label: "Weight", hint: "lbs" },
];

export function MeasureForm({ token, existing }: { token: string; existing?: Measurements }) {
  const [v, setV] = useState<Measurements>(existing ?? {});
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const missing = FIELDS.filter((f) => f.req && !String(v[f.k] ?? "").trim());
    if (missing.length) return setErr(`Please fill in: ${missing.map((m) => m.label).join(", ")}`);
    setBusy(true);
    const res = await fetch(`/api/measure/${token}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(v) });
    const json = await res.json();
    setBusy(false);
    if (!res.ok) return setErr(json.error);
    setDone(true);
  }
  if (done)
    return (
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <Card className="mt-8 p-8 text-center">
          <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 15 }} className="mx-auto grid size-14 place-items-center rounded-full bg-good text-white"><Check className="size-7" aria-hidden /></motion.span>
          <p className="font-display mt-4 text-2xl">Thank you, got them</p>
          <p className="mt-1 text-muted">The shop will text you when your suit is ready.</p>
        </Card>
      </motion.div>
    );
  return (
    <form onSubmit={submit} noValidate>
      <Card className="mt-8 p-5 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          {FIELDS.map((f) => (
            <Field key={f.k} label={`${f.label}${f.req ? "" : " (optional)"}`} hint={f.hint} htmlFor={`m-${f.k}`}>
              <input id={`m-${f.k}`} inputMode={f.k === "height" ? "text" : "decimal"} value={String(v[f.k] ?? "")} onChange={(e) => setV((s) => ({ ...s, [f.k]: e.target.value }))} className={cn(inputClass, "tabular-nums")} />
            </Field>
          ))}
          <Field label="Notes (optional)" htmlFor="m-notes" className="sm:col-span-2">
            <textarea id="m-notes" rows={2} value={v.notes ?? ""} onChange={(e) => setV((s) => ({ ...s, notes: e.target.value }))} className={inputClass} placeholder="Fit preferences, anything we should know" />
          </Field>
        </div>
        {err && <p role="alert" className="mt-4 text-sm text-bad">{err}</p>}
        <Button type="submit" size="lg" variant="brass" className="mt-6 w-full" loading={busy}>Send measurements</Button>
      </Card>
    </form>
  );
}

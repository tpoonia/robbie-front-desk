"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Check } from "lucide-react";
import type { Measurements } from "@/lib/domain/types";
import { validateMeasurements } from "@/lib/domain/measurements";
import { Button, Card } from "./ui";
import { MeasurementFields } from "./measurement-fields";

export function MeasureForm({ token, existing }: { token: string; existing?: Measurements }) {
  const [v, setV] = useState<Measurements>(existing ?? { fit: "men" });
  const [errors, setErrors] = useState<string[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const check = validateMeasurements(v);
    setErrors(check.errors);
    if (!check.ok) return setErr("Please fix the highlighted fields.");
    setBusy(true);
    setErr(null);
    const body = Object.fromEntries(Object.entries(v).filter(([k, x]) => k !== "submittedAt" && typeof x === "string" && x.trim()));
    const res = await fetch(`/api/measure/${token}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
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
          <p className="mt-1 text-muted">The shop will text you when your outfit is ready.</p>
        </Card>
      </motion.div>
    );
  return (
    <form onSubmit={submit} noValidate>
      <Card className="mt-8 p-5 sm:p-6">
        <MeasurementFields value={v} onChange={setV} idPrefix="pub" errors={errors} />
        {err && <p role="alert" className="mt-4 text-sm text-bad">{err}</p>}
        <Button type="submit" size="lg" variant="brass" className="mt-6 w-full" loading={busy}>Send measurements</Button>
      </Card>
    </form>
  );
}

"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Pencil, Ruler } from "lucide-react";
import type { Measurements } from "@/lib/domain/types";
import { validateMeasurements } from "@/lib/domain/measurements";
import { Button, Card } from "./ui";
import { MeasurementFields, MeasurementSummary } from "./measurement-fields";
import { CopyLink } from "./copy-link";
import { useToast } from "./toast";

export function MeasurementsCard({ id, measurements, measureUrl }: { id: string; measurements?: Measurements; measureUrl?: string }) {
  const has = !!measurements?.submittedAt;
  const [editing, setEditing] = useState(false);
  const [m, setM] = useState<Measurements>(measurements ?? { fit: "men" });
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const toast = useToast();
  async function save() {
    const v = validateMeasurements(m);
    setErrors(v.errors);
    if (!v.ok) return;
    setBusy(true);
    const body = Object.fromEntries(Object.entries(m).filter(([k, val]) => k !== "submittedAt" && typeof val === "string" && val.trim()));
    const res = await fetch(`/api/rentals/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "measurements", measurements: body }) });
    const json = await res.json();
    setBusy(false);
    if (!res.ok) return toast({ kind: "error", title: "Couldn't save", body: json.error });
    toast({ kind: "success", title: "Measurements saved" });
    setEditing(false);
    router.refresh();
  }
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.08em] text-ink-soft"><Ruler className="size-4" aria-hidden /> Measurements</p>
        {!editing && (
          <button onClick={() => setEditing(true)} className="flex min-h-9 items-center gap-1 rounded-lg px-2 text-sm font-medium text-brass-2 hover:bg-paper">
            <Pencil className="size-3.5" aria-hidden /> {has ? "Edit" : "Add"}
          </button>
        )}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        {editing ? (
          <motion.div key="edit" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className="pt-4">
              <MeasurementFields value={m} onChange={setM} idPrefix={`em-${id}`} errors={errors} />
              <div className="mt-4 flex gap-2">
                <Button variant="ghost" onClick={() => { setEditing(false); setErrors([]); setM(measurements ?? { fit: "men" }); }}>Cancel</Button>
                <Button variant="brass" className="flex-1" loading={busy} onClick={save}>Save measurements</Button>
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div key="view" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="pt-3">
            {has ? <MeasurementSummary m={measurements!} /> : <p className="text-sm text-muted">Not taken yet.{measureUrl ? " Measure in the shop, or send this private link:" : ""}</p>}
            {measureUrl && <CopyLink url={measureUrl} />}
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}

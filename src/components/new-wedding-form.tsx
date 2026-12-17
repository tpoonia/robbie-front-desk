"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button, Card, Field, inputClass } from "./ui";
import { useToast } from "./toast";

export function NewWeddingForm() {
  const [f, setF] = useState({ name: "", weddingDate: "", groomName: "", groomPhone: "", groomEmail: "", fittingDate: "" });
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const toast = useToast();
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((s) => ({ ...s, [k]: e.target.value }));
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await fetch("/api/weddings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) });
    const json = await res.json();
    setBusy(false);
    if (!res.ok) return toast({ kind: "error", title: "Couldn't add the wedding", body: json.error });
    toast({ kind: "success", title: "Wedding added", body: "Now add each groomsman's rental." });
    router.push(`/weddings/${json.wedding.id}`);
  }
  return (
    <Card className="h-fit p-5">
      <p className="font-display text-lg">Add a wedding party</p>
      <form onSubmit={submit} className="mt-4 space-y-3.5">
        <Field label="Wedding name" htmlFor="w-name"><input id="w-name" required placeholder="Lee–Moreno wedding" value={f.name} onChange={set("name")} className={inputClass} /></Field>
        <Field label="Wedding date" htmlFor="w-date"><input id="w-date" type="date" required value={f.weddingDate} onChange={set("weddingDate")} className={inputClass} /></Field>
        <Field label="Groom's name" htmlFor="w-groom"><input id="w-groom" required value={f.groomName} onChange={set("groomName")} className={inputClass} /></Field>
        <Field label="Groom's phone" htmlFor="w-phone"><input id="w-phone" type="tel" required value={f.groomPhone} onChange={set("groomPhone")} className={inputClass} /></Field>
        <Field label="Groom's email (optional)" htmlFor="w-email"><input id="w-email" type="email" value={f.groomEmail} onChange={set("groomEmail")} className={inputClass} /></Field>
        <Field label="Fitting party date (optional)" htmlFor="w-fit"><input id="w-fit" type="date" value={f.fittingDate} onChange={set("fittingDate")} className={inputClass} /></Field>
        <Button type="submit" className="w-full" loading={busy} icon={<Plus className="size-4" aria-hidden />}>Add wedding</Button>
      </form>
    </Card>
  );
}

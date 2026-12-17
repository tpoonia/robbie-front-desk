"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Check, CreditCard, Package, ShieldCheck, User } from "lucide-react";
import { Button, Card, Field, cn, inputClass } from "./ui";
import { CardField, type CardHandle, type SquareConfig } from "./card-field";
import { useToast } from "./toast";

const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

type Errors = Partial<Record<string, string>>;

export function NewRentalForm({ today, weddings, defaultWedding, square }: { today: string; weddings: { id: string; name: string }[]; defaultWedding?: string; square: SquareConfig }) {
  const router = useRouter();
  const toast = useToast();
  const card = useRef<CardHandle>(null);
  const [f, setF] = useState({ customerName: "", phone: "", email: "", items: "", pickupDate: today, dueDate: addDays(today, 4), consent: true, weddingId: defaultWedding ?? "" });
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState<{ id: string; name: string } | null>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setF((s) => ({ ...s, [k]: e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value }));

  function validate(): Errors {
    const e: Errors = {};
    if (f.customerName.trim().length < 2) e.customerName = "Enter the customer's name";
    if (f.phone.replace(/\D/g, "").length < 10) e.phone = "Enter a 10-digit phone number";
    if (f.email && !/^\S+@\S+\.\S+$/.test(f.email)) e.email = "Enter a valid email";
    if (f.items.trim().length < 2) e.items = "List what they're renting";
    if (f.dueDate < f.pickupDate) e.dueDate = "Due date must be on or after pickup";
    return e;
  }

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) {
      document.getElementById(Object.keys(e)[0])?.focus();
      return;
    }
    setSaving(true);
    try {
      const c = await card.current!.tokenize();
      const res = await fetch("/api/rentals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...f, weddingId: f.weddingId || undefined, cardToken: c.token, demoLast4: square.mode === "demo" ? c.last4 : undefined, demoBrand: square.mode === "demo" ? c.brand : undefined }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setDone({ id: json.rental.id, name: json.rental.customerName });
      toast({ kind: "success", title: "Rental saved", body: `${json.rental.customerName} · card ending ${json.rental.cardLast4}` });
      router.refresh();
    } catch (err) {
      toast({ kind: "error", title: "Couldn't save the rental", body: (err as Error).message });
    } finally {
      setSaving(false);
    }
  }

  if (done) {
    return (
      <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}>
        <Card className="p-8 text-center">
          <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 16, delay: 0.1 }} className="mx-auto grid size-16 place-items-center rounded-full bg-good text-white">
            <Check className="size-8" aria-hidden />
          </motion.div>
          <h2 className="font-display mt-5 text-2xl">Rental saved for {done.name}</h2>
          <p className="mx-auto mt-2 max-w-md text-muted">Customer and card are in Square, and the rental is on the Monday.com board. Reminders will go out automatically.</p>
          <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
            <Button onClick={() => router.push(`/rentals/${done.id}`)}>Open rental</Button>
            <Button variant="outline" onClick={() => { setDone(null); setF((s) => ({ ...s, customerName: "", phone: "", email: "", items: "" })); }}>Log another</Button>
          </div>
        </Card>
      </motion.div>
    );
  }

  const err = (k: string) => ({ "aria-invalid": !!errors[k], "aria-describedby": errors[k] ? `${k}-error` : undefined });

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <Step n={1} icon={<User className="size-4" />} title="Customer">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" htmlFor="customerName" error={errors.customerName} className="sm:col-span-2">
            <input id="customerName" autoComplete="off" value={f.customerName} onChange={set("customerName")} className={inputClass} {...err("customerName")} />
          </Field>
          <Field label="Mobile phone" htmlFor="phone" error={errors.phone} hint="Reminders are texted here">
            <input id="phone" type="tel" inputMode="tel" autoComplete="off" placeholder="(212) 555-0142" value={f.phone} onChange={set("phone")} className={inputClass} {...err("phone")} />
          </Field>
          <Field label="Email (optional)" htmlFor="email" error={errors.email}>
            <input id="email" type="email" inputMode="email" autoComplete="off" value={f.email} onChange={set("email")} className={inputClass} {...err("email")} />
          </Field>
        </div>
      </Step>

      <Step n={2} icon={<Package className="size-4" />} title="Rental">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Items" htmlFor="items" error={errors.items} hint="Jacket, trousers, shirt, shoes, sizes" className="sm:col-span-2">
            <textarea id="items" rows={2} value={f.items} onChange={set("items")} className={cn(inputClass, "resize-y")} {...err("items")} />
          </Field>
          <Field label="Pickup date" htmlFor="pickupDate">
            <input id="pickupDate" type="date" value={f.pickupDate} onChange={set("pickupDate")} className={inputClass} />
          </Field>
          <Field label="Due back" htmlFor="dueDate" error={errors.dueDate}>
            <input id="dueDate" type="date" value={f.dueDate} min={f.pickupDate} onChange={set("dueDate")} className={inputClass} {...err("dueDate")} />
          </Field>
          {weddings.length > 0 && (
            <Field label="Part of a wedding party? (optional)" htmlFor="weddingId" className="sm:col-span-2">
              <select id="weddingId" value={f.weddingId} onChange={set("weddingId")} className={inputClass}>
                <option value="">No</option>
                {weddings.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
            </Field>
          )}
        </div>
      </Step>

      <Step n={3} icon={<CreditCard className="size-4" />} title="Card on file">
        <CardField ref={card} square={square} />
        <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-paper/60 p-3.5">
          <input type="checkbox" checked={f.consent} onChange={set("consent")} className="mt-0.5 size-5 shrink-0 accent-[var(--color-brass)]" />
          <span className="text-sm">
            <span className="font-medium">Customer agrees</span> to save this card for late fees ($40/day after the due date) and to get reminder texts, emails and an automated call.
          </span>
        </label>
      </Step>

      <div className="sticky bottom-20 z-10 flex items-center justify-between gap-3 rounded-2xl border border-line bg-white/95 p-3 shadow-lift backdrop-blur lg:bottom-4">
        <p className="hidden items-center gap-2 pl-2 text-sm text-muted sm:flex"><ShieldCheck className="size-4 text-good" aria-hidden /> Card goes straight to Square</p>
        <Button type="submit" size="lg" variant="brass" loading={saving} className="w-full sm:w-auto">
          {saving ? "Saving…" : "Save rental"}
        </Button>
      </div>
      <AnimatePresence>{Object.keys(errors).length > 0 && <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} role="alert" className="text-sm text-bad">Fix the highlighted fields.</motion.p>}</AnimatePresence>
    </form>
  );
}

function Step({ n, icon, title, children }: { n: number; icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <motion.fieldset initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: n * 0.06, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}>
      <Card className="p-5 sm:p-6">
        <legend className="sr-only">{title}</legend>
        <div className="mb-5 flex items-center gap-3" aria-hidden>
          <span className="grid size-8 place-items-center rounded-full bg-ink text-white">{icon}</span>
          <span>
            <span className="block text-xs font-semibold uppercase tracking-[0.12em] text-brass-2">Step {n}</span>
            <span className="font-display block text-lg leading-tight">{title}</span>
          </span>
        </div>
        {children}
      </Card>
    </motion.fieldset>
  );
}

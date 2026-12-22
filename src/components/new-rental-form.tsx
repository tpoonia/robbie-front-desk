"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Check, CreditCard, Package, Ruler, ShieldCheck, User, Wallet } from "lucide-react";
import { Button, Card, Field, cn, inputClass } from "./ui";
import { CardField, type CardHandle, type SquareConfig } from "./card-field";
import { useToast } from "./toast";
import { celebrate } from "./fx";
import { MeasurementFields } from "./measurement-fields";
import { OTHER, StylePicker } from "./style-picker";
import { validateMeasurements } from "@/lib/domain/measurements";
import { DEFAULT_DEPOSIT, PACKAGES } from "@/lib/domain/shop";
import type { Measurements } from "@/lib/domain/types";

const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

type Errors = Partial<Record<string, string>>;

export function NewRentalForm({ today, weddings, defaultWedding, square }: { today: string; weddings: { id: string; name: string }[]; defaultWedding?: string; square: SquareConfig }) {
  const router = useRouter();
  const toast = useToast();
  const card = useRef<CardHandle>(null);
  const [f, setF] = useState({ customerName: "", phone: "", email: "", items: "", styleId: "", pickupDate: today, dueDate: addDays(today, 4), consent: true, cardAuthorized: false, weddingId: defaultWedding ?? "" });
  const [pay, setPay] = useState({ packageId: "full", price: "243", deposit: String(DEFAULT_DEPOSIT), lateFee: "40", chargeDeposit: true });
  const [m, setM] = useState<Measurements>({ fit: "men" });
  const [mErrors, setMErrors] = useState<string[]>([]);
  const measured = Object.entries(m).some(([k, v]) => k !== "fit" && String(v ?? "").trim());
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState<{ id: string; name: string; charged: number } | null>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setF((s) => ({ ...s, [k]: e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value }));

  function validate(): Errors {
    const e: Errors = {};
    if (f.customerName.trim().length < 2) e.customerName = "Enter the customer's name";
    const d = f.phone.replace(/\D/g, "");
    if (f.phone.trim().startsWith("+") ? d.length < 8 || d.length > 15 : !(d.length === 10 || (d.length === 11 && d.startsWith("1")))) e.phone = "Enter a 10-digit US number, or an international number starting with +";
    if (f.email && !/^\S+@\S+\.\S+$/.test(f.email)) e.email = "Enter a valid email";
    if (!f.styleId) e.styleId = "Choose a style";
    else if (f.styleId === OTHER && f.items.trim().length < 2) e.items = "Say what they're renting";
    if (f.dueDate < f.pickupDate) e.dueDate = "Due date must be on or after pickup";
    const num = (v: string) => /^\d+(\.\d{1,2})?$/.test(v.trim());
    if (!num(pay.price)) e.price = "Enter the rental price";
    if (pay.deposit.trim() && !num(pay.deposit)) e.deposit = "Enter a number";
    else if (Number(pay.deposit || 0) > Number(pay.price || 0)) e.deposit = "Deposit can't be more than the price";
    if (!num(pay.lateFee)) e.lateFee = "Enter the late fee per day";
    if (!f.cardAuthorized) e.cardAuthorized = "The customer has to agree before the card is saved";
    const mv = measured ? validateMeasurements(m) : { ok: true, errors: [] };
    setMErrors(mv.errors);
    if (!mv.ok) e["m-section"] = mv.errors[0];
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
      let c;
      try {
        c = await card.current!.tokenize();
      } catch (err) {
        // The demo form shows its own errors next to the fields; Square's live form errors need a toast.
        if (square.mode === "live") toast({ kind: "error", title: "Check the card", body: (err as Error).message });
        return;
      }
      const res = await fetch("/api/rentals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...f,
          styleId: f.styleId === OTHER ? undefined : f.styleId,
          weddingId: f.weddingId || undefined,
          cardToken: c.token,
          cardAuthorized: f.cardAuthorized,
          demoLast4: square.mode === "demo" ? c.last4 : undefined,
          demoBrand: square.mode === "demo" ? c.brand : undefined,
          packageId: pay.packageId,
          price: Number(pay.price),
          deposit: Number(pay.deposit || 0),
          lateFeePerDay: Number(pay.lateFee),
          chargeDeposit: pay.chargeDeposit,
          measurements: measured ? (Object.fromEntries(Object.entries(m).filter(([, v]) => typeof v === "string" && v.trim())) as Record<string, string>) : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      const charged: number = json.deposit?.charged ?? 0;
      if (json.deposit?.error) toast({ kind: "error", title: "Rental saved, but the deposit didn't go through", body: `${json.deposit.error}. It's flagged in the Inbox; put a new card on the rental and charge it there.` });
      setDone({ id: json.rental.id, name: json.rental.customerName, charged });
      celebrate();
      toast({ kind: "success", title: "Rental saved", body: `${json.rental.customerName} · card ending ${json.rental.cardLast4}${charged ? ` · $${charged} deposit charged` : ""}` });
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
          <p className="mx-auto mt-2 max-w-md text-muted">Customer and card are in Square, and the rental is on the Monday.com board.{done.charged ? ` The $${done.charged} deposit was charged.` : ""} Reminders and the day-before call happen automatically.</p>
          <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
            <Button onClick={() => router.push(`/rentals/${done.id}`)}>Open rental</Button>
            <Button variant="outline" onClick={() => { setDone(null); setF((s) => ({ ...s, customerName: "", phone: "", email: "", items: "", styleId: "", cardAuthorized: false })); setM({ fit: "men" }); }}>Log another</Button>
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
          <Field label="Mobile phone" htmlFor="phone" error={errors.phone} hint="Reminders are texted here. Outside the US? Start with +">
            <input id="phone" type="tel" inputMode="tel" autoComplete="off" placeholder="(212) 555-0142" value={f.phone} onChange={set("phone")} className={inputClass} {...err("phone")} />
          </Field>
          <Field label="Email (optional)" htmlFor="email" error={errors.email}>
            <input id="email" type="email" inputMode="email" autoComplete="off" value={f.email} onChange={set("email")} className={inputClass} {...err("email")} />
          </Field>
        </div>
      </Step>

      <Step n={2} icon={<Package className="size-4" />} title="Rental">
        <div className="grid gap-4 sm:grid-cols-2 [&>*]:min-w-0">
          <Field label="Pickup date" htmlFor="pickupDate">
            <input id="pickupDate" type="date" value={f.pickupDate} onChange={set("pickupDate")} className={inputClass} />
          </Field>
          <Field label="Due back" htmlFor="dueDate" error={errors.dueDate}>
            <input id="dueDate" type="date" value={f.dueDate} min={f.pickupDate} onChange={set("dueDate")} className={inputClass} {...err("dueDate")} />
          </Field>
          <Field label="Style" htmlFor="styleId" error={errors.styleId} className="sm:col-span-2">
            <StylePicker value={f.styleId} onChange={(v) => setF((s) => ({ ...s, styleId: v }))} pickup={f.pickupDate} due={f.dueDate} error={errors.styleId} />
          </Field>
          <Field label={f.styleId === OTHER ? "What they're renting" : "Sizes and extras (optional)"} htmlFor="items" error={errors.items} hint="Jacket 40R, pants 34, shirt 15.5/34, shoes 10" className="sm:col-span-2">
            <textarea id="items" rows={2} value={f.items} onChange={set("items")} className={cn(inputClass, "resize-y")} {...err("items")} />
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

      <Step n={3} icon={<Wallet className="size-4" />} title="Payment">
        <div role="radiogroup" aria-label="Package" className="grid gap-2 sm:grid-cols-2">
          {PACKAGES.map((p) => {
            const on = pay.packageId === p.id;
            return (
              <button key={p.id} type="button" role="radio" aria-checked={on} onClick={() => setPay((s) => ({ ...s, packageId: p.id, price: p.price ? String(p.price) : s.price }))}
                className={cn("rounded-xl border p-3 text-left transition", on ? "border-brass bg-brass-soft ring-2 ring-brass/30" : "border-line bg-white hover:border-ink-soft/30")}>
                <span className="flex items-baseline justify-between gap-2"><span className="font-semibold">{p.name}</span>{p.price > 0 && <span className="font-display text-lg">${p.price}</span>}</span>
                <span className="mt-0.5 block text-xs text-muted">{p.note}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <Field label="Rental price ($)" htmlFor="price" error={errors.price} hint="Plus tax">
            <input id="price" inputMode="decimal" value={pay.price} onChange={(e) => setPay((s) => ({ ...s, price: e.target.value, packageId: "custom" }))} className={cn(inputClass, "tabular-nums")} aria-invalid={!!errors.price} />
          </Field>
          <Field label="Deposit ($)" htmlFor="deposit" error={errors.deposit} hint="Holds the rental">
            <input id="deposit" inputMode="decimal" value={pay.deposit} onChange={(e) => setPay((s) => ({ ...s, deposit: e.target.value }))} className={cn(inputClass, "tabular-nums")} aria-invalid={!!errors.deposit} />
          </Field>
          <Field label="Late fee per day ($)" htmlFor="lateFee" error={errors.lateFee} hint="Charged after the due date">
            <input id="lateFee" inputMode="decimal" value={pay.lateFee} onChange={(e) => setPay((s) => ({ ...s, lateFee: e.target.value }))} className={cn(inputClass, "tabular-nums")} aria-invalid={!!errors.lateFee} />
          </Field>
        </div>
        <label className="mt-4 flex cursor-pointer items-center gap-3 text-sm">
          <input type="checkbox" checked={pay.chargeDeposit} onChange={(e) => setPay((s) => ({ ...s, chargeDeposit: e.target.checked }))} className="size-5 accent-[var(--color-brass)]" />
          Charge the ${pay.deposit || 0} deposit to the card when saving
        </label>
      </Step>

      <Step n={4} icon={<Ruler className="size-4" />} title="Measurements (optional)">
        <div id="m-section" tabIndex={-1}>
          <p className="mb-4 text-sm text-muted">Fill in now if they were measured in the shop, or skip and add them later on the rental page.</p>
          <MeasurementFields value={m} onChange={setM} idPrefix="nm" errors={mErrors} />
        </div>
      </Step>

      <Step n={5} icon={<CreditCard className="size-4" />} title="Card on file">
        <CardField ref={card} square={square} />
        <label className={cn("mt-5 flex cursor-pointer items-start gap-3 rounded-xl border p-3.5", errors.cardAuthorized ? "border-bad bg-bad/5" : "border-line bg-paper/60")}>
          <input id="cardAuthorized" type="checkbox" checked={f.cardAuthorized} onChange={set("cardAuthorized")} aria-invalid={!!errors.cardAuthorized} aria-describedby={errors.cardAuthorized ? "cardAuthorized-error" : undefined} className="mt-0.5 size-5 shrink-0 accent-[var(--color-brass)]" />
          <span className="text-sm">
            <span className="font-medium">Card authorization (required).</span> {f.customerName.trim() || "The customer"} agrees that Robbie &amp; Co. may keep this card on file with Square and charge it for this rental: the ${pay.deposit || 0} deposit, the rest of the ${pay.price || 0}, and a late fee of ${pay.lateFee || 0} per day after the due date (up to 10 days, ${Number(pay.lateFee || 0) * 10} max).
          </span>
        </label>
        {errors.cardAuthorized && <p id="cardAuthorized-error" className="mt-1.5 text-sm text-bad">{errors.cardAuthorized}</p>}
        <label className="mt-3 flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-white p-3.5">
          <input type="checkbox" checked={f.consent} onChange={set("consent")} className="mt-0.5 size-5 shrink-0 accent-[var(--color-brass)]" />
          <span className="text-sm">
            <span className="font-medium">Reminders.</span> OK to send reminder texts and emails before the due date and an automated call the day before. They can reply STOP any time.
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
    <motion.fieldset className="min-w-0" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: n * 0.06, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}>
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

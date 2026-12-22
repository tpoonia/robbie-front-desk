"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { CreditCard, Receipt, RotateCcw } from "lucide-react";
import { Button, Card, Field, cn, inputClass } from "./ui";
import { useToast } from "./toast";
import { CardField, type CardHandle, type SquareConfig } from "./card-field";
import { money, fmtDate } from "@/lib/format";
import type { PaymentRecord } from "@/lib/domain/types";

const LABEL = { deposit: "Deposit", balance: "Balance", late: "Late fee" } as const;
const c = (n: number) => Math.round(n * 100);

export function PaymentsPanel({ id, name, payments, legacyPaid, cardLast4, cardBrand, cardIsTest, square }: {
  id: string; name: string; payments: PaymentRecord[]; legacyPaid: number; cardLast4: string; cardBrand?: string; cardIsTest?: boolean; square: SquareConfig;
}) {
  const [replacing, setReplacing] = useState(false);
  const [refunding, setRefunding] = useState<string | null>(null);
  return (
    <Card className="p-5">
      <p className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.08em] text-ink-soft"><CreditCard className="size-4" aria-hidden /> Card and payments</p>

      <div className="mt-3 flex items-center justify-between gap-3">
        <p className="text-sm">{cardLast4 ? <><span className="font-medium">{cardBrand ?? "Card"} ···· {cardLast4}</span><span className="text-muted"> on file</span></> : <span className="text-muted">No card on file</span>}</p>
        <Button size="sm" variant="outline" onClick={() => setReplacing((v) => !v)} aria-expanded={replacing}>{replacing ? "Cancel" : cardLast4 ? "Replace card" : "Add card"}</Button>
      </div>
      {cardIsTest && (
        <p role="status" className="mt-2 rounded-lg bg-bad-soft px-3 py-2 text-sm text-bad">
          This card was saved while Square was in test mode, so Square can&apos;t charge it. Replace the card before charging.
        </p>
      )}
      <AnimatePresence initial={false}>
        {replacing && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <ReplaceCard id={id} name={name} square={square} onDone={() => setReplacing(false)} />
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mt-4 border-t border-line pt-3">
        {payments.length === 0 && legacyPaid <= 0 && <p className="text-sm text-muted">No card payments yet.</p>}
        <ul className="space-y-2">
          {payments.map((p) => {
            const refunded = (p.refunds ?? []).reduce((t, r) => t + c(r.amount), 0) / 100;
            const left = (c(p.amount) - c(refunded)) / 100;
            return (
              <li key={p.id} className="rounded-xl border border-line p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium"><Receipt className="mr-1 inline size-3.5 text-muted" aria-hidden />{LABEL[p.kind]} {money(p.amount)}</p>
                    <p className="truncate text-xs text-muted">{fmtDate(p.at.slice(0, 10))} · {p.id}</p>
                  </div>
                  {left > 0 ? (
                    <Button size="sm" variant="ghost" icon={<RotateCcw className="size-3.5" aria-hidden />} onClick={() => setRefunding(refunding === p.id ? null : p.id)} aria-expanded={refunding === p.id}>Refund</Button>
                  ) : (
                    <span className="text-xs font-semibold text-muted">Refunded</span>
                  )}
                </div>
                {(p.refunds ?? []).map((r) => (
                  <p key={r.id} className="mt-1.5 text-xs text-bad">−{money(r.amount)} refunded {fmtDate(r.at.slice(0, 10))} · {r.reason}{r.status !== "DEMO" && r.status !== "COMPLETED" ? ` · Square: ${r.status.toLowerCase()}` : ""}</p>
                ))}
                <AnimatePresence initial={false}>
                  {refunding === p.id && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                      <RefundForm id={id} payment={p} left={left} last4={cardLast4} onDone={() => setRefunding(null)} />
                    </motion.div>
                  )}
                </AnimatePresence>
              </li>
            );
          })}
        </ul>
        {legacyPaid > 0 && <p className="mt-2 text-xs text-muted">{money(legacyPaid)} was paid before payment history was kept here. Refund that from the Square Dashboard.</p>}
      </div>
    </Card>
  );
}

function RefundForm({ id, payment, left, last4, onDone }: { id: string; payment: PaymentRecord; left: number; last4: string; onDone: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [amount, setAmount] = useState(String(left));
  const [reason, setReason] = useState("");
  const [err, setErr] = useState<{ amount?: string; reason?: string }>({});
  const [busy, setBusy] = useState(false);
  const fid = `rf-${payment.id}`;
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const n = Number(amount);
    const errs: typeof err = {};
    if (!/^\d+(\.\d{1,2})?$/.test(amount.trim()) || !(n > 0)) errs.amount = "Enter an amount, like 20 or 20.50";
    else if (c(n) > c(left)) errs.amount = `At most ${money(left)} can be refunded`;
    if (reason.trim().length < 3) errs.reason = "Say why (the customer sees this)";
    setErr(errs);
    if (Object.keys(errs).length) return;
    if (!confirm(`Refund ${money(n)} to the card ending ${last4}? This can't be undone.`)) return;
    setBusy(true);
    const res = await fetch(`/api/rentals/${id}/refund`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ paymentId: payment.id, amount: n, reason: reason.trim() }) });
    const json = await res.json();
    setBusy(false);
    if (!res.ok) return toast({ kind: "error", title: "Refund didn't go through", body: json.error });
    toast({ kind: "success", title: `Refunded ${money(json.refunded)}`, body: `Back to the card ending ${last4}. Banks take 5 to 10 business days to show it.` });
    onDone();
    router.refresh();
  }
  return (
    <form onSubmit={submit} noValidate className="mt-3 space-y-3 border-t border-line pt-3">
      <Field label={`Amount (up to ${money(left)})`} htmlFor={`${fid}-amt`} error={err.amount}>
        <input id={`${fid}-amt`} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} className={cn(inputClass, "tabular-nums")} aria-invalid={!!err.amount} />
      </Field>
      <Field label="Reason" htmlFor={`${fid}-why`} error={err.reason} hint="Shown on the customer's refund receipt">
        <input id={`${fid}-why`} maxLength={190} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Returned a day early, missing cufflinks" className={inputClass} aria-invalid={!!err.reason} />
      </Field>
      <Button type="submit" variant="danger" size="sm" loading={busy} className="w-full">Refund to card ending {last4}</Button>
    </form>
  );
}

function ReplaceCard({ id, name, square, onDone }: { id: string; name: string; square: SquareConfig; onDone: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const card = useRef<CardHandle>(null);
  const [ok, setOk] = useState(false);
  const [authErr, setAuthErr] = useState(false);
  const [busy, setBusy] = useState(false);
  async function save() {
    let t;
    try {
      t = await card.current!.tokenize();
    } catch (e) {
      if (square.mode === "live") toast({ kind: "error", title: "Check the card", body: (e as Error).message });
      return;
    }
    if (!ok) return setAuthErr(true);
    setBusy(true);
    const res = await fetch(`/api/rentals/${id}/card`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cardToken: t.token, cardAuthorized: true, demoLast4: square.mode === "demo" ? t.last4 : undefined, demoBrand: square.mode === "demo" ? t.brand : undefined }) });
    const json = await res.json();
    setBusy(false);
    if (!res.ok) return toast({ kind: "error", title: "Couldn't save the card", body: json.error });
    toast({ kind: "success", title: "New card saved", body: `Card ending ${json.rental.cardLast4}. You can charge it now.` });
    onDone();
    router.refresh();
  }
  return (
    <div className="mt-3 space-y-3 rounded-xl border border-line bg-paper/50 p-3">
      <CardField ref={card} square={square} />
      <label className={cn("flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm", authErr ? "border-bad bg-bad/5" : "border-line bg-white")}>
        <input id={`auth-${id}`} type="checkbox" checked={ok} onChange={(e) => { setOk(e.target.checked); setAuthErr(false); }} className="mt-0.5 size-5 shrink-0 accent-[var(--color-brass)]" />
        <span><span className="font-medium">{name} agrees</span> that Robbie &amp; Co. may keep this card on file and charge it for this rental, including late fees. The old card won&apos;t be charged again.</span>
      </label>
      {authErr && <p className="text-sm text-bad" role="alert">The customer has to agree before the card is saved</p>}
      <Button className="w-full" size="sm" loading={busy} onClick={save}>Save new card</Button>
    </div>
  );
}

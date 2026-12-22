"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { CheckCircle2, Wallet } from "lucide-react";
import { Button, Card } from "./ui";
import { useToast } from "./toast";
import { money } from "@/lib/format";

export function PaymentCard({ id, price, paid, balance, depositDue, last4, packageName, rate, refunded = 0, cardIsTest }: { id: string; refunded?: number; cardIsTest?: boolean; price: number; paid: number; balance: number; depositDue: number; last4: string; packageName?: string; rate: number }) {
  const [busy, setBusy] = useState<string | null>(null);
  const router = useRouter();
  const toast = useToast();
  async function charge(kind: "deposit" | "balance", amount: number) {
    if (!confirm(`Charge ${money(amount)} (${kind}) to the card ending ${last4}?`)) return;
    setBusy(kind);
    const res = await fetch(`/api/rentals/${id}/pay`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind }) });
    const json = await res.json();
    setBusy(null);
    if (!res.ok) return toast({ kind: "error", title: "Charge failed", body: json.error });
    toast({ kind: "success", title: `Charged ${money(json.charged)}`, body: `Card ending ${last4}. Square sent the receipt.` });
    router.refresh();
  }
  const pct = price ? Math.min(100, Math.round((paid / price) * 100)) : 0;
  return (
    <Card className="p-5">
      <p className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.08em] text-ink-soft"><Wallet className="size-4" aria-hidden /> Payment</p>
      {price > 0 ? (
        <>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="font-display text-3xl">{money(price)}</span>
            <span className="text-sm text-muted">{packageName}</span>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-paper-2" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Paid so far">
            <motion.div className="h-full rounded-full bg-good" initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }} />
          </div>
          <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
            <div><dt className="text-muted">Paid</dt><dd className="font-semibold text-good">{money(paid)}</dd></div>
            <div><dt className="text-muted">Left to pay</dt><dd className="font-semibold">{money(balance)}</dd></div>
            {refunded > 0 && <div className="col-span-2"><dt className="inline text-muted">Refunded: </dt><dd className="inline font-semibold text-bad">{money(refunded)}</dd></div>}
          </dl>
          <div className="mt-4 space-y-2">
            {depositDue > 0 && <Button className="w-full" variant="brass" disabled={cardIsTest} title={cardIsTest ? "Replace the test-mode card first" : undefined} loading={busy === "deposit"} onClick={() => charge("deposit", depositDue)}>Charge {money(depositDue)} deposit</Button>}
            {balance > 0 && <Button className="w-full" variant={depositDue > 0 ? "outline" : "brass"} disabled={cardIsTest} title={cardIsTest ? "Replace the test-mode card first" : undefined} loading={busy === "balance"} onClick={() => charge("balance", balance)}>Charge {money(balance)} {paid > 0 ? "balance" : "in full"}</Button>}
            {balance === 0 && <p className="flex items-center gap-1.5 text-sm font-medium text-good"><CheckCircle2 className="size-4" aria-hidden /> Paid in full</p>}
          </div>
        </>
      ) : (
        <p className="mt-2 text-sm text-muted">No price recorded for this rental.</p>
      )}
      <p className="mt-3 border-t border-line pt-3 text-xs text-muted">Late fee: {money(rate)} per day after the due date</p>
    </Card>
  );
}

import { AlertTriangle } from "lucide-react";
import { Card } from "./ui";
import { money, fmtDate } from "@/lib/format";
import type { OutsidePayment } from "@/lib/services/payments";

/** Square payments for this customer that weren't made through the Front Desk. */
export function OutsidePayments({ items, squareUrl }: { items: OutsidePayment[]; squareUrl?: string }) {
  if (!items.length) return null;
  const total = items.reduce((t, p) => t + Math.round(p.amount * 100), 0) / 100;
  return (
    <Card className="border-warn/40 bg-warn-soft p-5">
      <p className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.08em] text-warn"><AlertTriangle className="size-4" aria-hidden /> Paid in Square directly</p>
      <p className="mt-2 text-sm text-ink">
        This customer paid <strong>{money(total)}</strong> in Square outside the Front Desk. It isn&apos;t counted above. Check before charging again.
      </p>
      <ul className="mt-3 space-y-1.5 text-sm">
        {items.map((p) => (
          <li key={p.id} className="flex justify-between gap-3">
            <span className="truncate text-ink-soft">{fmtDate(p.at.slice(0, 10))}{p.note ? ` · ${p.note}` : ""}</span>
            <span className="shrink-0 font-medium">{p.receiptUrl ? <a className="hover:underline" href={p.receiptUrl} target="_blank" rel="noopener noreferrer">{money(p.amount)} ↗</a> : money(p.amount)}</span>
          </li>
        ))}
      </ul>
      {squareUrl && <a href={squareUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-sm text-warn hover:underline">Open the customer in Square ↗</a>}
    </Card>
  );
}

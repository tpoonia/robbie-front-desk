import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { RentalView } from "@/lib/server/views";
import { StatusBadge } from "./status";
import { CallBadge } from "./call-badge";
import { fmtDate, initials, money, relDays } from "@/lib/format";

export function RentalRow({ r, extra }: { r: RentalView; extra?: React.ReactNode }) {
  const sub =
    r.display === "reserved" ? `Pickup ${relDays(daysFrom(r.pickupDate, r))} · ${fmtDate(r.pickupDate)}`
    : r.display === "ready" ? `Ready · pickup ${fmtDate(r.pickupDate)}`
    : r.display === "returned" ? `Returned · was due ${fmtDate(r.dueDate)}`
    : r.display === "missed" ? `Never picked up · was due back ${fmtDate(r.dueDate)}`
    : r.display === "cancelled" ? `Cancelled${r.cancelledDate ? ` ${fmtDate(r.cancelledDate)}` : ""}${r.cancelReason ? ` · ${r.cancelReason}` : ""}`
    : r.display === "overdue" ? `${r.fee.daysLate} day${r.fee.daysLate === 1 ? "" : "s"} late · ${money(r.fee.amount)} fee`
    : `Due ${relDays(r.daysToDue)} · ${fmtDate(r.dueDate)}`;
  return (
    <div className="group flex items-center gap-3 rounded-2xl border border-line/80 bg-white p-3 shadow-card transition hover:-translate-y-0.5 hover:shadow-lift sm:p-4">
      <Link href={`/rentals/${r.id}`} className="flex min-w-0 flex-1 items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-ink font-display text-sm text-white" aria-hidden>
          {initials(r.customerName)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="truncate font-semibold">{r.customerName}</span>
            <StatusBadge status={r.display} />
            {r.status === "out" && r.callOutcome && r.callOutcome !== "ringing" && <CallBadge outcome={r.callOutcome} className="hidden sm:inline-flex" />}
          </span>
          <span className="mt-0.5 block truncate text-sm text-muted">{sub}</span>
          <span className="block truncate text-sm text-ink-soft/80">{r.items}</span>
        </span>
      </Link>
      {extra}
      <ChevronRight className="size-5 shrink-0 text-muted transition group-hover:translate-x-0.5" aria-hidden />
    </div>
  );
}

function daysFrom(d: string, r: RentalView) {
  // pickup relative to "today" = due offset minus (due - pickup)
  const span = (Date.parse(`${r.dueDate}T00:00:00Z`) - Date.parse(`${d}T00:00:00Z`)) / 864e5;
  return r.daysToDue - span;
}

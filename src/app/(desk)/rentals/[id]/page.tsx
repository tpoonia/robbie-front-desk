import Link from "next/link";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { ArrowLeft, CalendarDays, CreditCard, Gem, Mail, Phone } from "lucide-react";
import { getStore } from "@/lib/services/store";
import { syncRefunds, today } from "@/lib/ops";
import { rentalView } from "@/lib/server/views";
import { StatusBadge } from "@/components/status";
import { RentalActions } from "@/components/rental-actions";
import { Timeline } from "@/components/timeline";
import { FeeCard } from "@/components/fee-card";
import { PaymentCard } from "@/components/payment-card";
import { PaymentsPanel } from "@/components/payments-panel";
import { config } from "@/lib/services/config";
import { isTestModeCard, paymentsNotInApp, squareCustomerInfo } from "@/lib/services/payments";
import { OutsidePayments } from "@/components/outside-payments";
import { MeasurementsCard } from "@/components/measurements-card";
import { CallBadge } from "@/components/call-badge";
import { feeRate, paymentSummary } from "@/lib/domain/rules";
import { PACKAGES } from "@/lib/domain/shop";
import { FadeIn } from "@/components/motion";
import { Card, SectionTitle } from "@/components/ui";
import { fmtDate, fmtPhone, relDays } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function RentalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const store = getStore();
  // Unfinished refunds get their latest status from Square on open.
  // Read fresh: a change just made (cancel, pickup, charge) may have been saved by another server.
  const r0 = (await syncRefunds(id)) ?? (await store.getRental(id, { fresh: true }));
  if (!r0) notFound();
  const day = await today();
  const r = rentalView(r0, day);
  const [messages, wedding, inSquare, outside] = await Promise.all([store.listMessages(id), r.weddingId ? store.getWedding(r.weddingId) : undefined, squareCustomerInfo(r.squareCustomerId), paymentsNotInApp(r)]);
  const sameName = inSquare && inSquare.name.trim().toLowerCase() === r.customerName.trim().toLowerCase();
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  const measureUrl = r.measureToken ? `${origin}/m/${r.measureToken}` : undefined;

  return (
    <div className="space-y-6">
      <Link href="/rentals" className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-muted hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden /> All rentals
      </Link>

      <FadeIn>
        <Card className="overflow-hidden">
          <div className="weave px-5 py-6 text-white sm:px-7">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="flex flex-wrap gap-2"><StatusBadge status={r.display} className="bg-white/95" /><CallBadge outcome={r.callOutcome} /></span>
                <h1 className="font-display mt-3 text-3xl sm:text-4xl">{r.customerName}</h1>
                <p className="mt-1 text-white/70">{r.items}</p>
              </div>
              {wedding && (
                <Link href={`/weddings/${wedding.id}`} className="flex min-h-10 items-center gap-1.5 rounded-full bg-white/10 px-3 text-sm text-white ring-1 ring-white/15 hover:bg-white/15">
                  <Gem className="size-4 text-brass" aria-hidden /> {wedding.name}
                </Link>
              )}
            </div>
          </div>
          <dl className="grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-4">
            <Info icon={<Phone className="size-4" />} label="Phone"><a href={`tel:${r.phone}`} className="hover:underline">{fmtPhone(r.phone)}</a></Info>
            <Info icon={<Mail className="size-4" />} label="Email">{r.email ? <a href={`mailto:${r.email}`} title={r.email} className="block truncate hover:underline">{r.email}</a> : <span className="text-muted">None</span>}</Info>
            <Info icon={<CalendarDays className="size-4" />} label="Pickup → due">{fmtDate(r.pickupDate)} → <strong>{fmtDate(r.dueDate)}</strong>{r.status === "out" && <span className="block text-sm text-muted">Due {relDays(r.daysToDue)}</span>}</Info>
            <Info icon={<CreditCard className="size-4" />} label="Card on file">{r.cardLast4 ? `${r.cardBrand ?? "Card"} ···· ${r.cardLast4}` : <span className="text-muted">No card</span>}{r.cardLast4 && isTestModeCard(r.squareCardId, r.squareCustomerId) && <span className="block text-sm text-bad">Test-mode card: replace before charging</span>}
              {inSquare && (
                <a href={inSquare.url} target="_blank" rel="noopener noreferrer" className="mt-1 block text-sm text-muted hover:underline">
                  In Square as <span className="font-medium text-ink">{inSquare.name}</span>{!sameName && " (matched by phone or email)"} ↗
                </a>
              )}</Info>
          </dl>
        </Card>
      </FadeIn>

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem] [&>*]:min-w-0">
        <section aria-labelledby="h-activity">
          <SectionTitle count={messages.length}><span id="h-activity">Activity</span></SectionTitle>
          <Timeline messages={messages} />
        </section>
        <aside className="order-first space-y-4 lg:order-none">
          <RentalActions r={r} />
          <OutsidePayments items={outside} squareUrl={inSquare?.url} />
          <PaymentCard id={r.id} {...paymentSummary(r)} cardIsTest={r.cardIsTest} refunded={r.refundedAmount ?? 0} last4={r.cardLast4} packageName={PACKAGES.find((p) => p.id === r.packageId)?.name} rate={feeRate(r)} />
          <PaymentsPanel id={r.id} name={r.customerName} payments={r.payments ?? []} cardLast4={r.cardLast4} cardBrand={r.cardBrand} cardIsTest={isTestModeCard(r.squareCardId, r.squareCustomerId)}
            legacyPaid={Math.max(0, Math.round(((r.paidAmount ?? 0) + r.lateFeeCharged - (r.payments ?? []).reduce((t, p) => t + p.amount, 0)) * 100) / 100)}
            square={{ mode: config.payments, appId: process.env.NEXT_PUBLIC_SQUARE_APP_ID ?? "", locationId: process.env.SQUARE_LOCATION_ID ?? "", env: process.env.SQUARE_ENV === "production" ? "production" : "sandbox" }} />
          {(r.fee.amount > 0 || r.lateFeeCharged > 0) && <FeeCard amount={r.fee.amount} daysLate={r.fee.daysLate} charged={r.lateFeeCharged} due={r.fee.due} rate={feeRate(r)} />}
          <MeasurementsCard id={r.id} measurements={r.measurements} measureUrl={measureUrl} />
        </aside>
      </div>
    </div>
  );
}

function Info({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="bg-white px-5 py-4 sm:px-7">
      <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-muted"><span aria-hidden>{icon}</span>{label}</dt>
      <dd className="mt-1">{children}</dd>
    </div>
  );
}

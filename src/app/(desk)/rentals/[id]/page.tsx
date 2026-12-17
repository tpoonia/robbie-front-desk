import Link from "next/link";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { ArrowLeft, CalendarDays, CreditCard, Gem, Mail, Phone, Ruler } from "lucide-react";
import { getStore } from "@/lib/services/store";
import { today } from "@/lib/ops";
import { rentalView } from "@/lib/server/views";
import { StatusBadge } from "@/components/status";
import { RentalActions } from "@/components/rental-actions";
import { Timeline } from "@/components/timeline";
import { CopyLink } from "@/components/copy-link";
import { FadeIn } from "@/components/motion";
import { Card, SectionTitle } from "@/components/ui";
import { fmtDate, fmtPhone, money, relDays } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function RentalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const store = getStore();
  const r0 = await store.getRental(id);
  if (!r0) notFound();
  const day = await today();
  const r = rentalView(r0, day);
  const [messages, wedding] = await Promise.all([store.listMessages(id), r.weddingId ? store.getWedding(r.weddingId) : undefined]);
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
                <StatusBadge status={r.display} className="bg-white/95" />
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
            <Info icon={<CreditCard className="size-4" />} label="Card on file">{r.cardLast4 ? `${r.cardBrand ?? "Card"} ···· ${r.cardLast4}` : <span className="text-muted">No card</span>}</Info>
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
          {(r.fee.amount > 0 || r.lateFeeCharged > 0) && (
            <Card className="p-5">
              <p className="text-sm font-semibold uppercase tracking-[0.08em] text-ink-soft">Late fee</p>
              <p className="font-display mt-2 text-3xl text-bad">{money(r.fee.amount)}</p>
              <p className="text-sm text-muted">{r.fee.daysLate} day{r.fee.daysLate === 1 ? "" : "s"} × $40{r.fee.daysLate >= 10 ? " (capped)" : ""}</p>
              {r.lateFeeCharged > 0 && <p className="mt-2 text-sm text-good">{money(r.lateFeeCharged)} already charged</p>}
            </Card>
          )}
          {measureUrl && (
            <Card className="p-5">
              <p className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.08em] text-ink-soft"><Ruler className="size-4" aria-hidden /> Measurements</p>
              {r.measurements?.submittedAt ? (
                <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
                  {(["chest", "waist", "inseam", "sleeve", "neck", "shoe"] as const).map((k) => (
                    <div key={k} className="rounded-lg bg-paper p-2">
                      <dt className="text-xs capitalize text-muted">{k}</dt>
                      <dd className="font-semibold tabular-nums">{r.measurements?.[k] || "—"}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="mt-2 text-sm text-muted">Not received yet. Send this private link to the groomsman:</p>
              )}
              <CopyLink url={measureUrl} />
            </Card>
          )}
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

import Link from "next/link";
import { AlertTriangle, ArrowRight, CalendarClock, MessageSquareWarning, PackageCheck, Shirt, Sparkles } from "lucide-react";
import { getStore } from "@/lib/services/store";
import { today } from "@/lib/ops";
import { rentalView } from "@/lib/server/views";
import { RentalRow } from "@/components/rental-row";
import { ChargeButton } from "@/components/charge-button";
import { FadeIn, Stagger, StaggerItem } from "@/components/motion";
import { ButtonLink, Card, EmptyState, SectionTitle } from "@/components/ui";
import { BlurText, BorderBeam, CountUp, TiltCard } from "@/components/fx";
import { GarmentArt } from "@/components/art/garments";
import { fmtDate, fmtTime, money } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function TodayPage() {
  const day = await today();
  const store = getStore();
  const [rentals, messages] = await Promise.all([store.listRentals(), store.listMessages()]);
  const views = rentals.map((r) => rentalView(r, day));
  const overdue = views.filter((r) => r.display === "overdue").sort((a, b) => b.fee.daysLate - a.fee.daysLate);
  const dueToday = views.filter((r) => r.display === "due-today");
  const pickups = views.filter((r) => (r.display === "reserved" || r.display === "ready") && r.pickupDate <= day);
  const missed = views.filter((r) => r.display === "missed");
  const soon = views.filter((r) => r.display === "out" && r.daysToDue <= 2);
  const out = views.filter((r) => r.status === "out");
  const flagged = messages.filter((m) => m.status === "flagged").reverse();
  const names = Object.fromEntries(rentals.map((r) => [r.id, r.customerName]));
  const owed = overdue.reduce((s, r) => s + r.fee.due, 0);
  const hour = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone: "America/New_York" }).format(new Date()));
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  const stats = [
    { label: "Out with customers", value: out.length, icon: Shirt, tone: "text-ink", href: "/rentals?f=out" },
    { label: "Due back today", value: dueToday.length, icon: CalendarClock, tone: "text-warn", href: "/rentals?f=due-today" },
    { label: "Overdue", value: overdue.length, icon: AlertTriangle, tone: "text-bad", href: "/rentals?f=overdue", note: owed ? `${money(owed)} to collect` : undefined },
    { label: "Needs you", value: flagged.length, icon: MessageSquareWarning, tone: "text-brass-2", href: "/inbox" },
  ];

  return (
    <div className="space-y-8">
      <FadeIn className="relative">
        <div className="pointer-events-none absolute -top-8 right-0 hidden h-40 w-64 items-start justify-end gap-6 text-brass/45 md:flex" aria-hidden>
          <GarmentArt kind="jacket" className="h-32" />
          <GarmentArt kind="trousers" className="h-36" delay={0.35} />
        </div>
        <p className="text-sm font-medium text-brass-2">{fmtDate(day, { weekday: "long", month: "long", day: "numeric" })}</p>
        <h1 className="font-display mt-1 text-3xl sm:text-4xl"><BlurText text={`${greet}.`} delay={0.1} /></h1>
        <p className="mt-1.5 text-muted">
          {overdue.length + dueToday.length + flagged.length === 0 ? "Nothing urgent. Every rental is on track." : "Here's what needs you today. Reminders and calls go out on their own."}
        </p>
      </FadeIn>

      <Stagger className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <StaggerItem key={s.label}>
            <Link href={s.href} className="group block h-full">
              <TiltCard className="h-full rounded-2xl">
              <Card className="h-full p-4 transition-shadow group-hover:shadow-lift sm:p-5">
                <s.icon className={`size-5 ${s.tone}`} aria-hidden />
                <p className="font-display mt-3 text-3xl sm:text-4xl"><CountUp value={s.value} /></p>
                <p className="mt-0.5 text-sm text-muted">{s.label}</p>
                {s.note && <p className="mt-1 text-xs font-semibold text-bad">{s.note}</p>}
              </Card>
              </TiltCard>
            </Link>
          </StaggerItem>
        ))}
      </Stagger>

      <div className="grid gap-8 xl:grid-cols-[1fr_22rem] [&>*]:min-w-0">
        <div className="space-y-8">
          <section aria-labelledby="h-overdue">
            <SectionTitle count={overdue.length}><span id="h-overdue">Overdue</span></SectionTitle>
            {overdue.length ? (
              <Stagger className="relative space-y-2.5 rounded-[1.1rem] p-1.5 ring-1 ring-bad/15">
                <BorderBeam />
                {overdue.map((r) => (
                  <StaggerItem key={r.id} className="relative">
                    <RentalRow r={r} extra={<ChargeButton id={r.id} amount={r.fee.due} last4={r.cardLast4} name={r.customerName} blocked={r.cardIsTest} />} />
                  </StaggerItem>
                ))}
              </Stagger>
            ) : (
              <EmptyState icon={<PackageCheck className="size-5" />} title="Nothing overdue" body="Every rental that was due has come back." />
            )}
          </section>

          <section aria-labelledby="h-due">
            <SectionTitle count={dueToday.length}><span id="h-due">Due back today</span></SectionTitle>
            {dueToday.length ? (
              <Stagger className="space-y-2.5">
                {dueToday.map((r) => <StaggerItem key={r.id} className="relative"><RentalRow r={r} /></StaggerItem>)}
              </Stagger>
            ) : (
              <EmptyState icon={<CalendarClock className="size-5" />} title="No returns due today" />
            )}
          </section>

          <section aria-labelledby="h-pick">
            <SectionTitle count={pickups.length}><span id="h-pick">Picking up</span></SectionTitle>
            {pickups.length ? (
              <Stagger className="space-y-2.5">
                {pickups.map((r) => <StaggerItem key={r.id} className="relative"><RentalRow r={r} /></StaggerItem>)}
              </Stagger>
            ) : (
              <EmptyState icon={<Shirt className="size-5" />} title="No pickups today" />
            )}
          </section>

          {missed.length > 0 && (
            <section aria-labelledby="h-missed">
              <SectionTitle count={missed.length}><span id="h-missed">Pickup missed</span></SectionTitle>
              <p className="-mt-1 mb-3 text-sm text-muted">Booked but never collected, and the return date has passed. No late fee applies. Open each one to call the customer or cancel the booking (refund the deposit there if it isn&apos;t kept).</p>
              <Stagger className="space-y-2.5">
                {missed.map((r) => <StaggerItem key={r.id} className="relative"><RentalRow r={r} /></StaggerItem>)}
              </Stagger>
            </section>
          )}

          {soon.length > 0 && (
            <section aria-labelledby="h-soon">
              <SectionTitle count={soon.length}><span id="h-soon">Due in the next 2 days</span></SectionTitle>
              <Stagger className="space-y-2.5">
                {soon.map((r) => <StaggerItem key={r.id} className="relative"><RentalRow r={r} /></StaggerItem>)}
              </Stagger>
            </section>
          )}
        </div>

        <aside className="space-y-4" aria-labelledby="h-replies">
          <SectionTitle count={flagged.length} action={<Link href="/inbox" className="flex min-h-10 items-center gap-1 text-sm font-medium text-brass-2 hover:underline">Inbox <ArrowRight className="size-4" aria-hidden /></Link>}>
            <span id="h-replies">Needs you</span>
          </SectionTitle>
          {flagged.length ? (
            <Stagger className="space-y-2.5">
              {flagged.slice(0, 4).map((m) => (
                <StaggerItem key={m.id}>
                  <Link href="/inbox" className="block">
                    <Card className="p-4 transition hover:shadow-lift">
                      <div className="flex items-center justify-between gap-2 text-xs text-muted">
                        <span className="font-semibold text-ink">{m.rentalId ? names[m.rentalId] : m.from}</span>
                        <span>{fmtTime(m.at)}</span>
                      </div>
                      <p className={`mt-1.5 line-clamp-2 text-[15px] ${m.channel === "note" ? "text-bad" : ""}`}>{m.channel === "note" ? m.body : <>&ldquo;{m.body}&rdquo;</>}</p>
                      {m.ai && m.channel !== "note" && (
                        <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-brass-2">
                          <Sparkles className="size-3.5" aria-hidden /> {m.ai.reason}, reply drafted
                        </p>
                      )}
                    </Card>
                  </Link>
                </StaggerItem>
              ))}
            </Stagger>
          ) : (
            <EmptyState icon={<Sparkles className="size-5" />} title="All caught up" body="The AI answers simple questions and flags the rest here." />
          )}
          <Card className="weave overflow-hidden p-5 text-white">
            <p className="font-display text-lg">Log a rental</p>
            <p className="mt-1 text-sm text-white/70">Customer, items, dates and card, saved to Square and Monday.com in one step.</p>
            <ButtonLink href="/rentals/new" variant="brass" className="mt-4 w-full">New rental</ButtonLink>
          </Card>
        </aside>
      </div>
    </div>
  );
}

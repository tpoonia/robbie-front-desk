import Link from "next/link";
import { CalendarHeart, ChevronRight, Gem } from "lucide-react";
import { getStore } from "@/lib/services/store";
import { today } from "@/lib/ops";
import { daysUntil } from "@/lib/domain/rules";
import { NewWeddingForm } from "@/components/new-wedding-form";
import { FadeIn, Stagger, StaggerItem } from "@/components/motion";
import { Card, EmptyState } from "@/components/ui";
import { fmtDate, relDays } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata = { title: "Weddings" };

export default async function WeddingsPage() {
  const store = getStore();
  const [day, weddings, rentals] = await Promise.all([today(), store.listWeddings(), store.listRentals()]);
  return (
    <div className="space-y-6">
      <FadeIn>
        <h1 className="font-display text-3xl sm:text-4xl">Wedding parties</h1>
        <p className="mt-1 text-muted">Every groomsman in one place: measured, paid, picked up, returned.</p>
      </FadeIn>
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem] [&>*]:min-w-0">
        {weddings.length ? (
          <Stagger className="space-y-3">
            {weddings.map((w) => {
              const members = rentals.filter((r) => r.weddingId === w.id);
              const steps = members.length * 4;
              const doneSteps = members.reduce((s, r) => s + (r.measurements?.submittedAt ? 1 : 0) + (r.cardLast4 ? 1 : 0) + (r.status === "out" || r.status === "returned" ? 1 : 0) + (r.status === "returned" ? 1 : 0), 0);
              const pct = steps ? Math.round((doneSteps / steps) * 100) : 0;
              return (
                <StaggerItem key={w.id}>
                  <Link href={`/weddings/${w.id}`} className="block">
                    <Card className="group p-5 transition hover:-translate-y-0.5 hover:shadow-lift">
                      <div className="flex items-start gap-4">
                        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brass-soft text-brass-2"><Gem className="size-5" aria-hidden /></span>
                        <div className="min-w-0 flex-1">
                          <p className="font-display text-xl">{w.name}</p>
                          <p className="text-sm text-muted">{fmtDate(w.weddingDate, { weekday: "long", month: "long", day: "numeric" })} · {relDays(daysUntil(w.weddingDate, day))} · {members.length} in party</p>
                          <div className="mt-3 h-2 overflow-hidden rounded-full bg-paper-2" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Party progress">
                            <div className="h-full rounded-full bg-brass transition-[width] duration-700" style={{ width: `${pct}%` }} />
                          </div>
                          <p className="mt-1.5 text-xs text-muted">{pct}% of party steps done</p>
                        </div>
                        <ChevronRight className="size-5 text-muted transition group-hover:translate-x-0.5" aria-hidden />
                      </div>
                    </Card>
                  </Link>
                </StaggerItem>
              );
            })}
          </Stagger>
        ) : (
          <EmptyState icon={<CalendarHeart className="size-5" />} title="No wedding parties yet" body="Add one to track every groomsman together." />
        )}
        <NewWeddingForm />
      </div>
    </div>
  );
}

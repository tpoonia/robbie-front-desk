import Link from "next/link";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { ArrowLeft, CalendarHeart, Phone, Plus, Scissors } from "lucide-react";
import { getStore } from "@/lib/services/store";
import { today } from "@/lib/ops";
import { daysUntil } from "@/lib/domain/rules";
import { partyMembers } from "@/lib/party";
import { PartyGrid } from "@/components/party-grid";
import { CopyLink } from "@/components/copy-link";
import { FadeIn } from "@/components/motion";
import { ButtonLink, Card, SectionTitle } from "@/components/ui";
import { fmtDate, fmtPhone, relDays } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function WeddingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const store = getStore();
  const w = await store.getWedding(id);
  if (!w) notFound();
  const [day, rentals] = await Promise.all([today(), store.listRentals()]);
  const members = partyMembers(w, rentals);
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  const missing = members.filter((m) => !m.measured).length;
  return (
    <div className="space-y-6">
      <Link href="/weddings" className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-muted hover:text-ink"><ArrowLeft className="size-4" aria-hidden /> All weddings</Link>
      <FadeIn>
        <Card className="weave overflow-hidden p-6 text-white sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brass">Wedding party</p>
          <h1 className="font-display mt-2 text-3xl sm:text-4xl">{w.name}</h1>
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/75">
            <span className="flex items-center gap-1.5"><CalendarHeart className="size-4" aria-hidden /> {fmtDate(w.weddingDate, { weekday: "long", month: "long", day: "numeric" })} ({relDays(daysUntil(w.weddingDate, day))})</span>
            {w.fittingDate && <span className="flex items-center gap-1.5"><Scissors className="size-4" aria-hidden /> Fitting party {fmtDate(w.fittingDate)}</span>}
            <span className="flex items-center gap-1.5"><Phone className="size-4" aria-hidden /> {w.groomName} · {fmtPhone(w.groomPhone)}</span>
          </div>
        </Card>
      </FadeIn>
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem] [&>*]:min-w-0">
        <section aria-labelledby="h-party">
          <SectionTitle count={members.length} action={<ButtonLink href={`/rentals/new?wedding=${w.id}`} variant="outline" icon={<Plus className="size-4" aria-hidden />}>Add groomsman</ButtonLink>}>
            <span id="h-party">The party</span>
          </SectionTitle>
          <PartyGrid members={members} linkable />
        </section>
        <aside className="space-y-4">
          <Card className="p-5">
            <p className="text-sm font-semibold uppercase tracking-[0.08em] text-ink-soft">Groom&apos;s status page</p>
            <p className="mt-2 text-sm text-muted">Send this to {w.groomName.split(" ")[0]} so he can see who still needs to get measured or pick up. No phone numbers or card details are shown.</p>
            <CopyLink url={`${origin}/status/${w.statusToken}`} />
          </Card>
          {missing > 0 && (
            <Card className="border-warn/30 bg-warn-soft p-5">
              <p className="font-semibold text-warn">{missing} still to be measured</p>
              <p className="mt-1 text-sm text-ink-soft">Open each groomsman&apos;s rental to copy his private measurement link.</p>
            </Card>
          )}
        </aside>
      </div>
    </div>
  );
}

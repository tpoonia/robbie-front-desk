import { CustomerLinkMissing } from "@/components/customer-link-missing";
import { getStore } from "@/lib/services/store";
import { partyMembers } from "@/lib/party";
import { PartyGrid } from "@/components/party-grid";
import { fmtDate } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata = { title: "Wedding party status" };

export default async function GroomStatus({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const store = getStore();
  const w = await store.findWeddingByToken(token);
  if (!w) return <CustomerLinkMissing />;
  const members = partyMembers(w, await store.listRentals());
  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:py-16">
      <p className="font-display text-2xl">Robbie <span className="text-brass">&amp;</span> Co.</p>
      <h1 className="font-display mt-8 text-3xl sm:text-4xl">{w.name}</h1>
      <p className="mt-1 text-muted">{fmtDate(w.weddingDate, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}{w.fittingDate ? ` · Fitting party ${fmtDate(w.fittingDate)}` : ""}</p>
      <div className="mt-8"><PartyGrid members={members} /></div>
      <p className="mt-6 text-sm text-muted">Questions? Call us at (212) 904-1384. 149 West 36th Street, New York.</p>
    </main>
  );
}

import { getStore } from "@/lib/services/store";
import { InboxList } from "@/components/inbox-list";
import { FadeIn } from "@/components/motion";

export const dynamic = "force-dynamic";
export const metadata = { title: "Inbox" };

export default async function InboxPage() {
  const store = getStore();
  const [messages, rentals] = await Promise.all([store.listMessages(), store.listRentals()]);
  const names = Object.fromEntries(rentals.map((r) => [r.id, r.customerName]));
  const incoming = messages.filter((m) => (m.direction === "in" && m.channel === "sms") || (m.channel === "note" && m.key?.startsWith("payfail:"))).reverse().map((m) => ({ ...m, customerName: m.rentalId ? names[m.rentalId] : undefined }));
  const replies = Object.fromEntries(
    incoming.map((m) => [m.id, messages.find((o) => o.direction === "out" && o.rentalId === m.rentalId && o.channel === "sms" && o.at > m.at && (o.key === "ai-reply" || o.key === "staff-reply"))?.body]),
  );
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <FadeIn>
        <h1 className="font-display text-3xl sm:text-4xl">Inbox</h1>
        <p className="mt-1 text-muted">Customer texts and payment problems. The AI answers simple questions on its own and drafts a reply for everything else.</p>
      </FadeIn>
      <InboxList items={incoming} replies={replies} />
    </div>
  );
}

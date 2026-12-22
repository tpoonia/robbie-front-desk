import { CustomerLinkMissing } from "@/components/customer-link-missing";
import { getStore } from "@/lib/services/store";
import { MeasureForm } from "@/components/measure-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your measurements" };

export default async function MeasurePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const store = getStore();
  const r = await store.findRentalByToken(token);
  if (!r) return <CustomerLinkMissing />;
  const w = r.weddingId ? await store.getWedding(r.weddingId) : undefined;
  return (
    <main className="mx-auto max-w-2xl px-4 py-10 sm:py-16">
      <p className="font-display text-2xl">Robbie <span className="text-brass">&amp;</span> Co.</p>
      <h1 className="font-display mt-8 text-3xl sm:text-4xl">Hi {r.customerName.split(" ")[0]}, send us your measurements</h1>
      <p className="mt-2 text-muted">{w ? `For the ${w.name}. ` : ""}Choose men&apos;s or women&apos;s measurements. Please have a tailor take them; it takes about 10 minutes. We&apos;ll have your outfit ready to ship or pick up.</p>
      <MeasureForm token={token} existing={r.measurements} />
    </main>
  );
}

import { SHOP } from "@/lib/domain/shop";

/** What a customer sees when a measurement or wedding-status link is wrong or no longer works. */
export function CustomerLinkMissing() {
  const tel = `+1${SHOP.phone.replace(/\D/g, "")}`;
  return (
    <main className="grid min-h-dvh place-items-center px-6 text-center">
      <div className="max-w-sm">
        <p className="font-display text-3xl text-ink">Robbie <span className="text-brass">&amp;</span> Co.</p>
        <h1 className="font-display mt-6 text-2xl">This link isn&apos;t working</h1>
        <p className="mt-2 text-muted">It may be mistyped, or it may no longer be active. Please call or text the shop and we&apos;ll send you a new one.</p>
        <a href={`tel:${tel}`} className="mt-6 inline-flex min-h-11 items-center rounded-xl bg-ink px-5 text-sm font-medium text-white">Call {SHOP.phone}</a>
        <p className="mt-4 text-sm text-muted">{SHOP.address}</p>
      </div>
    </main>
  );
}

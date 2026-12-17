import { getStore } from "@/lib/services/store";
import { today } from "@/lib/ops";
import { config } from "@/lib/services/config";
import { NewRentalForm } from "@/components/new-rental-form";
import { FadeIn } from "@/components/motion";

export const dynamic = "force-dynamic";
export const metadata = { title: "New rental" };

export default async function NewRentalPage({ searchParams }: { searchParams: Promise<{ wedding?: string }> }) {
  const [day, weddings, { wedding }] = await Promise.all([today(), getStore().listWeddings(), searchParams]);
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <FadeIn>
        <h1 className="font-display text-3xl sm:text-4xl">New rental</h1>
        <p className="mt-1 text-muted">Saves the customer and card to Square and the rental to Monday.com.</p>
      </FadeIn>
      <NewRentalForm
        today={day}
        weddings={weddings.map((w) => ({ id: w.id, name: w.name }))}
        defaultWedding={wedding}
        square={{
          mode: config.payments,
          appId: process.env.NEXT_PUBLIC_SQUARE_APP_ID ?? "",
          locationId: process.env.SQUARE_LOCATION_ID ?? "",
          env: process.env.SQUARE_ENV === "production" ? "production" : "sandbox",
        }}
      />
    </div>
  );
}

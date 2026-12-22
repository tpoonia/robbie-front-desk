import { getStore } from "@/lib/services/store";
import { today } from "@/lib/ops";
import { rentalView } from "@/lib/server/views";
import { RentalList } from "@/components/rental-list";
import { ButtonLink } from "@/components/ui";
import { FadeIn } from "@/components/motion";
import { Boxes, Plus } from "lucide-react";

export const dynamic = "force-dynamic";
export const metadata = { title: "Rentals" };

export default async function RentalsPage({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const day = await today();
  const { f } = await searchParams;
  const rentals = (await getStore().listRentals()).map((r) => rentalView(r, day));
  return (
    <div className="space-y-6">
      <FadeIn className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl">Rentals</h1>
          <p className="mt-1 text-muted">{rentals.length} rentals on file</p>
        </div>
        <div className="flex gap-2">
          <ButtonLink href="/inventory" variant="outline" icon={<Boxes className="size-4" aria-hidden />}>Inventory</ButtonLink>
          <ButtonLink href="/rentals/new" icon={<Plus className="size-4" aria-hidden />} className="hidden sm:inline-flex">New rental</ButtonLink>
        </div>
      </FadeIn>
      <RentalList rentals={rentals} initialFilter={f} />
    </div>
  );
}

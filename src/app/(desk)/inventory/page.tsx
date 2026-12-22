import { inventory, today } from "@/lib/ops";
import { FadeIn } from "@/components/motion";
import { InventoryTable } from "@/components/inventory-table";

export const dynamic = "force-dynamic";
export const metadata = { title: "Inventory" };

export default async function InventoryPage() {
  const day = await today();
  const styles = await inventory(day, day);
  const out = styles.filter((s) => s.available <= 0).length;
  return (
    <div className="space-y-6">
      <FadeIn>
        <h1 className="font-display text-3xl sm:text-4xl">Inventory</h1>
        <p className="mt-1 max-w-2xl text-muted">
          {styles.length} styles from robbiesuitsnyc.com · {out} out of stock today. Set how many of each you own; the new-rental dropdown only offers styles with one free for the chosen dates.
        </p>
      </FadeIn>
      <InventoryTable initial={styles} />
    </div>
  );
}

import type { Rental, Wedding } from "@/lib/domain/types";
import type { Member } from "@/components/party-grid";

export function partyMembers(w: Wedding, rentals: Rental[]): Member[] {
  return rentals
    .filter((r) => r.weddingId === w.id)
    .sort((a, b) => (a.customerName === w.groomName ? -1 : b.customerName === w.groomName ? 1 : a.customerName.localeCompare(b.customerName)))
    .map((r) => ({
      id: r.id,
      name: r.customerName,
      role: r.customerName === w.groomName ? "Groom" : "Groomsman",
      measured: !!r.measurements?.submittedAt,
      paid: !!r.cardLast4,
      pickedUp: r.status === "out" || r.status === "returned",
      returned: r.status === "returned",
    }));
}

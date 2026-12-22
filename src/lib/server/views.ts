import type { Rental } from "@/lib/domain/types";
import { displayStatus, outstandingFee, daysUntil } from "@/lib/domain/rules";
import { isTestModeCard } from "@/lib/services/payments";

export function rentalView(r: Rental, today: string) {
  return { ...r, display: displayStatus(r, today), fee: outstandingFee(r, today), daysToDue: daysUntil(r.dueDate, today), cardIsTest: isTestModeCard(r.squareCardId, r.squareCustomerId) };
}
export type RentalView = ReturnType<typeof rentalView>;

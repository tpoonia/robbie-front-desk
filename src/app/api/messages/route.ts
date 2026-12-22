import { getStore } from "@/lib/services/store";
import { handle } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/** Recent messages for the demo phone and inbox badge. */
export async function GET() {
  return handle(async () => {
    const store = getStore();
    const [messages, rentals] = await Promise.all([store.listMessages(), store.listRentals()]);
    const names = Object.fromEntries(rentals.map((r) => [r.id, r.customerName]));
    return {
      flagged: messages.filter((m) => m.status === "flagged").length,
      ringing: rentals.filter((r) => r.callOutcome === "ringing").map((r) => ({ rentalId: r.id, name: r.customerName, phone: r.phone, dueDate: r.dueDate })),
      messages: messages.slice(-60).map((m) => ({ ...m, customerName: m.rentalId ? names[m.rentalId] : undefined })),
    };
  });
}

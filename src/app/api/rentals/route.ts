import { z } from "zod";
import { getStore } from "@/lib/services/store";
import { createRental, today } from "@/lib/ops";
import { rentalView } from "@/lib/server/views";
import { handle } from "@/lib/server/http";

export const dynamic = "force-dynamic";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date");
const NewRental = z
  .object({
    customerName: z.string().trim().min(2, "Enter the customer's name").max(80),
    phone: z.string().trim().transform((p) => p.replace(/[^\d+]/g, "")).pipe(z.string().regex(/^\+?1?\d{10}$/, "Enter a 10-digit US phone number")).transform((p) => `+1${p.replace(/\D/g, "").slice(-10)}`),
    email: z.union([z.literal(""), z.string().trim().email("Enter a valid email")]),
    items: z.string().trim().min(2, "List what they're renting").max(400),
    pickupDate: date,
    dueDate: date,
    consent: z.boolean(),
    weddingId: z.string().optional(),
    cardToken: z.string().min(5, "Add a card").max(500),
    demoLast4: z.string().regex(/^\d{4}$/).optional(),
    demoBrand: z.string().max(20).optional(),
  })
  .refine((v) => v.dueDate >= v.pickupDate, { message: "Due date must be on or after pickup", path: ["dueDate"] });

export async function GET() {
  return handle(async () => {
    const day = await today();
    return { today: day, rentals: (await getStore().listRentals()).map((r) => rentalView(r, day)) };
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    const input = NewRental.parse(await req.json());
    const r = await createRental(input);
    return { rental: rentalView(r, await today()) };
  });
}

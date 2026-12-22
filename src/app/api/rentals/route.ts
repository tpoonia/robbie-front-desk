import { z } from "zod";
import { getStore } from "@/lib/services/store";
import { chargeRental, createRental, today } from "@/lib/ops";
import { normalizePhone } from "@/lib/domain/rules";
import { validateMeasurements } from "@/lib/domain/measurements";
import type { Measurements } from "@/lib/domain/types";
import { rentalView } from "@/lib/server/views";
import { handle } from "@/lib/server/http";

export const dynamic = "force-dynamic";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date");
const NewRental = z
  .object({
    customerName: z.string().trim().min(2, "Enter the customer's name").max(80),
    phone: z.string().transform((p, ctx) => {
      const n = normalizePhone(p);
      if (!n) ctx.addIssue({ code: "custom", message: "Enter a 10-digit US number, or an international number starting with +" });
      return n ?? "";
    }),
    email: z.union([z.literal(""), z.string().trim().email("Enter a valid email")]),
    styleId: z.string().max(80).optional(),
    items: z.string().trim().max(400),
    pickupDate: date,
    dueDate: date,
    consent: z.boolean(),
    weddingId: z.string().optional(),
    cardToken: z.string().min(5, "Add a card").max(500),
    cardAuthorized: z.boolean().refine((v) => v, "The customer must authorize charges to the card"),
    demoLast4: z.string().regex(/^\d{4}$/).optional(),
    demoBrand: z.string().max(20).optional(),
    packageId: z.string().max(30).optional(),
    price: z.number().min(0).max(20000).optional(),
    deposit: z.number().min(0).max(20000).optional(),
    lateFeePerDay: z.number().min(0).max(500).optional(),
    measurements: z.record(z.string(), z.string().max(400)).optional(),
    chargeDeposit: z.boolean().optional(),
  })
  .refine((v) => !!v.styleId || v.items.length >= 2, { message: "Pick a style or list what they're renting", path: ["items"] })
  .refine((v) => v.dueDate >= v.pickupDate, { message: "Due date must be on or after pickup", path: ["dueDate"] })
  .refine((v) => (v.deposit ?? 0) <= (v.price ?? 0), { message: "Deposit can't be more than the price", path: ["deposit"] })
  .superRefine((v, ctx) => {
    if (!v.measurements) return;
    const r = validateMeasurements(v.measurements as Measurements);
    if (!r.ok) ctx.addIssue({ code: "custom", path: ["measurements"], message: r.errors.join("; ") });
  });

export async function GET() {
  return handle(async () => {
    const day = await today();
    return { today: day, rentals: (await getStore().listRentals()).map((r) => rentalView(r, day)) };
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    const input = NewRental.parse(await req.json());
    const { chargeDeposit, ...rest } = input;
    let r = await createRental({ ...rest, measurements: rest.measurements as Measurements | undefined });
    // Charge the deposit here, in the same request, so closing the browser can't skip it.
    // If it fails the rental is still saved and an alert goes to the Inbox.
    let deposit: { charged?: number; error?: string } | undefined;
    if (chargeDeposit && (r.deposit ?? 0) > 0) {
      try {
        const res = await chargeRental(r.id, "deposit");
        r = res.rental;
        deposit = { charged: res.charged };
      } catch (e) {
        deposit = { error: (e as Error).message };
      }
    }
    return { rental: rentalView(r, await today()), deposit };
  });
}

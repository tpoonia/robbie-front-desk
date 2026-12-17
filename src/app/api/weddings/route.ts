import { z } from "zod";
import { getStore } from "@/lib/services/store";
import { handle } from "@/lib/server/http";

const Body = z.object({
  name: z.string().trim().min(2).max(80),
  weddingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  groomName: z.string().trim().min(2).max(80),
  groomPhone: z.string().trim().min(7).max(20),
  groomEmail: z.union([z.literal(""), z.string().email()]),
  fittingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
});

export async function GET() {
  return handle(async () => ({ weddings: await getStore().listWeddings() }));
}

export async function POST(req: Request) {
  return handle(async () => {
    const b = Body.parse(await req.json());
    return { wedding: await getStore().createWedding({ ...b, fittingDate: b.fittingDate || undefined }) };
  });
}

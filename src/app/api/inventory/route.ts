import { z } from "zod";
import { addDays } from "@/lib/domain/rules";
import { inventory, setStock, today } from "@/lib/ops";
import { handle } from "@/lib/server/http";

export const dynamic = "force-dynamic";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** GET /api/inventory?pickup=YYYY-MM-DD&due=YYYY-MM-DD → styles with stock and availability. */
export async function GET(req: Request) {
  return handle(async () => {
    const q = new URL(req.url).searchParams;
    const day = await today();
    const pickup = date.safeParse(q.get("pickup")).data ?? day;
    const due = date.safeParse(q.get("due")).data ?? addDays(pickup, 4);
    return { pickup, due, styles: await inventory(pickup, due < pickup ? pickup : due, q.get("exclude") ?? undefined) };
  });
}

const Body = z.object({ styleId: z.string().max(80), stock: z.number().int().min(0).max(999) });

export async function POST(req: Request) {
  return handle(async () => {
    const { styleId, stock } = Body.parse(await req.json());
    await setStock(styleId, stock);
    return { ok: true };
  });
}

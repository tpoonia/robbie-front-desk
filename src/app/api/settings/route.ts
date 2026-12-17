import { z } from "zod";
import { getStore } from "@/lib/services/store";
import { demoClockEnabled } from "@/lib/services/config";
import { today } from "@/lib/ops";
import { handle, ok } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export async function GET() {
  return handle(async () => ({ today: await today(), demoClock: demoClockEnabled() }));
}

const Body = z.object({ demoToday: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable() });

export async function POST(req: Request) {
  if (!demoClockEnabled()) return ok({ error: "Demo clock is off" }, 403);
  return handle(async () => {
    const { demoToday } = Body.parse(await req.json());
    await getStore().setSettings({ demoToday: demoToday ?? undefined });
    return { today: await today() };
  });
}

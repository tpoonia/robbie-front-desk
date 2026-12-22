import { getStore } from "@/lib/services/store";
import { config, demoClockEnabled } from "@/lib/services/config";
import { handle, ok } from "@/lib/server/http";

export async function POST() {
  if (!demoClockEnabled()) return ok({ error: "Demo tools are off" }, 403);
  if (config.store !== "demo") return ok({ error: "Reset only works with demo data" }, 403);
  return handle(async () => {
    await getStore().reset();
    return { ok: true };
  });
}

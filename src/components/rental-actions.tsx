"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { PackageCheck, RotateCcw, ShoppingBag, Undo2 } from "lucide-react";
import type { RentalView } from "@/lib/server/views";
import { Button, Card } from "./ui";
import { ChargeButton } from "./charge-button";
import { useToast } from "./toast";

export function RentalActions({ r }: { r: RentalView }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  async function act(action: "ready" | "pickup" | "return" | "undo-return", msg: string) {
    setBusy(action);
    const res = await fetch(`/api/rentals/${r.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }) });
    const json = await res.json();
    setBusy(null);
    if (!res.ok) return toast({ kind: "error", title: "That didn't work", body: json.error });
    toast({ kind: "success", title: msg });
    router.refresh();
  }
  return (
    <Card className="space-y-2.5 p-5">
      <p className="text-sm font-semibold uppercase tracking-[0.08em] text-ink-soft">Next step</p>
      {r.status === "reserved" && (
        <Button className="w-full" variant="brass" loading={busy === "ready"} onClick={() => act("ready", "Marked ready. Customer has been texted.")} icon={<PackageCheck className="size-4" aria-hidden />}>
          Mark ready for pickup
        </Button>
      )}
      {(r.status === "reserved" || r.status === "ready") && (
        <Button className="w-full" variant={r.status === "ready" ? "brass" : "outline"} loading={busy === "pickup"} onClick={() => act("pickup", "Picked up. Reminders are scheduled.")} icon={<ShoppingBag className="size-4" aria-hidden />}>
          Customer picked up
        </Button>
      )}
      {r.status === "out" && (
        <Button className="w-full" loading={busy === "return"} onClick={() => act("return", "Returned. Reminders stopped and a thank-you was sent.")} icon={<Undo2 className="size-4" aria-hidden />}>
          Mark returned
        </Button>
      )}
      {r.fee.due > 0 && <ChargeButton id={r.id} amount={r.fee.due} last4={r.cardLast4} name={r.customerName} size="md" full blocked={r.cardIsTest} />}
      {r.status === "returned" && r.fee.due === 0 && <p className="text-sm text-good">All done. Nothing owed.</p>}
      {r.status === "returned" && (
        <Button className="w-full" variant="ghost" size="sm" loading={busy === "undo-return"} onClick={() => confirm("Undo the return? The rental goes back to “out” and reminders resume.") && act("undo-return", "Return undone. Reminders resume.")} icon={<RotateCcw className="size-4" aria-hidden />}>
          Marked by mistake? Undo return
        </Button>
      )}
      {r.status === "out" && !r.consent && <p className="text-sm text-warn">No consent on file, so no reminders will be sent.</p>}
    </Card>
  );
}

"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CreditCard } from "lucide-react";
import { Button } from "./ui";
import { useToast } from "./toast";
import { money } from "@/lib/format";

export function ChargeButton({ id, amount, last4, name, size = "sm", full, blocked }: { id: string; amount: number; last4: string; name: string; size?: "sm" | "md"; full?: boolean; blocked?: boolean }) {
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const toast = useToast();
  if (amount <= 0) return null;
  // The card on file was saved in demo mode and isn't in Square: don't offer a charge that can only fail.
  if (blocked)
    return (
      <Button variant="outline" size={size} disabled title="This card was saved in test mode. Replace the card on the rental page first." className={full ? "w-full" : "relative z-10 shrink-0"}>
        {full ? `Replace card to charge ${money(amount)}` : <><span className="hidden sm:inline">Replace card</span> {money(amount)}</>}
      </Button>
    );
  async function charge() {
    if (!confirm(`Charge ${money(amount)} late fee to ${name}'s card ending ${last4}?`)) return;
    setBusy(true);
    const res = await fetch(`/api/rentals/${id}/charge`, { method: "POST" });
    const json = await res.json();
    setBusy(false);
    if (!res.ok) return toast({ kind: "error", title: "Charge failed", body: json.error });
    toast({ kind: "success", title: `Charged ${money(json.charged)}`, body: `Card ending ${last4}. Receipt sent by Square.` });
    router.refresh();
  }
  return (
    <Button variant="danger" size={size} loading={busy} onClick={charge} icon={<CreditCard className="size-4" aria-hidden />} className={full ? "w-full" : "relative z-10 shrink-0"}>
      {full ? `Charge ${money(amount)} late fee` : <><span className="hidden sm:inline">Charge</span> {money(amount)}</>}
    </Button>
  );
}

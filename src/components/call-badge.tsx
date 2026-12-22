import { PhoneCall, PhoneForwarded, PhoneMissed, Voicemail, CheckCircle2 } from "lucide-react";
import type { CallOutcome } from "@/lib/domain/types";
import { cn } from "@/lib/cn";

const MAP: Record<CallOutcome, { label: string; cls: string; Icon: typeof PhoneCall }> = {
  ringing: { label: "Reminder call ringing", cls: "bg-info-soft text-info", Icon: PhoneCall },
  confirmed: { label: "Confirmed by phone", cls: "bg-good-soft text-good", Icon: CheckCircle2 },
  transferred: { label: "Put through to front desk", cls: "bg-brass-soft text-brass-2", Icon: PhoneForwarded },
  voicemail: { label: "Voicemail left", cls: "bg-paper-2 text-ink-soft", Icon: Voicemail },
  "no-answer": { label: "Call not answered", cls: "bg-warn-soft text-warn", Icon: PhoneMissed },
};

export function CallBadge({ outcome, className }: { outcome?: CallOutcome; className?: string }) {
  if (!outcome) return null;
  const { label, cls, Icon } = MAP[outcome];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold", cls, className)}>
      <Icon className="size-3.5" aria-hidden /> {label}
    </span>
  );
}

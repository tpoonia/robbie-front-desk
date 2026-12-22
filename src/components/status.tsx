import type { DisplayStatus } from "@/lib/domain/types";
import { cn } from "@/lib/cn";

const map: Record<DisplayStatus, { label: string; cls: string; dot: string }> = {
  reserved: { label: "Reserved", cls: "bg-info-soft text-info", dot: "bg-info" },
  ready: { label: "Ready for pickup", cls: "bg-brass-soft text-brass-2", dot: "bg-brass" },
  missed: { label: "Pickup missed", cls: "bg-warn-soft text-warn", dot: "bg-warn" },
  out: { label: "Out", cls: "bg-paper-2 text-ink-soft", dot: "bg-ink-soft" },
  "due-today": { label: "Due today", cls: "bg-warn-soft text-warn", dot: "bg-warn" },
  overdue: { label: "Overdue", cls: "bg-bad-soft text-bad", dot: "bg-bad" },
  returned: { label: "Returned", cls: "bg-good-soft text-good", dot: "bg-good" },
  cancelled: { label: "Cancelled", cls: "bg-paper-2 text-muted", dot: "bg-muted" },
};

export function StatusBadge({ status, className }: { status: DisplayStatus; className?: string }) {
  const s = map[status];
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold", s.cls, className)}>
      <span className={cn("size-1.5 rounded-full", s.dot, status === "overdue" && "animate-pulse")} aria-hidden />
      {s.label}
    </span>
  );
}

export const statusLabel = (s: DisplayStatus) => map[s].label;

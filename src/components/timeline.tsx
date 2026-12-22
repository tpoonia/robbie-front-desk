"use client";
import { motion } from "motion/react";
import { AlertCircle, Mail, MessageSquare, NotebookPen, Phone, Sparkles } from "lucide-react";
import type { Message } from "@/lib/domain/types";
import { fmtTime } from "@/lib/format";
import { EmptyState, cn } from "./ui";

const icon = { sms: MessageSquare, email: Mail, call: Phone, note: NotebookPen };
const label = (m: Message) =>
  m.channel === "note" ? (m.body.startsWith("Reminder call") ? "Call result" : m.body.startsWith("Charged") ? "Payment" : m.body.startsWith("Measurements") ? "Measurements" : "Note") : m.channel === "call" ? "Reminder call (day before)" : m.channel === "email" ? `Email · ${m.subject}` : m.direction === "in" ? "Customer texted" : m.key === "ai-reply" ? "AI replied" : m.key === "staff-reply" ? "Staff replied" : "Text sent";

export function Timeline({ messages }: { messages: Message[] }) {
  if (!messages.length) return <EmptyState icon={<MessageSquare className="size-5" />} title="No activity yet" body="Texts, emails, calls and charges will appear here." />;
  return (
    <ol className="relative space-y-3 before:absolute before:bottom-3 before:left-[19px] before:top-3 before:w-px before:bg-line">
      {[...messages].reverse().map((m, i) => {
        const I = icon[m.channel];
        return (
          <motion.li key={m.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(i, 10) * 0.04 }} className="relative flex gap-3">
            <span className={cn("relative z-10 grid size-10 shrink-0 place-items-center rounded-full ring-4 ring-paper", m.status === "failed" ? "bg-bad text-white" : m.direction === "in" ? "bg-info text-white" : m.channel === "note" ? "bg-paper-2 text-ink-soft" : "bg-ink text-white")}>
              {m.status === "failed" ? <AlertCircle className="size-4" aria-hidden /> : <I className="size-4" aria-hidden />}
            </span>
            <div className="min-w-0 flex-1 rounded-2xl border border-line/80 bg-white p-3.5 shadow-card">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <p className="text-sm font-semibold">{label(m)}</p>
                <time dateTime={m.at} className="text-xs text-muted">{fmtTime(m.at)}</time>
              </div>
              <p className="mt-1 whitespace-pre-wrap text-[15px] text-ink-soft">{m.channel === "email" ? m.body.split("\n").slice(2, 4).join(" ") : m.body}</p>
              {m.ai && (
                <p className={cn("mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium", m.ai.kind === "auto" ? "bg-good-soft text-good" : "bg-brass-soft text-brass-2")}>
                  <Sparkles className="size-3.5" aria-hidden /> {m.ai.kind === "auto" ? "Answered by AI" : "Flagged for staff"} · {m.ai.reason}
                </p>
              )}
              {m.status === "failed" && <p className="mt-2 text-sm text-bad">Not delivered: {m.error}</p>}
            </div>
          </motion.li>
        );
      })}
    </ol>
  );
}

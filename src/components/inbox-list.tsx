"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { CheckCheck, Inbox, Send, Sparkles } from "lucide-react";
import type { Message } from "@/lib/domain/types";
import { fmtTime } from "@/lib/format";
import { Button, Card, EmptyState, SectionTitle, cn, inputClass } from "./ui";
import { useToast } from "./toast";

type Item = Message & { customerName?: string };

export function InboxList({ items, replies }: { items: Item[]; replies: Record<string, string | undefined> }) {
  const flagged = items.filter((m) => m.status === "flagged");
  const done = items.filter((m) => m.status !== "flagged");
  return (
    <div className="space-y-8">
      <section aria-labelledby="h-flag">
        <SectionTitle count={flagged.length}><span id="h-flag">Needs a reply</span></SectionTitle>
        <ul className="space-y-3">
          <AnimatePresence initial={false}>
            {flagged.map((m) => (
              <motion.li key={m.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 40, transition: { duration: 0.25 } }}>
                <FlaggedCard m={m} />
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
        {flagged.length === 0 && <EmptyState icon={<CheckCheck className="size-5" />} title="All caught up" body="Nothing is waiting on staff." />}
      </section>
      <section aria-labelledby="h-done">
        <SectionTitle count={done.length}><span id="h-done">Handled</span></SectionTitle>
        {done.length ? (
          <ul className="space-y-2.5">
            {done.map((m) => (
              <li key={m.id}>
                <Card className="p-4">
                  <Head m={m} />
                  <p className="mt-1.5 text-[15px]">&ldquo;{m.body}&rdquo;</p>
                  {replies[m.id] && <p className="mt-2 rounded-xl bg-paper px-3 py-2 text-sm text-ink-soft">↳ {replies[m.id]}</p>}
                  {m.ai && <p className={cn("mt-2 inline-flex items-center gap-1.5 text-xs font-medium", m.ai.kind === "auto" ? "text-good" : "text-muted")}><Sparkles className="size-3.5" aria-hidden /> {m.ai.kind === "auto" ? `Answered by AI · ${m.ai.reason}` : "Handled by staff"}</p>}
                </Card>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={<Inbox className="size-5" />} title="No messages yet" />
        )}
      </section>
    </div>
  );
}

function Head({ m }: { m: Item }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
      {m.rentalId ? <Link href={`/rentals/${m.rentalId}`} className="font-semibold hover:underline">{m.customerName}</Link> : <span className="font-semibold">{m.from}</span>}
      <time className="text-xs text-muted" dateTime={m.at}>{fmtTime(m.at)}</time>
    </div>
  );
}

function FlaggedCard({ m }: { m: Item }) {
  const [text, setText] = useState(m.ai?.suggestedReply ?? "");
  const [busy, setBusy] = useState<string | null>(null);
  const router = useRouter();
  const toast = useToast();
  async function go(action: "send" | "dismiss") {
    setBusy(action);
    const res = await fetch(`/api/inbox/${m.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(action === "send" ? { action, text } : { action }) });
    const json = await res.json();
    setBusy(null);
    if (!res.ok) return toast({ kind: "error", title: "Couldn't send", body: json.error });
    toast({ kind: "success", title: action === "send" ? "Reply sent" : "Marked as handled" });
    router.refresh();
  }
  return (
    <Card className="overflow-hidden">
      <div className="p-4 sm:p-5">
        <Head m={m} />
        <p className="font-display mt-2 text-lg leading-snug">&ldquo;{m.body}&rdquo;</p>
        {m.ai && (
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-brass-soft px-2.5 py-1 text-xs font-semibold text-brass-2">
            <Sparkles className="size-3.5" aria-hidden /> Flagged: {m.ai.reason}
          </p>
        )}
      </div>
      <div className="border-t border-line bg-paper/60 p-4 sm:p-5">
        <label htmlFor={`reply-${m.id}`} className="mb-1.5 block text-sm font-medium">Suggested reply <span className="font-normal text-muted">(edit before sending)</span></label>
        <textarea id={`reply-${m.id}`} rows={3} value={text} onChange={(e) => setText(e.target.value)} className={cn(inputClass, "resize-y")} />
        <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="ghost" loading={busy === "dismiss"} onClick={() => go("dismiss")}>Handled another way</Button>
          <Button variant="brass" loading={busy === "send"} disabled={!text.trim()} onClick={() => go("send")} icon={<Send className="size-4" aria-hidden />}>Send reply</Button>
        </div>
      </div>
    </Card>
  );
}

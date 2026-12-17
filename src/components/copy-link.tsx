"use client";
import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function CopyLink({ url, label = "Copy link" }: { url: string; label?: string }) {
  const [ok, setOk] = useState(false);
  return (
    <div className="mt-3 flex items-center gap-2">
      <input readOnly value={url} aria-label="Link" className="min-h-10 min-w-0 flex-1 truncate rounded-lg border border-line bg-paper px-2.5 text-sm text-ink-soft" onFocus={(e) => e.target.select()} />
      <button
        onClick={async () => { await navigator.clipboard.writeText(url).catch(() => {}); setOk(true); setTimeout(() => setOk(false), 1800); }}
        className="flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-sm font-medium hover:bg-paper"
      >
        {ok ? <Check className="size-4 text-good" aria-hidden /> : <Copy className="size-4" aria-hidden />}
        {ok ? "Copied" : label}
      </button>
    </div>
  );
}

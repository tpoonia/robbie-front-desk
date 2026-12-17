"use client";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import { Lock } from "lucide-react";
import { Button, Field, inputClass } from "./ui";

export function LoginForm({ demoHint, storeMode }: { demoHint?: string; storeMode: string }) {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const next = useSearchParams().get("next") || "/";
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const res = await fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: pw }) });
    const json = await res.json();
    if (!res.ok) { setBusy(false); return setErr(json.error); }
    router.replace(next.startsWith("/") ? next : "/");
    router.refresh();
  }
  return (
    <motion.form initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} onSubmit={submit} className="w-full max-w-sm">
      <p className="font-display text-3xl lg:hidden">Robbie <span className="text-brass">&amp;</span> Co.</p>
      <h1 className="font-display mt-6 text-3xl lg:mt-0">Front desk sign in</h1>
      <p className="mt-1 text-muted">Staff only.</p>
      <Field label="Password" htmlFor="pw" error={err ?? undefined} className="mt-8">
        <input id="pw" type="password" autoComplete="current-password" autoFocus value={pw} onChange={(e) => setPw(e.target.value)} className={inputClass} aria-invalid={!!err} />
      </Field>
      <Button type="submit" size="lg" className="mt-5 w-full" loading={busy} icon={<Lock className="size-4" aria-hidden />}>Sign in</Button>
      {demoHint && (
        <p className="mt-6 rounded-xl bg-brass-soft p-3 text-sm text-brass-2">
          Demo password: <code className="font-semibold">{demoHint}</code>. Set <code>STAFF_PASSWORD</code> to change it.{storeMode === "demo" ? " Using sample data." : ""}
        </p>
      )}
    </motion.form>
  );
}

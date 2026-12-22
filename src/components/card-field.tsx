"use client";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { CreditCard, Lock } from "lucide-react";
import { cn, inputClass } from "./ui";
import { brandOf, cvcLength, formatExpiry, maxLength, validateCard, type CardErrors, type CardInput } from "@/lib/domain/card";

export interface CardResult { token: string; last4?: string; brand?: string }
export interface CardHandle { tokenize(): Promise<CardResult> }
export interface SquareConfig { mode: "demo" | "live"; appId: string; locationId: string; env: "sandbox" | "production" }

declare global {
  interface Window {
    Square?: { payments(appId: string, locationId: string): Promise<{ card(): Promise<{ attach(sel: string): Promise<void>; tokenize(): Promise<{ status: string; token?: string; details?: { card?: { last4: string; brand: string } }; errors?: { message: string }[] }>; destroy(): Promise<void> }> }> };
  }
}

export const CardField = forwardRef<CardHandle, { square: SquareConfig; error?: string }>(function CardField({ square, error }, ref) {
  return square.mode === "live" ? <SquareCard ref={ref} square={square} error={error} /> : <DemoCard ref={ref} error={error} />;
});

/** Live: Square's own secure card form. The card number never reaches our server. */
const SquareCard = forwardRef<CardHandle, { square: SquareConfig; error?: string }>(function SquareCard({ square, error }, ref) {
  const card = useRef<Awaited<ReturnType<Awaited<ReturnType<NonNullable<Window["Square"]>["payments"]>>["card"]>> | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  useEffect(() => {
    let cancelled = false;
    const src = square.env === "production" ? "https://web.squarecdn.com/v1/square.js" : "https://sandbox.web.squarecdn.com/v1/square.js";
    const start = async () => {
      try {
        if (!window.Square) {
          await new Promise<void>((res, rej) => {
            const s = document.createElement("script");
            s.src = src;
            s.onload = () => res();
            s.onerror = () => rej(new Error("Square failed to load"));
            document.head.appendChild(s);
          });
        }
        const payments = await window.Square!.payments(square.appId, square.locationId);
        const c = await payments.card();
        if (cancelled) return c.destroy();
        await c.attach("#square-card");
        card.current = c;
        setState("ready");
      } catch {
        if (!cancelled) setState("failed");
      }
    };
    start();
    return () => {
      cancelled = true;
      card.current?.destroy();
    };
  }, [square.appId, square.locationId, square.env]);
  useImperativeHandle(ref, () => ({
    async tokenize() {
      if (!card.current) throw new Error("Card form isn't ready yet");
      const r = await card.current.tokenize();
      if (r.status !== "OK" || !r.token) throw new Error(r.errors?.[0]?.message ?? "Check the card details");
      return { token: r.token, last4: r.details?.card?.last4, brand: r.details?.card?.brand };
    },
  }));
  return (
    <div>
      <div id="square-card" className={cn("min-h-[90px]", state === "loading" && "skeleton rounded-xl")} />
      {state === "failed" && <p className="text-sm text-bad">Square&apos;s card form couldn&apos;t load. Check the Square keys.</p>}
      {error && <p className="mt-1.5 text-sm text-bad">{error}</p>}
      <p className="mt-2 flex items-center gap-1.5 text-xs text-muted"><Lock className="size-3.5" aria-hidden /> Secured by Square. Card details go straight to Square.</p>
    </div>
  );
});

/** Demo: looks and checks like a real card form, but only a fake token and last 4 digits leave the browser. */
const DemoCard = forwardRef<CardHandle, { error?: string }>(function DemoCard({ error }, ref) {
  const [c, setC] = useState<CardInput>({ number: "", exp: "", cvc: "", zip: "" });
  const [errs, setErrs] = useState<CardErrors>({});
  const digits = c.number.replace(/\D/g, "");
  const brand = brandOf(digits);
  const now = new Date();
  const minExp = `${String(now.getMonth() + 1).padStart(2, "0")}/${String(now.getFullYear()).slice(2)}`;
  const set = (k: keyof CardInput, v: string) => { setC((s) => ({ ...s, [k]: v })); setErrs(k === "number" ? {} : (e) => ({ ...e, [k]: undefined })); };
  useImperativeHandle(ref, () => ({
    async tokenize() {
      const v = validateCard(c, new Date());
      setErrs(v.errors);
      if (!v.ok) {
        const first = (["number", "exp", "cvc", "zip"] as const).find((k) => v.errors[k])!;
        document.getElementById(`cc-${first === "number" ? "num" : first === "cvc" ? "cvc" : first}`)?.focus();
        throw new Error(v.errors[first]!);
      }
      return { token: `demo-tok-${crypto.randomUUID()}`, last4: digits.slice(-4), brand: v.brand };
    },
  }));
  const list = (["number", "exp", "cvc", "zip"] as const).map((k) => errs[k]).filter(Boolean) as string[];
  const box = (k: keyof CardInput) => cn(inputClass, "tabular-nums", errs[k] && "border-bad");
  return (
    <div>
      <div className={cn("grid grid-cols-2 gap-2 rounded-2xl border border-line bg-paper/60 p-2 sm:grid-cols-[1fr_6rem_5rem_6rem]", (list.length > 0 || !!error) && "border-bad")}>
        <div className="relative col-span-2 sm:col-span-1">
          <CreditCard className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <label htmlFor="cc-num" className="sr-only">Card number</label>
          <input id="cc-num" inputMode="numeric" autoComplete="cc-number" placeholder="Card number" value={c.number}
            onChange={(e) => { const d = e.target.value.replace(/\D/g, ""); set("number", d.slice(0, maxLength(brandOf(d))).replace(/(\d{4})(?=\d)/g, "$1 ")); }}
            className={cn(box("number"), "pl-9 pr-16")} aria-invalid={!!errs.number} aria-describedby="cc-errors" />
          {digits.length >= 2 && brand !== "CARD" && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold tracking-wide text-muted">{brand}</span>}
        </div>
        <div>
          <label htmlFor="cc-exp" className="sr-only">Expiry, month and year, MM/YY, {minExp} or later</label>
          <input id="cc-exp" inputMode="numeric" autoComplete="cc-exp" placeholder="MM/YY" maxLength={5} value={c.exp}
            onChange={(e) => set("exp", formatExpiry(e.target.value, c.exp))} className={box("exp")} aria-invalid={!!errs.exp} aria-describedby="cc-errors" />
        </div>
        <div>
          <label htmlFor="cc-cvc" className="sr-only">Security code, {cvcLength(brand)} digits</label>
          <input id="cc-cvc" inputMode="numeric" autoComplete="cc-csc" placeholder={brand === "AMEX" ? "CVC (4)" : "CVC"} value={c.cvc}
            onChange={(e) => set("cvc", e.target.value.replace(/\D/g, "").slice(0, cvcLength(brand)))} className={box("cvc")} aria-invalid={!!errs.cvc} aria-describedby="cc-errors" />
        </div>
        <div className="col-span-2 sm:col-span-1">
          <label htmlFor="cc-zip" className="sr-only">Billing ZIP code</label>
          <input id="cc-zip" inputMode="numeric" autoComplete="postal-code" placeholder="ZIP" value={c.zip}
            onChange={(e) => set("zip", e.target.value.replace(/\D/g, "").slice(0, 5))} className={box("zip")} aria-invalid={!!errs.zip} aria-describedby="cc-errors" />
        </div>
      </div>
      <div id="cc-errors" role="alert" className="mt-1.5 space-y-0.5 text-sm text-bad">
        {list.map((m) => <p key={m}>{m}</p>)}
        {!list.length && error && <p>{error}</p>}
      </div>
      <p className="mt-2 flex items-center gap-1.5 text-xs text-muted">
        <Lock className="size-3.5" aria-hidden /> Demo card form. Test card 4111 1111 1111 1111, expiry {minExp} or later, CVC 111, ZIP 94103. When Square is connected, this becomes Square&apos;s secure form.
      </p>
    </div>
  );
});

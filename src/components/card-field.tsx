"use client";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { CreditCard, Lock } from "lucide-react";
import { cn, inputClass } from "./ui";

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

function luhn(num: string) {
  let sum = 0;
  for (let i = 0; i < num.length; i++) {
    let d = Number(num[num.length - 1 - i]);
    if (i % 2) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return num.length >= 13 && sum % 10 === 0;
}
const brandOf = (n: string) => (/^4/.test(n) ? "VISA" : /^(5[1-5]|2[2-7])/.test(n) ? "MASTERCARD" : /^3[47]/.test(n) ? "AMEX" : /^6/.test(n) ? "DISCOVER" : "CARD");

/** Demo: looks like a card form, but only a fake token and last 4 digits leave the browser. */
const DemoCard = forwardRef<CardHandle, { error?: string }>(function DemoCard({ error }, ref) {
  const [num, setNum] = useState("");
  const [exp, setExp] = useState("");
  const [cvc, setCvc] = useState("");
  const [zip, setZip] = useState("");
  const [err, setErr] = useState<string | undefined>();
  const digits = num.replace(/\D/g, "");
  useImperativeHandle(ref, () => ({
    async tokenize() {
      if (!luhn(digits)) { setErr("Enter a valid card number (try 4111 1111 1111 1111)"); throw new Error("Check the card number"); }
      if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(exp)) { setErr("Enter expiry as MM/YY"); throw new Error("Check the expiry date"); }
      if (!/^\d{3,4}$/.test(cvc)) { setErr("Enter the 3 or 4 digit security code"); throw new Error("Check the security code"); }
      setErr(undefined);
      return { token: `demo-tok-${crypto.randomUUID()}`, last4: digits.slice(-4), brand: brandOf(digits) };
    },
  }));
  const shownErr = err ?? error;
  return (
    <div>
      <div className={cn("grid grid-cols-2 gap-2 rounded-2xl border border-line bg-paper/60 p-2 sm:grid-cols-[1fr_6rem_5rem_6rem]", shownErr && "border-bad")}>
        <div className="relative col-span-2 sm:col-span-1">
          <CreditCard className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <label htmlFor="cc-num" className="sr-only">Card number</label>
          <input id="cc-num" inputMode="numeric" autoComplete="off" placeholder="Card number" value={num} onChange={(e) => setNum(e.target.value.replace(/[^\d ]/g, "").replace(/(\d{4})(?=\d)/g, "$1 ").replace(/\s+/g, " ").slice(0, 23))} className={cn(inputClass, "pl-9 tabular-nums")} aria-invalid={!!shownErr} />
        </div>
        <div>
          <label htmlFor="cc-exp" className="sr-only">Expiry (MM/YY)</label>
          <input id="cc-exp" inputMode="numeric" autoComplete="off" placeholder="MM/YY" value={exp} onChange={(e) => { const d = e.target.value.replace(/\D/g, "").slice(0, 4); setExp(d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d); }} className={cn(inputClass, "tabular-nums")} />
        </div>
        <div>
          <label htmlFor="cc-cvc" className="sr-only">Security code</label>
          <input id="cc-cvc" inputMode="numeric" autoComplete="off" placeholder="CVC" value={cvc} onChange={(e) => setCvc(e.target.value.replace(/\D/g, "").slice(0, 4))} className={cn(inputClass, "tabular-nums")} />
        </div>
        <div className="col-span-2 sm:col-span-1">
          <label htmlFor="cc-zip" className="sr-only">ZIP code</label>
          <input id="cc-zip" inputMode="numeric" autoComplete="off" placeholder="ZIP" value={zip} onChange={(e) => setZip(e.target.value.replace(/\D/g, "").slice(0, 5))} className={cn(inputClass, "tabular-nums")} />
        </div>
      </div>
      {shownErr && <p className="mt-1.5 text-sm text-bad" role="alert">{shownErr}</p>}
      <p className="mt-2 flex items-center gap-1.5 text-xs text-muted">
        <Lock className="size-3.5" aria-hidden /> Demo card form. Test card 4111 1111 1111 1111, any future date. When Square is connected, this becomes Square&apos;s secure form.
      </p>
    </div>
  );
});

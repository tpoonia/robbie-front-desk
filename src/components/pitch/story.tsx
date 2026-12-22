"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { ArrowDown, ArrowRight, BellRing, Bot, CalendarClock, CreditCard, Lock, PhoneCall, ShieldCheck, Store } from "lucide-react";
import { PitchPhone } from "./phone";
import { Wardrobe } from "../three/wardrobe";
import { BlurText, CountUp, TiltCard } from "../fx";
import { GarmentArt } from "../art/garments";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const STEPS = [
  { icon: Store, title: "Log the rental once", body: "Customer, items, dates, price, deposit, measurements and card in one screen. The deposit is charged through Square; the rental lands on the Monday.com board." },
  { icon: BellRing, title: "Reminders go out on their own", body: "Texts and emails 4, 3, 2 and 1 days before and on the due date, at 10am. Each one is sent once, only to customers who agreed." },
  { icon: PhoneCall, title: "A call the day before", body: "At 3pm the day before it's due, an automated call reminds them. Press 1 to confirm, or press 2 and the call goes straight to the front desk." },
  { icon: Bot, title: "AI handles the replies", body: "Simple questions like hours, address or the due date get an instant answer. Anything about money, dates or damage goes to staff with a reply drafted." },
  { icon: CreditCard, title: "Late fees, one click", body: "The fee adds up at $40 a day (set per rental), capped at 10 days. Staff approve the charge; Square emails the receipt. Nothing charges on its own." },
];

const CHORES = ["Tracking every return date", "Texting and calling late renters", "Answering the same questions", "Working out late fees", "Chasing groomsmen's measurements"];

export function PitchStory({ monthlyCost, hoursSaved, strip }: { monthlyCost: number; hoursSaved: number | null; strip: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const [rot, setRot] = useState(-18);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.utils.toArray<HTMLElement>("[data-reveal]").forEach((el) => {
          gsap.from(el, { y: 40, opacity: 0, duration: 0.9, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 85%" } });
        });
        gsap.from("[data-chore]", { x: -30, opacity: 0, stagger: 0.12, duration: 0.7, ease: "power2.out", scrollTrigger: { trigger: "#problem", start: "top 65%" } });
        gsap.fromTo("#card-path", { strokeDashoffset: 600 }, { strokeDashoffset: 0, ease: "none", scrollTrigger: { trigger: "#security", start: "top 70%", end: "center 45%", scrub: 1 } });
        gsap.fromTo("#blocked-path", { strokeDashoffset: 300 }, { strokeDashoffset: 0, ease: "none", scrollTrigger: { trigger: "#security", start: "top 60%", end: "center 50%", scrub: 1 } });
        gsap.from("[data-phase]", { y: 50, opacity: 0, rotateX: -25, stagger: 0.15, duration: 0.8, ease: "back.out(1.4)", scrollTrigger: { trigger: "#rollout", start: "top 70%" } });
        gsap.to("#hero-copy", { yPercent: 40, opacity: 0, ease: "none", scrollTrigger: { trigger: "#hero", start: "top top", end: "bottom top", scrub: true } });
      });
      // Step tracking works with or without motion
      const line = window.innerWidth < 1024 ? "80%" : "55%"; // on phones the steps read below the sticky phone
      gsap.utils.toArray<HTMLElement>("[data-step]").forEach((el, i) => {
        ScrollTrigger.create({ trigger: el, start: `top ${line}`, end: `bottom ${line}`, onToggle: (s) => s.isActive && setStep(i) });
      });
      ScrollTrigger.create({ trigger: "#how", start: "top bottom", end: "bottom top", onUpdate: (s) => setRot(-18 + s.progress * 36) });
    },
    { scope: root },
  );

  return (
    <div ref={root} className="bg-paper text-ink">
      {/* Top bar */}
      <header className="fixed inset-x-0 top-0 z-40 flex items-center justify-between px-5 py-3 text-white mix-blend-difference sm:px-8">
        <p className="font-display text-lg">Robbie &amp; Co.</p>
        <Link href="/" className="flex min-h-10 items-center gap-1.5 rounded-full border border-white/40 px-4 text-sm font-medium">Open the live demo <ArrowRight className="size-4" aria-hidden /></Link>
      </header>

      {/* 1. Hero */}
      <section id="hero" className="weave relative isolate flex min-h-dvh items-center justify-center overflow-hidden px-6 text-center text-white">
        <Wardrobe className="absolute inset-0 -z-10" layout="sides" />
        <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,rgb(19_32_58/0.6),transparent_70%)]" />
        <div id="hero-copy" className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-brass">A proposal for Robbie &amp; Co.</p>
          <h1 className="font-display mt-5 text-5xl leading-[1.02] drop-shadow-[0_4px_24px_rgb(0_0_0/0.5)] sm:text-7xl">
            <BlurText text="Every rental, back on time." delay={0.2} />
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-lg text-white/75">An AI front desk that reminds, calls, replies and collects, so the team can focus on fittings.</p>
        </div>
        <ArrowDown className="absolute bottom-8 left-1/2 size-6 -translate-x-1/2 animate-bounce text-white/60" aria-hidden />
      </section>

      {/* 2. Problem */}
      <section id="problem" className="mx-auto grid max-w-6xl items-center gap-12 px-6 py-28 md:grid-cols-[1fr_1.1fr]">
        <div data-reveal>
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-brass-2">Today</p>
          <h2 className="font-display mt-3 text-4xl leading-tight sm:text-5xl">Every return depends on someone remembering to chase it.</h2>
          {hoursSaved !== null && (
            <p className="mt-6 text-lg text-muted">That&apos;s about <strong className="font-display text-3xl text-ink"><CountUp value={hoursSaved} /> hours</strong> a week at the front desk.</p>
          )}
        </div>
        <ul className="space-y-3">
          {CHORES.map((c, i) => (
            <li data-chore key={c} className="flex items-center gap-4 rounded-2xl border border-line bg-white p-4 shadow-card">
              <span className="font-display grid size-10 shrink-0 place-items-center rounded-full bg-paper-2 text-brass-2">{i + 1}</span>
              <span className="text-lg">{c}</span>
              <CalendarClock className="ml-auto size-5 text-muted" aria-hidden />
            </li>
          ))}
        </ul>
      </section>

      {/* 3. How it works: phone stays in view while the steps scroll */}
      <section id="how" className="weave relative text-white">
        <div className="mx-auto max-w-6xl px-6 pt-24">
          <p data-reveal className="text-xs font-semibold uppercase tracking-[0.25em] text-brass">How it works</p>
          <h2 data-reveal className="font-display mt-3 max-w-2xl text-4xl leading-tight sm:text-5xl">One rental, followed from pickup to return.</h2>
        </div>
        <div className="mx-auto grid max-w-6xl gap-10 px-6 pb-24 lg:grid-cols-2">
          <div className="sticky top-12 z-10 order-first -mx-6 flex h-[52svh] items-center justify-center bg-gradient-to-b from-ink from-80% to-transparent py-4 lg:order-last lg:top-0 lg:mx-0 lg:h-dvh lg:bg-none lg:py-6">
            <PitchPhone step={step} rotate={rot} />
          </div>
          <ol className="relative">
            {STEPS.map((s, i) => (
              <li key={s.title} data-step className="flex min-h-[55svh] items-start lg:min-h-[80vh] lg:items-center">
                <div className={`rounded-3xl border p-6 transition-all duration-500 sm:p-8 ${step === i ? "border-brass/50 bg-white/10 opacity-100" : "border-white/10 bg-white/[0.03] opacity-45"}`}>
                  <span className="flex items-center gap-3 text-sm font-semibold uppercase tracking-[0.2em] text-brass">
                    <s.icon className="size-5" aria-hidden /> Step {i + 1}
                  </span>
                  <h3 className="font-display mt-3 text-3xl">{s.title}</h3>
                  <p className="mt-3 text-lg text-white/70">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 4. Security */}
      <section id="security" className="mx-auto max-w-6xl px-6 py-28">
        <div data-reveal className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-brass-2">Security</p>
          <h2 className="font-display mt-3 text-4xl leading-tight sm:text-5xl">The card never touches our app.</h2>
          <p className="mt-4 text-lg text-muted">Square&apos;s own card form sends the card straight to Square. Even if our app were broken into, there would be no card numbers to steal.</p>
        </div>
        <div data-reveal className="mt-12 overflow-hidden rounded-3xl border border-line bg-white p-4 shadow-card sm:p-8">
          <svg viewBox="0 0 900 300" className="w-full" role="img" aria-label="Card details travel from the card form directly to Square, bypassing the app">
            <defs>
              <marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#a77b3c" /></marker>
            </defs>
            <g fontFamily="var(--font-sans)">
              <rect x="20" y="110" width="190" height="80" rx="16" fill="#13203a" />
              <text x="115" y="146" textAnchor="middle" fill="#fff" fontSize="18" fontWeight="600">Card form</text>
              <text x="115" y="170" textAnchor="middle" fill="#ffffffaa" fontSize="13">front desk screen</text>
              <rect x="355" y="20" width="190" height="80" rx="16" fill="#f6f3ec" stroke="#e2dbcd" />
              <text x="450" y="56" textAnchor="middle" fill="#13203a" fontSize="18" fontWeight="600">Our app</text>
              <text x="450" y="80" textAnchor="middle" fill="#5f6b7f" fontSize="13">sees last 4 digits only</text>
              <rect x="690" y="110" width="190" height="80" rx="16" fill="#2f6b4f" />
              <text x="785" y="146" textAnchor="middle" fill="#fff" fontSize="18" fontWeight="600">Square</text>
              <text x="785" y="170" textAnchor="middle" fill="#ffffffcc" fontSize="13">stores the card</text>
              <path id="card-path" d="M212 150 C 380 250, 520 250, 686 150" fill="none" stroke="#a77b3c" strokeWidth="4" strokeDasharray="600" markerEnd="url(#arr)" />
              <path id="blocked-path" d="M180 108 C 220 60, 300 60, 352 60" fill="none" stroke="#a33a2b" strokeWidth="3" strokeDasharray="8 8" opacity="0.7" />
              <g transform="translate(268 52)"><circle r="16" fill="#fff" stroke="#a33a2b" strokeWidth="3" /><path d="M-7 -7L7 7M7 -7L-7 7" stroke="#a33a2b" strokeWidth="3" /></g>
              <text x="450" y="268" textAnchor="middle" fill="#a77b3c" fontSize="15" fontWeight="600">card details go straight to Square</text>
            </g>
          </svg>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {[{ i: Lock, t: "Staff sign-in, sessions expire" }, { i: ShieldCheck, t: "Every charge needs a click, and is capped" }, { i: Bot, t: "The AI can't charge, refund or waive fees" }].map(({ i: I, t }) => (
              <p key={t} className="flex items-center gap-2.5 rounded-xl bg-paper p-3 text-sm"><I className="size-4 shrink-0 text-good" aria-hidden />{t}</p>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Weddings + lookbook */}
      <section className="bg-paper-2/60 py-24">
        <div data-reveal className="mx-auto max-w-6xl px-6">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-brass-2">Weddings</p>
          <h2 className="font-display mt-3 max-w-2xl text-4xl leading-tight sm:text-5xl">The whole wedding party in one view.</h2>
          <p className="mt-4 max-w-2xl text-lg text-muted">Who&apos;s measured, paid, picked up and returned. Out-of-town groomsmen send measurements from their phone; the groom gets a link to chase his own party.</p>
        </div>
        <div className="mt-12">{strip}</div>
      </section>

      {/* 6. Cost */}
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-6 py-28 md:grid-cols-2">
        <div data-reveal>
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-brass-2">Running cost</p>
          <h2 className="font-display mt-3 text-4xl leading-tight sm:text-5xl">About <CountUp value={monthlyCost} prefix="$" /> a month.</h2>
          <p className="mt-4 text-lg text-muted">Texts, calls, hosting and AI at around 300 rentals a month. Square and Monday.com are already paid for.</p>
          <p className="mt-3 text-sm text-muted">Plus about $20 once to register the shop&apos;s texting number with US carriers. Square&apos;s usual card fees apply as today.</p>
        </div>
        <TiltCard className="rounded-3xl">
          <div data-reveal className="group rounded-3xl bg-ink p-8 text-white shadow-lift">
            {[["Texts and calls (Twilio)", "$30–40"], ["Hosting (Vercel Pro)", "$20"], ["AI replies (Claude)", "a few dollars"], ["Email", "$0–20"], ["Square, Monday.com", "already paid"]].map(([k, v]) => (
              <p key={k} className="flex justify-between border-b border-white/10 py-3 text-white/80 last:border-0"><span>{k}</span><span className="font-semibold text-white">{v}</span></p>
            ))}
          </div>
        </TiltCard>
      </section>

      {/* 7. Rollout */}
      <section id="rollout" className="weave py-24 text-white">
        <div className="mx-auto max-w-6xl px-6">
          <h2 data-reveal className="font-display text-4xl leading-tight sm:text-5xl">Live in weeks, not months.</h2>
          <div className="mt-12 grid gap-4 [perspective:1000px] md:grid-cols-3">
            {[
              ["Now", "Working demo", "Everything you've seen, running on test accounts."],
              ["After your yes", "Go live", "Switch to Robbie's Square and Monday.com, register the texting number, train the front desk, run beside the old way for 2 weeks."],
              ["Next", "Grow it", "An AI phone line for incoming calls, review requests after returns, a weekly summary for Rob."],
            ].map(([k, t, b]) => (
              <div data-phase key={t} className="rounded-3xl border border-white/10 bg-white/5 p-6">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brass">{k}</p>
                <p className="font-display mt-2 text-2xl">{t}</p>
                <p className="mt-2 text-white/70">{b}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8. Close */}
      <section className="relative overflow-hidden px-6 py-32 text-center">
        <div className="pointer-events-none absolute inset-y-0 left-[4%] hidden items-center text-brass/40 md:flex" aria-hidden><GarmentArt kind="jacket" className="h-72" /></div>
        <div className="pointer-events-none absolute inset-y-0 right-[4%] hidden items-center text-brass/40 md:flex" aria-hidden><GarmentArt kind="trousers" className="h-80" delay={0.4} /></div>
        <h2 data-reveal className="font-display mx-auto max-w-3xl text-4xl leading-tight sm:text-6xl">Plug in your accounts, and it goes live.</h2>
        <div data-reveal className="mt-10 flex flex-col justify-center gap-3 sm:flex-row">
          <Link href="/" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brass px-7 font-medium text-white shadow-lift hover:bg-brass-2">Open the live demo <ArrowRight className="size-4" aria-hidden /></Link>
        </div>
        <p className="mt-16 text-sm text-muted">Robbie &amp; Co. Men&apos;s Shop · 149 West 36th Street, New York</p>
      </section>
    </div>
  );
}

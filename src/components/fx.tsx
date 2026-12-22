"use client";
import { useEffect, useRef, useState } from "react";
import { animate, motion, useInView, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import { cn } from "@/lib/cn";

/** Number that counts up when it scrolls into view. */
export function CountUp({ value, prefix = "", suffix = "", duration = 1.2, className }: { value: number; prefix?: string; suffix?: string; duration?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(0); // same on server and client; the effect fills in the value
  useEffect(() => {
    if (!inView) return;
    if (reduce) return setShown(value);
    const c = animate(0, value, { duration, ease: [0.22, 1, 0.36, 1], onUpdate: (v) => setShown(Math.round(v)) });
    return () => c.stop();
  }, [inView, value, duration, reduce]);
  return (
    <span ref={ref} className={cn("tabular-nums", className)}>
      {prefix}{shown.toLocaleString("en-US")}{suffix}
    </span>
  );
}

/** Card that tilts in 3D toward the cursor (mouse/trackpad only). */
export function TiltCard({ children, className, max = 9 }: { children: React.ReactNode; className?: string; max?: number }) {
  const reduce = useReducedMotion();
  const x = useMotionValue(0.5);
  const y = useMotionValue(0.5);
  const rx = useSpring(useTransform(y, [0, 1], [max, -max]), { stiffness: 220, damping: 18 });
  const ry = useSpring(useTransform(x, [0, 1], [-max, max]), { stiffness: 220, damping: 18 });
  const glare = useTransform([x, y], ([gx, gy]) => `radial-gradient(240px circle at ${(gx as number) * 100}% ${(gy as number) * 100}%, rgb(255 255 255 / 0.55), transparent 60%)`);
  const [fine, setFine] = useState(false);
  useEffect(() => setFine(window.matchMedia("(hover: hover) and (pointer: fine)").matches), []);
  const on = fine && !reduce;
  return (
    <motion.div
      className={cn("relative [transform-style:preserve-3d]", className)}
      style={on ? { rotateX: rx, rotateY: ry, transformPerspective: 800 } : undefined}
      onPointerMove={(e) => {
        if (!on) return;
        const r = e.currentTarget.getBoundingClientRect();
        x.set((e.clientX - r.left) / r.width);
        y.set((e.clientY - r.top) / r.height);
      }}
      onPointerLeave={() => { x.set(0.5); y.set(0.5); }}
    >
      {children}
      {on && (
        <motion.span
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-2xl opacity-0 transition-opacity duration-300 [.group:hover_&]:opacity-100"
          style={{ background: glare }}
        />
      )}
    </motion.div>
  );
}

/** Headline whose words drift up out of a blur. */
export function BlurText({ text, className, delay = 0 }: { text: string; className?: string; delay?: number }) {
  const reduce = useReducedMotion();
  const words = text.split(" ");
  return (
    <span className={className} aria-label={text}>
      {words.map((w, i) => (
        <motion.span
          key={i}
          aria-hidden
          className="inline-block whitespace-pre"
          initial={reduce ? false : { opacity: 0, y: 10, filter: "blur(8px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          transition={{ duration: 0.6, delay: delay + i * 0.08, ease: [0.22, 1, 0.36, 1] }}
        >
          {w}{i < words.length - 1 ? " " : ""}
        </motion.span>
      ))}
    </span>
  );
}

/** A slow light that travels around a box's border. */
export function BorderBeam({ className, color = "var(--color-bad)" }: { className?: string; color?: string }) {
  return <span aria-hidden className={cn("beam pointer-events-none absolute inset-0 rounded-[inherit]", className)} style={{ ["--beam" as string]: color }} />;
}

export async function celebrate() {
  if (typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const confetti = (await import("canvas-confetti")).default;
  const colors = ["#a77b3c", "#c9a063", "#f3e8d6", "#13203a", "#ffffff"];
  confetti({ particleCount: 90, spread: 75, startVelocity: 38, origin: { y: 0.65 }, colors, scalar: 0.9, ticks: 180 });
  setTimeout(() => confetti({ particleCount: 50, angle: 60, spread: 60, origin: { x: 0, y: 0.7 }, colors }), 180);
  setTimeout(() => confetti({ particleCount: 50, angle: 120, spread: 60, origin: { x: 1, y: 0.7 }, colors }), 260);
}

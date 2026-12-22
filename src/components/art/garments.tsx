"use client";
import { motion, useReducedMotion } from "motion/react";
import { BOWTIE, JACKET, TROUSERS, toPath } from "./shapes";

type Shape = typeof JACKET;
const SHAPES = { jacket: JACKET, trousers: TROUSERS, bowtie: BOWTIE } as const;

/** Line drawing of a garment that "draws itself" in, then gently sways. Decorative. */
export function GarmentArt({
  kind,
  className,
  delay = 0,
  stroke = "currentColor",
  sway = true,
}: {
  kind: keyof typeof SHAPES;
  className?: string;
  delay?: number;
  stroke?: string;
  sway?: boolean;
}) {
  const s: Shape = SHAPES[kind];
  const reduce = useReducedMotion();
  const draw = (i: number) => ({
    initial: { pathLength: reduce ? 1 : 0, opacity: reduce ? 1 : 0 },
    animate: { pathLength: 1, opacity: 1 },
    transition: { pathLength: { duration: 1.6, delay: delay + i * 0.18, ease: [0.65, 0, 0.35, 1] as const }, opacity: { duration: 0.2, delay: delay + i * 0.18 } },
  });
  return (
    <motion.svg
      viewBox={`0 0 ${s.view[0]} ${s.view[1] + 30}`}
      className={className}
      aria-hidden
      fill="none"
      stroke={stroke}
      strokeWidth={1.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ transformOrigin: "50% 0%" }}
      animate={sway && !reduce ? { rotate: [-1.2, 1.2, -1.2] } : undefined}
      transition={sway ? { duration: 7, repeat: Infinity, ease: "easeInOut", delay } : undefined}
    >
      {kind !== "bowtie" && (
        <motion.path d={`M${s.view[0] / 2 - 34} 30 L${s.view[0] / 2} 10 L${s.view[0] / 2 + 34} 30 M${s.view[0] / 2} 10 L${s.view[0] / 2} 2 Q${s.view[0] / 2 + 8} -4 ${s.view[0] / 2 + 6} 6`} {...draw(0)} transform="translate(0 2)" />
      )}
      <g transform={kind === "bowtie" ? undefined : "translate(0 26)"}>
        <motion.path d={toPath(s.outline)} {...draw(1)} />
        {s.details.map((d, i) => (
          <motion.path key={d} d={d} {...draw(2 + i * 0.5)} opacity={0.7} />
        ))}
      </g>
    </motion.svg>
  );
}

"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useReducedMotion } from "motion/react";
import { GarmentArt } from "../art/garments";

const Scene = dynamic(() => import("./wardrobe-scene"), { ssr: false, loading: () => null });

function webglOk() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/** 3D wardrobe background. Loads only on the page that uses it; still drawing if WebGL is missing or motion is reduced. */
export function Wardrobe({ layout = "sides", className }: { layout?: "sides" | "cluster"; className?: string }) {
  const reduce = useReducedMotion();
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => setOk(webglOk()), []);
  return (
    <div className={className} aria-hidden>
      {/* Static fallback sits underneath and stays if 3D can't run */}
      <div className="absolute inset-0 flex items-center justify-between px-[6%] text-brass/50">
        <GarmentArt kind="jacket" className="w-[28%] max-w-56" sway={!reduce} />
        <GarmentArt kind="trousers" className="w-[20%] max-w-40" delay={0.3} sway={!reduce} />
      </div>
      {ok && (
        <div className="absolute inset-0 animate-[fadein_1.2s_ease_both]">
          <Scene layout={layout} animate={!reduce} />
        </div>
      )}
    </div>
  );
}

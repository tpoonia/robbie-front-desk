import { promises as fs } from "node:fs";
import path from "node:path";
import { GarmentArt } from "./art/garments";

const IMG = /\.(jpe?g|png|webp|avif)$/i;

async function photos(): Promise<string[]> {
  try {
    const dir = path.join(process.cwd(), "public", "photos");
    return (await fs.readdir(dir)).filter((f) => IMG.test(f)).sort().map((f) => `/photos/${encodeURIComponent(f)}`);
  } catch {
    return [];
  }
}

/** Endless strip of the shop's photos (from public/photos). Falls back to garment drawings. */
export async function PhotoStrip({ dark = false, height = "h-56" }: { dark?: boolean; height?: string }) {
  const list = await photos();
  const items = list.length ? list : (["jacket", "trousers", "bowtie", "jacket", "trousers", "bowtie"] as const);
  const doubled = [...items, ...items];
  return (
    <div className="relative overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_8%,#000_92%,transparent)]" aria-label={list.length ? "Robbie & Co. photos" : undefined} aria-hidden={!list.length}>
      <div className="marquee flex w-max gap-4" style={{ ["--dur" as string]: `${Math.max(30, items.length * 7)}s` }}>
        {doubled.map((it, i) =>
          list.length ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={i} src={it} alt={i < items.length ? "Robbie & Co." : ""} aria-hidden={i >= items.length} loading="lazy" className={`${height} w-auto rounded-2xl object-cover shadow-card`} />
          ) : (
            <div key={i} className={`${height} grid aspect-[3/4] place-items-center rounded-2xl ${dark ? "bg-white/5 text-brass/70 ring-1 ring-white/10" : "bg-white text-brass ring-1 ring-line"}`}>
              <GarmentArt kind={it as "jacket" | "trousers" | "bowtie"} className="h-3/4 w-3/4" sway={false} />
            </div>
          ),
        )}
      </div>
    </div>
  );
}

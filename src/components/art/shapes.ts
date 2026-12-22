// Original garment silhouettes (drawn for this project). Shared by the SVG line art and the 3D models.
export type Pt = [number, number];

export const JACKET: { view: [number, number]; outline: Pt[]; details: string[] } = {
  view: [200, 232],
  outline: [[70, 20], [100, 42], [130, 20], [165, 34], [178, 46], [183, 62], [190, 200], [168, 205], [160, 96], [158, 222], [42, 222], [40, 96], [32, 205], [10, 200], [17, 62], [22, 46], [35, 34]],
  details: [
    "M70 20 L86 112 L100 134 L114 112 L130 20", // lapels
    "M100 42 L100 134", // shirt opening
    "M100 134 L100 222", // front edge
    "M58 150 L78 150", // pocket
    "M122 150 L142 150",
    "M128 72 L142 70", // breast pocket
  ],
};

export const TROUSERS: { view: [number, number]; outline: Pt[]; details: string[] } = {
  view: [140, 262],
  outline: [[20, 10], [120, 10], [131, 252], [79, 252], [70, 96], [61, 252], [9, 252]],
  details: [
    "M20 28 L120 28", // waistband
    "M36 40 L32 246", // creases
    "M104 40 L108 246",
    "M70 28 L70 80", // fly
  ],
};

export const BOWTIE: { view: [number, number]; outline: Pt[]; details: string[] } = {
  view: [120, 60],
  outline: [[60, 22], [12, 6], [4, 30], [12, 54], [60, 38], [108, 54], [116, 30], [108, 6]],
  details: ["M52 20 L68 20 L68 40 L52 40 Z"],
};

export const toPath = (pts: Pt[]) => `M${pts.map((p) => p.join(" ")).join(" L")} Z`;

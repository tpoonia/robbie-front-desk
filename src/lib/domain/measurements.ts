import type { Fit, Measurements } from "./types";

export interface MeasureField {
  k: keyof Measurements;
  label: string;
  hint: string;
  required?: boolean;
  numeric?: boolean;
}

export const MEASURE_FIELDS: Record<Fit, MeasureField[]> = {
  men: [
    { k: "chest", label: "Chest", hint: "Inches, around the fullest part", required: true, numeric: true },
    { k: "waist", label: "Waist", hint: "Inches, where trousers sit", required: true, numeric: true },
    { k: "hips", label: "Seat", hint: "Inches, around the fullest part of the seat", numeric: true },
    { k: "inseam", label: "Inseam", hint: "Inches, crotch to floor", required: true, numeric: true },
    { k: "sleeve", label: "Sleeve", hint: "Inches, shoulder to wrist", numeric: true },
    { k: "neck", label: "Neck", hint: "Inches, e.g. 15.5", numeric: true },
    { k: "shoulder", label: "Shoulder", hint: "Inches, seam to seam", numeric: true },
    { k: "jacketSize", label: "Jacket size", hint: "e.g. 40R, 42L" },
    { k: "shoe", label: "Shoe size", hint: "US men's, e.g. 10.5", required: true },
    { k: "height", label: "Height", hint: "e.g. 5'11\"" },
    { k: "weight", label: "Weight", hint: "lbs", numeric: true },
  ],
  women: [
    { k: "bust", label: "Bust", hint: "Inches, around the fullest part", required: true, numeric: true },
    { k: "waist", label: "Waist", hint: "Inches, narrowest part", required: true, numeric: true },
    { k: "hips", label: "Hips", hint: "Inches, around the fullest part", required: true, numeric: true },
    { k: "inseam", label: "Inseam", hint: "Inches, crotch to floor", numeric: true },
    { k: "shoulder", label: "Shoulder", hint: "Inches, across the back", numeric: true },
    { k: "sleeve", label: "Arm length", hint: "Inches, shoulder to wrist", numeric: true },
    { k: "dressSize", label: "Dress / suit size", hint: "US size, e.g. 6 or M" },
    { k: "shoe", label: "Shoe size", hint: "US women's, e.g. 8", required: true },
    { k: "height", label: "Height", hint: "e.g. 5'6\"" },
    { k: "weight", label: "Weight", hint: "lbs", numeric: true },
  ],
};

export function validateMeasurements(m: Measurements): { ok: boolean; errors: string[] } {
  const fit: Fit = m.fit === "women" ? "women" : "men";
  const errors: string[] = [];
  for (const f of MEASURE_FIELDS[fit]) {
    const v = String(m[f.k] ?? "").trim();
    if (f.required && !v) errors.push(`${f.label} is required`);
    else if (v && f.numeric && !/^\d{1,3}(\.\d{1,2})?$/.test(v)) errors.push(`${f.label} should be a number`);
    else if (v.length > 20) errors.push(`${f.label} is too long`);
  }
  return { ok: errors.length === 0, errors };
}

/** Keep only the fields that belong to the chosen fit. */
export function cleanMeasurements(m: Measurements): Measurements {
  const fit: Fit = m.fit === "women" ? "women" : "men";
  const out: Measurements = { fit };
  for (const f of MEASURE_FIELDS[fit]) {
    const v = String(m[f.k] ?? "").trim();
    if (v) (out as Record<string, string>)[f.k] = v;
  }
  if (m.notes?.trim()) out.notes = m.notes.trim().slice(0, 400);
  return out;
}

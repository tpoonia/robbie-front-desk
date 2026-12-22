/**
 * Checks for the demo card form. In live mode Square's own form does this, but the demo
 * must behave like a real card form: right length for the brand, Luhn checksum, an
 * MM/YY expiry that isn't in the past, the right security-code length, and a ZIP.
 */
export type Brand = "VISA" | "MASTERCARD" | "AMEX" | "DISCOVER" | "CARD";

export function brandOf(digits: string): Brand {
  if (/^4/.test(digits)) return "VISA";
  if (/^(5[1-5]|2(2[2-9]|[3-6]\d|7[01]|720))/.test(digits)) return "MASTERCARD";
  if (/^3[47]/.test(digits)) return "AMEX";
  if (/^(6011|65|64[4-9]|622)/.test(digits)) return "DISCOVER";
  return "CARD";
}

const LENGTHS: Record<Brand, number[]> = {
  VISA: [13, 16, 19],
  MASTERCARD: [16],
  AMEX: [15],
  DISCOVER: [16, 17, 18, 19],
  CARD: [12, 13, 14, 15, 16, 17, 18, 19],
};
export const maxLength = (b: Brand) => Math.max(...LENGTHS[b]);
export const cvcLength = (b: Brand) => (b === "AMEX" ? 4 : 3);

export function luhn(num: string): boolean {
  if (!/^\d+$/.test(num)) return false;
  let sum = 0;
  for (let i = 0; i < num.length; i++) {
    let d = Number(num[num.length - 1 - i]);
    if (i % 2) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return sum % 10 === 0;
}

/** Cards are good through the last day of the printed month. Up to 20 years ahead. */
export function expiryError(exp: string, now: Date): string | undefined {
  const m = /^(\d{2})\/(\d{2})$/.exec(exp.trim());
  if (!m) return "Enter the expiry as MM/YY";
  const month = Number(m[1]);
  const year = 2000 + Number(m[2]);
  if (month < 1 || month > 12) return "Month must be 01 to 12";
  const nowIdx = now.getFullYear() * 12 + now.getMonth();
  const expIdx = year * 12 + (month - 1);
  if (expIdx < nowIdx) return "This card has expired";
  if (expIdx > nowIdx + 20 * 12) return "Check the expiry year";
  return undefined;
}

export interface CardInput { number: string; exp: string; cvc: string; zip: string }
export type CardErrors = Partial<Record<keyof CardInput, string>>;

export function validateCard(c: CardInput, now: Date): { ok: boolean; brand: Brand; errors: CardErrors } {
  const digits = c.number.replace(/\D/g, "");
  const brand = brandOf(digits);
  const errors: CardErrors = {};
  if (!digits) errors.number = "Enter the card number";
  else if (!LENGTHS[brand].includes(digits.length) || !luhn(digits)) errors.number = "That card number isn't valid";
  const e = expiryError(c.exp, now);
  if (e) errors.exp = e;
  if (!new RegExp(`^\\d{${cvcLength(brand)}}$`).test(c.cvc)) errors.cvc = `Enter the ${cvcLength(brand)}-digit security code`;
  if (!/^\d{5}$/.test(c.zip)) errors.zip = "Enter the 5-digit billing ZIP";
  return { ok: Object.keys(errors).length === 0, brand, errors };
}

/** Typing helper: digits only, "MMYY" → "MM/YY", a leading 2-9 becomes 0N/ ("4" → "04/"). */
export function formatExpiry(raw: string, prev: string): string {
  let d = raw.replace(/\D/g, "").slice(0, 4);
  if (raw.length < prev.length && prev.endsWith("/")) d = d.slice(0, 1); // backspace over the slash
  if (d.length === 1 && Number(d) > 1) d = `0${d}`;
  return d.length >= 2 && !(raw.length < prev.length && d.length === 2) ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
}

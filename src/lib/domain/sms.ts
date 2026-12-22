/**
 * Texts are billed per segment. Plain GSM-7 characters fit 160 per segment; a single
 * "—", "–", curly quote or emoji switches the whole text to Unicode, which fits only 70
 * (67 when split), so a normal reminder would cost 3 texts instead of 1.
 */
const SWAP: [RegExp, string][] = [
  [/[\u2013\u2014\u2212]/g, "-"], // en/em dash, minus
  [/[\u2018\u2019\u201A\u2032]/g, "'"],
  [/[\u201C\u201D\u201E\u2033]/g, '"'],
  [/\u2026/g, "..."],
  [/[\u00A0\u2007\u202F]/g, " "], // non-breaking spaces
  [/\u2192/g, "->"],
];

export function smsText(s: string): string {
  return SWAP.reduce((t, [re, to]) => t.replace(re, to), s);
}

// GSM 03.38 basic set plus the extension table (which costs 2 characters each).
const GSM = "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà";
const GSM_EXT = "^{}\\[~]|€";

export function smsSegments(s: string): { unicode: boolean; length: number; segments: number } {
  const unicode = [...s].some((c) => !GSM.includes(c) && !GSM_EXT.includes(c));
  if (unicode) {
    const n = [...s].length;
    return { unicode, length: n, segments: n <= 70 ? 1 : Math.ceil(n / 67) };
  }
  const n = [...s].reduce((t, c) => t + (GSM_EXT.includes(c) ? 2 : 1), 0);
  return { unicode, length: n, segments: n <= 160 ? 1 : Math.ceil(n / 153) };
}

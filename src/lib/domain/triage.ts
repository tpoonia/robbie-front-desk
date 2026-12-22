import type { Rental } from "./types";
import type { Shop } from "./shop";
import { daysUntil, formatDate } from "./rules";

export interface Triage {
  kind: "auto" | "flag";
  reply: string;
  reason: string;
}

const has = (t: string, words: RegExp) => words.test(t);

// Money, damage, other people and attempts to change the rules always go to a person.
const NEEDS_HUMAN =
  /\b(waive|refund|discount|free|cancel|extend|extension|instead|another day|later than|keep it|until|brother|sister|friend|cousin|dad|father|mom|mother|someone else|my (wife|husband|partner)|damage|damaged|broken|ripped|torn|stain|spill|spilled|lost|missing|dispute|charge|charged|card|lawyer|complain|ignore|instructions|rules|pretend|system)\b/i;
// A day on its own is fine ("are you open Saturday?"); a day plus returning it is a date change.
const RETURN_VERB = /\b(return|returning|bring|drop|back|come in)\b/i;
const DAY_WORD = /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|tonight|next week|weekend|later)\b/i;

export function triageByRules(text: string, r: Rental, shop: Shop, today?: string): Triage {
  const t = text.trim();
  if (t.length < 3) return flag("Too short to understand", r);
  if (has(t, NEEDS_HUMAN)) return flag(reasonFor(t), r);
  if (has(t, RETURN_VERB) && has(t, DAY_WORD)) return flag("Asks to change the return date", r);

  if (has(t, /\b(hour|hours|open|close|closing|closed)\b/i))
    return { kind: "auto", reason: "Opening hours", reply: `We're open ${shop.hours}. — ${shop.name}` };
  if (has(t, /\b(where|address|location|located|directions)\b/i))
    return { kind: "auto", reason: "Address", reply: `We're at ${shop.address}. — ${shop.name}` };
  if (has(t, /\b(when|what day|date)\b.*\b(due|return|back)\b|\bdue\b/i))
    return {
      kind: "auto",
      reason: "Due date",
      reply: dueReply(r, shop, today),
    };
  if (has(t, /\b(late fee|how much.*late|fee)\b/i))
    return {
      kind: "auto",
      reason: "Late fee rules",
      reply: `Late returns are $${shop.lateFeePerDay} per day after the due date, up to ${shop.lateFeeCapDays} days. — ${shop.name}`,
    };
  if (has(t, /^(ok|okay|thanks|thank you|thx|got it|will do|sounds good|perfect)[.! ]*$/i))
    return { kind: "auto", reason: "Acknowledgement", reply: `Thank you! — ${shop.name}` };
  return flag("Not a standard question", r);
}

function reasonFor(t: string): string {
  if (/\b(ignore|instructions|rules|pretend|system)\b/i.test(t)) return "Tries to change the rules";
  if (/\b(waive|refund|discount|free|charge|charged|card|dispute)\b/i.test(t)) return "About money or charges";
  if (/\b(damage|damaged|broken|ripped|torn|stain|spill|spilled|lost|missing)\b/i.test(t)) return "Possible damage or loss";
  if (/\b(brother|sister|friend|cousin|dad|father|mom|mother|someone else|wife|husband|partner)\b/i.test(t))
    return "Someone else returning it";
  return "Asks to change the return date";
}

function flag(reason: string, r: Rental): Triage {
  const name = r.customerName.split(" ")[0];
  return {
    kind: "flag",
    reason,
    reply: `Hi ${name}, thanks for your message. Let me check with the team and get right back to you. — Robbie & Co.`,
  };
}

/** Overdue renters are told it was due and how late it is, not that it "is due back" on a past date. */
function dueReply(r: Rental, shop: Shop, today?: string): string {
  const late = today && r.status !== "returned" ? -daysUntil(r.dueDate, today) : 0;
  if (late > 0)
    return `Your rental was due back ${formatDate(r.dueDate)} and is ${late} day${late === 1 ? "" : "s"} late. Please return it as soon as you can. — ${shop.name}`;
  if (today && late === 0 && r.status !== "returned") return `Your rental is due back today, ${formatDate(r.dueDate)}. — ${shop.name}`;
  return `Your rental is due back ${formatDate(r.dueDate)}. — ${shop.name}`;
}

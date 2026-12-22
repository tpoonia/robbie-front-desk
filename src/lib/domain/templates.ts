import type { MessageKey, Rental } from "./types";
import type { Shop } from "./shop";
import { feeRate, formatDate, lateFee } from "./rules";

const first = (n: string) => n.trim().split(/\s+/)[0] || n;

export function template(
  key: MessageKey,
  r: Rental,
  ctx: { today: string; shop: Shop },
): { sms: string; emailSubject: string; emailBody: string; voice?: string } {
  const { shop } = ctx;
  const name = first(r.customerName);
  const due = formatDate(r.dueDate);
  const rate = feeRate(r);
  const fee = `$${rate}`;
  const sign = `- ${shop.name}`;
  switch (key) {
    case "ready":
      return {
        sms: `Hi ${name}, your rental is ready for pickup at ${shop.name}, 149 W 36th St. Hours: ${shop.hours}. ${sign}`,
        emailSubject: "Your rental is ready for pickup",
        emailBody: `Hi ${name},\n\nYour rental (${r.items}) is ready for pickup.\n\n${shop.address}\nHours: ${shop.hours}\n\nSee you soon,\n${shop.name}`,
      };
    case "d4":
    case "d3":
    case "d2":
    case "d1": {
      const when = key === "d1" ? "tomorrow" : `in ${key.slice(1)} days`;
      return {
        sms: `Hi ${name}, your ${shop.name} rental is due back ${when} (${due}). Late returns are ${fee}/day. Questions? Just reply. ${sign}`,
        emailSubject: `Your rental is due back ${when} (${due})`,
        emailBody: `Hi ${name},\n\nYour rental (${r.items}) is due back ${when}, ${due}.\nLate returns are charged ${fee} per day.\n\n${shop.address}\nHours: ${shop.hours}\n\nThank you,\n${shop.name}`,
      };
    }
    case "d0":
      return {
        sms: `Hi ${name}, your ${shop.name} rental is due back today. We're open until ${closingTime(r.dueDate, shop)}. After today it's ${fee}/day late. ${sign}`,
        emailSubject: "Your rental is due back today",
        emailBody: `Hi ${name},\n\nYour rental (${r.items}) is due back today, ${due}.\nAfter today a late fee of ${fee} per day applies.\n\n${shop.address}\nHours: ${shop.hours}\n\nThank you,\n${shop.name}`,
      };
    case "overdue": {
      const f = lateFee(r.dueDate, ctx.today, { perDay: rate });
      return {
        sms: `Hi ${name}, your ${shop.name} rental was due ${due} and is ${f.daysLate} day${f.daysLate === 1 ? "" : "s"} late. Late fee so far: $${f.amount} (${fee}/day). Please return it soon. ${sign}`,
        emailSubject: `Your rental is ${f.daysLate} day${f.daysLate === 1 ? "" : "s"} overdue`,
        emailBody: `Hi ${name},\n\nYour rental (${r.items}) was due on ${due}.\nLate fee so far: $${f.amount} (${fee} per day, up to ${shop.lateFeeCapDays} days).\n\nPlease bring it back as soon as you can.\n${shop.address}\nHours: ${shop.hours}\n\n${shop.name}`,
      };
    }
    case "call":
      return {
        sms: "",
        emailSubject: "",
        emailBody: "",
        voice: `Hello ${name}, this is a reminder from Robbie and Company. Your rental is due back tomorrow, ${formatDate(r.dueDate).replace(",", "")}, at 149 West 36th Street. After that, a late fee of ${rate} dollars per day applies.`,
      };
    case "thanks":
      return {
        sms: `Thanks ${name}, we've received your rental back. Hope the event was great! ${sign}`,
        emailSubject: "We received your rental — thank you",
        emailBody: `Hi ${name},\n\nWe've received your rental back. Thank you for choosing ${shop.name}!\n\n${shop.name}`,
      };
  }
}

/** "7pm" on a weekday, "6:30pm" on Saturday, "6pm" on Sunday: the shop's closing time on that date. */
function closingTime(date: string, shop: Shop): string {
  const [y, m, d] = date.split("-").map(Number);
  return shop.closesAt[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] ?? "closing";
}

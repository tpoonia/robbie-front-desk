/**
 * The reminder call, built as Twilio TwiML.
 * The customer hears the reminder, then: press 1 / say "yes" to confirm,
 * press 2 / say "front desk" to be put through to the shop.
 */
const VOICE = 'voice="Polly.Joanna"';
export const esc = (s: string) => s.replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[c]!);
const xmlAttr = (s: string) => esc(s);

export type Choice = "confirm" | "transfer" | "unknown";

export function parseChoice(digits: string | null | undefined, speech: string | null | undefined): Choice {
  const d = (digits ?? "").trim();
  if (d === "1") return "confirm";
  if (d === "2") return "transfer";
  const s = (speech ?? "").toLowerCase();
  if (/\b(front desk|receptionist|human|person|someone|agent|operator|talk|speak|question|help|representative)\b/.test(s)) return "transfer";
  if (/\b(yes|yeah|yep|confirm|confirmed|okay|ok|sure|will do|i will|of course|correct)\b/.test(s)) return "confirm";
  return "unknown";
}

const MENU_PROMPT = "To confirm you'll bring it back on time, press 1 or say yes. To speak with our front desk, press 2 or say front desk.";

function gather(inner: string, menuUrl: string) {
  return `<Gather input="dtmf speech" numDigits="1" timeout="6" speechTimeout="auto" hints="yes, confirm, front desk, receptionist" action="${xmlAttr(menuUrl)}" method="POST">${inner}</Gather>`;
}

/** What the customer hears when they pick up. */
export function callTwiml(script: string, menuUrl: string): string {
  return `<Response>${gather(`<Say ${VOICE}>${esc(script)}</Say><Pause length="1"/><Say ${VOICE}>${MENU_PROMPT}</Say>`, menuUrl)}<Say ${VOICE}>We didn't catch that. We'll see you tomorrow. Goodbye.</Say></Response>`;
}

/** Twilio's answering-machine detection says who picked up: voicemail gets the message only. */
export function startTwiml(answeredBy: string | null | undefined, script: string, menuUrl: string): string {
  if (answeredBy && /^(machine|fax)/.test(answeredBy)) return `<Response><Say ${VOICE}>${esc(script)} If you have questions, call us at 2 1 2, 9 0 4, 1 3 8 4. Thank you.</Say></Response>`;
  return callTwiml(script, menuUrl);
}

/** Response to the customer's choice. */
export function menuTwiml(choice: Choice, transferPhone: string, retryUrl: string, isRetry: boolean): string {
  if (choice === "confirm") return `<Response><Say ${VOICE}>Thank you. We'll see you tomorrow. Goodbye.</Say><Hangup/></Response>`;
  if (choice === "transfer")
    return `<Response><Say ${VOICE}>Connecting you to our front desk now.</Say><Dial timeout="25">${esc(transferPhone)}</Dial><Say ${VOICE}>Sorry, no one could pick up. Please text or call us back at this number. Goodbye.</Say></Response>`;
  if (isRetry) return `<Response><Say ${VOICE}>Sorry, we didn't get that. Please text us if you have questions. Goodbye.</Say></Response>`;
  return `<Response>${gather(`<Say ${VOICE}>Sorry, I didn't get that. ${MENU_PROMPT}</Say>`, retryUrl)}<Say ${VOICE}>Goodbye.</Say></Response>`;
}

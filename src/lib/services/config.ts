export type Mode = "demo" | "live";

const env = (k: string) => (process.env[k] ?? "").trim();

export const config = {
  store: (env("MONDAY_API_TOKEN") && env("MONDAY_RENTALS_BOARD_ID") ? "live" : "demo") as Mode,
  payments: (env("SQUARE_ACCESS_TOKEN") && env("SQUARE_LOCATION_ID") && env("NEXT_PUBLIC_SQUARE_APP_ID") ? "live" : "demo") as Mode,
  sms: (env("TWILIO_ACCOUNT_SID") && env("TWILIO_AUTH_TOKEN") && env("TWILIO_FROM") ? "live" : "demo") as Mode,
  email: (env("RESEND_API_KEY") && env("EMAIL_FROM") ? "live" : "demo") as Mode,
  ai: (env("ANTHROPIC_API_KEY") ? "live" : "demo") as Mode,
};

export function serviceModes() {
  return {
    "Monday.com": config.store,
    Square: config.payments,
    "Twilio (texts, calls)": config.sms,
    "Email (Resend)": config.email,
    "AI (Claude)": config.ai,
  };
}

/**
 * Demo tools (date changer, run-now buttons, customer phone, Reset): on a Mac while texts are
 * pretend; off once the app is online. ENABLE_DEMO_CLOCK=true turns them on (e.g. a hosted pitch),
 * ENABLE_DEMO_CLOCK=false turns them off.
 */
export function demoToolsOn(sms: Mode): boolean {
  const flag = env("ENABLE_DEMO_CLOCK");
  if (flag === "true") return true;
  if (flag === "false") return false;
  return sms === "demo" && process.env.NODE_ENV !== "production";
}
export const demoClockEnabled = () => demoToolsOn(config.sms);

export { env };

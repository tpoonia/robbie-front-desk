// Read-only report of what Square (sandbox) holds: each customer, their saved cards, and their
// payments and refunds. Writes square-report.txt in the project folder. Changes nothing in Square.
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const ENV = ".env.local";
const env = existsSync(ENV) ? readFileSync(ENV, "utf8") : "";
const get = (k) => process.env[k] || (env.match(new RegExp(`^${k}=(.*)$`, "m"))?.[1] ?? "").trim();
const token = get("SQUARE_ACCESS_TOKEN");
const live = get("SQUARE_ENV") === "production";
const base = process.env.SQUARE_API_URL || (live ? "https://connect.squareup.com/v2" : "https://connect.squareupsandbox.com/v2");
const H = { Authorization: `Bearer ${token}`, "Square-Version": get("SQUARE_VERSION") || "2026-11-18" };
if (!token) { console.error("✗ No Square token saved. Run Connect Square first."); process.exit(1); }

async function all(path, key) {
  const out = [];
  let cursor;
  do {
    const sep = path.includes("?") ? "&" : "?";
    const res = await fetch(`${base}${path}${cursor ? `${sep}cursor=${encodeURIComponent(cursor)}` : ""}`, { headers: H });
    const j = await res.json();
    if (!res.ok) throw new Error(j.errors?.map((e) => e.detail || e.code).join("; ") || `HTTP ${res.status}`);
    out.push(...(j[key] ?? []));
    cursor = j.cursor;
  } while (cursor && out.length < 2000);
  return out;
}
const $ = (m) => (m ? `$${(m.amount / 100).toFixed(2)}` : "$0.00");
const day = (t) => (t ? t.slice(0, 16).replace("T", " ") + " UTC" : "");

const [customers, cards, payments, refunds] = await Promise.all([
  all("/customers?limit=100", "customers"),
  all("/cards", "cards"),
  all("/payments?limit=100&begin_time=2020-01-01T00:00:00Z&sort_order=ASC", "payments"),
  all("/refunds?limit=100&begin_time=2020-01-01T00:00:00Z", "refunds"),
]);

const lines = [];
const p = (s = "") => lines.push(s);
p(`Square ${live ? "PRODUCTION (real money)" : "SANDBOX (test money)"} report — ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC`);
p(`${customers.length} customers · ${cards.length} saved cards · ${payments.length} payments · ${refunds.length} refunds`);
p("Card numbers are never shown: Square only ever returns the brand and last 4 digits.");
const dupes = new Map();
for (const c of customers) if (c.phone_number) dupes.set(c.phone_number, (dupes.get(c.phone_number) ?? 0) + 1);
for (const c of customers) {
  const name = [c.given_name, c.family_name].filter(Boolean).join(" ") || "(no name)";
  const mine = payments.filter((x) => x.customer_id === c.id);
  const theirCards = cards.filter((x) => x.customer_id === c.id);
  p(""); p(`■ ${name}   ${c.phone_number ?? "no phone"}   ${c.email_address ?? "no email"}${dupes.get(c.phone_number) > 1 ? "   ⚠ same phone as another customer" : ""}`);
  p(`  Square customer ${c.id} · created ${day(c.created_at)}`);
  p(`  Cards on file: ${theirCards.length ? theirCards.map((k) => `${k.card_brand} ···· ${k.last_4} exp ${String(k.exp_month).padStart(2, "0")}/${String(k.exp_year).slice(2)}${k.enabled ? "" : " (disabled)"}`).join(", ") : "none"}`);
  if (!mine.length) p("  Payments: none");
  for (const x of mine) {
    const rf = refunds.filter((r) => r.payment_id === x.id);
    p(`  • ${day(x.created_at)}  ${$(x.amount_money)}  ${x.status}  ${x.card_details?.card?.card_brand ?? ""} ···· ${x.card_details?.card?.last_4 ?? ""}  rental ${x.reference_id ?? "—"}  ${x.note ? `"${x.note.slice(0, 60)}"` : ""}`);
    for (const r of rf) p(`      ↳ refund ${$(r.amount_money)} ${r.status} ${r.reason ? `"${r.reason}"` : ""}`);
  }
}
const orphan = payments.filter((x) => !x.customer_id || !customers.some((c) => c.id === x.customer_id));
if (orphan.length) { p(""); p(`Payments not linked to a customer: ${orphan.length}`); for (const x of orphan) p(`  • ${day(x.created_at)} ${$(x.amount_money)} ${x.status} ${x.note ?? ""}`); }
writeFileSync("square-report.txt", lines.join("\n") + "\n");
console.log(lines.join("\n"));
console.log("\n✓ Saved to square-report.txt in the project folder.");

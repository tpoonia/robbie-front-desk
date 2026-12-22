// Connects the app to Square's free SANDBOX (test mode, no real money): checks the
// access token, finds your test location, and saves the settings to .env.local.
// Usage: node scripts/setup-square.mjs
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const ENV = ".env.local";
const env = existsSync(ENV) ? readFileSync(ENV, "utf8") : "";
const get = (k) => process.env[k] || (env.match(new RegExp(`^${k}=(.*)$`, "m"))?.[1] ?? "").trim();
const token = get("SQUARE_ACCESS_TOKEN");
const appId = get("NEXT_PUBLIC_SQUARE_APP_ID");
const version = get("SQUARE_VERSION") || "2026-11-18";
const base = process.env.SQUARE_API_URL || "https://connect.squareupsandbox.com/v2";

function setEnv(k, v) {
  let t = existsSync(ENV) ? readFileSync(ENV, "utf8") : "";
  t = new RegExp(`^${k}=.*$`, "m").test(t) ? t.replace(new RegExp(`^${k}=.*$`, "m"), `${k}=${v}`) : `${t.replace(/\n?$/, "\n")}${k}=${v}\n`;
  writeFileSync(ENV, t);
}
const fail = (msg) => { console.error(`\n✗ ${msg}\n`); process.exit(1); };

if (!appId) fail("No Sandbox Application ID saved yet. Run Connect Square again.");
if (!appId.startsWith("sandbox-")) fail(`That Application ID (${appId.slice(0, 12)}…) is the PRODUCTION one. For the free test mode, copy the ID shown when the toggle at the top of the Developer Console says Sandbox. It starts with "sandbox-sq0idb-".`);
if (!token) fail("No Sandbox Access Token saved yet. Run Connect Square again.");

const res = await fetch(`${base}/locations`, { headers: { Authorization: `Bearer ${token}`, "Square-Version": version } }).catch((e) => fail(`Couldn't reach Square: ${e.message}`));
const json = await res.json().catch(() => ({}));
if (res.status === 401) fail("Square didn't accept that access token. Make sure you copied the SANDBOX Access Token (Developer Console > your app > Credentials, with Sandbox selected at the top), not the production one.");
if (!res.ok || json.errors) fail(`Square said: ${json.errors?.map((e) => e.detail || e.code).join("; ") || `HTTP ${res.status}`}`);

const locs = (json.locations ?? []).filter((l) => l.status === "ACTIVE");
const loc = locs.find((l) => (l.capabilities ?? []).includes("CREDIT_CARD_PROCESSING")) ?? locs[0];
if (!loc) fail("Your Square sandbox has no active location. Open the Developer Console > Locations and make sure the Default Test Account has one.");
if (loc.currency && loc.currency !== "USD") console.warn(`! The test location uses ${loc.currency}, not USD. Charges are sent in USD.`);

setEnv("SQUARE_ENV", "sandbox");
setEnv("SQUARE_LOCATION_ID", loc.id);
console.log(`\n✓ Connected to Square (sandbox, test money only).`);
console.log(`  Location: ${loc.name ?? loc.id} (${loc.id})${locs.length > 1 ? `, picked from ${locs.length} test locations` : ""}`);
console.log(`  Saved to ${ENV}. Restart the Front Desk so it switches from the demo card form to Square's.`);
console.log(`\n  Test card: 4111 1111 1111 1111, any future date, CVV 111, ZIP 94103.`);
console.log(`  Refused at save: 4000 0000 0000 0002. Saves, then declines when charged: 4000 0000 0000 0010.\n`);

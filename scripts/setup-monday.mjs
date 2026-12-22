// Connects the app to Monday.com: checks your token, creates the "Robbie & Co. Rentals"
// board (once), saves its ID to .env.local, and can add sample rentals for the demo.
// Usage: node scripts/setup-monday.mjs [--samples]
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const ENV = ".env.local";
const env = existsSync(ENV) ? readFileSync(ENV, "utf8") : "";
const get = (k) => process.env[k] || (env.match(new RegExp(`^${k}=(.*)$`, "m"))?.[1] ?? "").trim();
const token = get("MONDAY_API_TOKEN");
const version = get("MONDAY_API_VERSION") || "2026-10";

function setEnv(k, v) {
  let t = existsSync(ENV) ? readFileSync(ENV, "utf8") : "";
  t = new RegExp(`^${k}=.*$`, "m").test(t) ? t.replace(new RegExp(`^${k}=.*$`, "m"), `${k}=${v}`) : `${t.replace(/\n?$/, "\n")}${k}=${v}\n`;
  writeFileSync(ENV, t);
}

if (!token) {
  console.error(`\n✗ No Monday.com token yet.\n  Open ${ENV} in this folder, paste your token after MONDAY_API_TOKEN=, save, and run this again.\n`);
  process.exit(1);
}

async function q(query, variables = {}) {
  const res = await fetch(process.env.MONDAY_API_URL || "https://api.monday.com/v2", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: token, "API-Version": version },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.errors || json.error_message) {
    const msg = json.errors?.map((e) => e.message).join("; ") || json.error_message || `HTTP ${res.status}`;
    throw new Error(msg);
  }
  return json.data;
}

const COLUMNS = [
  ["Phone", "phone"], ["Email", "email"], ["Items", "long_text"], ["Pickup date", "date"], ["Due date", "date"],
  ["Rental status", "status"], ["Card last 4", "text"], ["Late fee charged", "numbers"], ["Reminders sent", "text"], ["Data", "text"],
];

try {
  // 1. Token works?
  const me = await q(`query { me { name } }`);
  console.log(`\n✓ Connected to Monday.com as ${me.me.name}`);

  // 2. Board: reuse if it already exists, otherwise create it.
  let boardId = get("MONDAY_RENTALS_BOARD_ID");
  if (boardId) {
    const b = await q(`query ($b: [ID!]) { boards(ids: $b) { id name } }`, { b: [boardId] });
    if (b.boards?.length) console.log(`✓ Using your existing board "${b.boards[0].name}" (${boardId})`);
    else boardId = "";
  }
  if (!boardId) {
    const { create_board } = await q(`mutation { create_board(board_name: "Robbie & Co. Rentals", board_kind: private) { id } }`);
    boardId = create_board.id;
    for (const [title, type] of COLUMNS) {
      await q(`mutation ($b: ID!, $t: String!) { create_column(board_id: $b, title: $t, column_type: ${type}) { id } }`, { b: boardId, t: title });
      process.stdout.write(`  + column ${title}\n`);
    }
    setEnv("MONDAY_RENTALS_BOARD_ID", boardId);
    console.log(`✓ Created the "Robbie & Co. Rentals" board and saved its ID (${boardId}) to ${ENV}`);
  }

  // 3. Optional sample rentals so the demo has something on the board.
  if (process.argv.includes("--samples")) {
    const cols = (await q(`query ($b: [ID!]) { boards(ids: $b) { columns { id title } } }`, { b: [boardId] })).boards[0].columns;
    const id = (t) => cols.find((c) => c.title.toLowerCase() === t.toLowerCase())?.id;
    const day = (n) => new Date(Date.now() + n * 864e5).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
    const now = new Date().toISOString();
    const base = { consent: true, lateFeeCharged: 0, createdAt: now, cardBrand: "VISA", squareCustomerId: "DEMO_CUS", squareCardId: "ccof:demo", paidAmount: 0 };
    const samples = [
      { ...base, customerName: "James Ortiz", phone: "+12125550142", email: "james.ortiz@example.com", items: "Black peak-lapel tux 40R, white shirt, bow tie, shoes 10", pickupDate: day(-3), dueDate: day(2), status: "out", cardLast4: "4242", remindersSent: ["d4", "d3"], packageId: "full", price: 243, deposit: 100, paidAmount: 243, measurements: { fit: "men", chest: "40", waist: "33", inseam: "32", shoe: "10", jacketSize: "40R", submittedAt: now } },
      { ...base, customerName: "Marcus Bell", phone: "+12125550178", email: "marcus.bell@example.com", items: "Navy suit 42L, light blue shirt, burgundy tie", pickupDate: day(-4), dueDate: day(1), status: "out", cardLast4: "1881", remindersSent: ["d4", "d3", "d2"], packageId: "jacket-pants", price: 179, deposit: 100, paidAmount: 179 },
      { ...base, customerName: "Anthony Russo", phone: "+12125550199", email: "anthony.russo@example.com", items: "Grey three-piece suit 44R, shoes 11", pickupDate: day(-7), dueDate: day(-2), status: "out", cardLast4: "3220", remindersSent: ["d4", "d3", "d2", "d1", "call", "d0"], callOutcome: "no-answer", packageId: "custom", price: 210, deposit: 100, paidAmount: 210 },
      { ...base, customerName: "Sofia Reyes", phone: "+12125550177", email: "sofia.reyes@example.com", items: "Women's ivory tuxedo suit, size 6, black loafers 8", pickupDate: day(-1), dueDate: day(3), status: "out", cardLast4: "6011", cardBrand: "DISCOVER", remindersSent: ["d4"], packageId: "custom", price: 220, deposit: 100, paidAmount: 100, lateFeePerDay: 30, measurements: { fit: "women", bust: "34", waist: "27", hips: "37", shoe: "8", dressSize: "6", submittedAt: now } },
      { ...base, customerName: "Chris Okafor", phone: "+12125550120", email: "chris.okafor@example.com", items: "Ivory dinner jacket 40L, black trousers 34, bow tie", pickupDate: day(1), dueDate: day(5), status: "reserved", cardLast4: "9424", remindersSent: [], packageId: "full", price: 243, deposit: 100, paidAmount: 100 },
    ];
    const label = { reserved: "Reserved", ready: "Ready", out: "Out", returned: "Returned" };
    for (const r of samples) {
      const v = {
        [id("Phone")]: { phone: r.phone, countryShortName: "US" },
        [id("Email")]: { email: r.email, text: r.email },
        [id("Items")]: { text: r.items },
        [id("Pickup date")]: { date: r.pickupDate },
        [id("Due date")]: { date: r.dueDate },
        [id("Rental status")]: { label: label[r.status] },
        [id("Card last 4")]: r.cardLast4,
        [id("Late fee charged")]: "0",
        [id("Reminders sent")]: r.remindersSent.join(", "),
        [id("Data")]: JSON.stringify(r),
      };
      await q(`mutation ($b: ID!, $n: String!, $v: JSON!) { create_item(board_id: $b, item_name: $n, column_values: $v, create_labels_if_missing: true) { id } }`, { b: boardId, n: r.customerName, v: JSON.stringify(v) });
      console.log(`  + sample rental: ${r.customerName}`);
    }
  }

  console.log(`\nDone. Restart the app (close the Start Front Desk window and open it again).\nThe sidebar's "Connections" list should now show Monday.com as Connected.\n`);
} catch (e) {
  const m = String(e.message || e);
  console.error(`\n✗ Monday.com said: ${m}`);
  if (/not authenticated|unauthorized|401/i.test(m)) console.error("  Check the token in .env.local: copy it again from Developers > My access tokens.");
  if (/DAILY_LIMIT/i.test(m)) console.error("  You've used today's free API calls. Try again after midnight UTC.");
  process.exit(1);
}

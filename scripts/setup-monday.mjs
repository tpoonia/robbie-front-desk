// Creates the "Robbie & Co. Rentals" board with the columns the app expects.
// Usage: MONDAY_API_TOKEN=xxx node scripts/setup-monday.mjs
const token = process.env.MONDAY_API_TOKEN;
if (!token) {
  console.error("Set MONDAY_API_TOKEN first (Monday.com > your avatar > Developers > My access tokens).");
  process.exit(1);
}
async function q(query, variables = {}) {
  const res = await fetch("https://api.monday.com/v2", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: token, "API-Version": "2024-10" },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json();
  if (json.errors || json.error_message) throw new Error(JSON.stringify(json.errors || json.error_message));
  return json.data;
}
const columns = [
  ["Phone", "phone"], ["Email", "email"], ["Items", "long_text"], ["Pickup date", "date"], ["Due date", "date"],
  ["Rental status", "status"], ["Card last 4", "text"], ["Late fee charged", "numbers"], ["Reminders sent", "text"], ["Data", "long_text"],
];
const { create_board } = await q(`mutation { create_board(board_name: "Robbie & Co. Rentals", board_kind: private) { id } }`);
for (const [title, type] of columns) {
  await q(`mutation ($b: ID!, $t: String!) { create_column(board_id: $b, title: $t, column_type: ${type}) { id } }`, { b: create_board.id, t: title });
  console.log("  + column", title);
}
console.log(`\nDone. Add this to .env.local:\nMONDAY_RENTALS_BOARD_ID=${create_board.id}`);

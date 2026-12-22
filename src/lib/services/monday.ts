import type { Rental } from "@/lib/domain/types";
import type { Store } from "./store";
import { env } from "./config";

/**
 * Monday.com adapter. Each rental is one item on the Rentals board.
 * Staff-readable columns are kept in sync; the "Data" text column holds the
 * full record (text columns have no 2,000-character cap, unlike long text).
 * Reads are cached so a free account stays well inside its daily API call limit.
 * Run `npm run setup:monday` to create the board with these columns.
 */
export const MONDAY_COLUMNS = {
  phone: { title: "Phone", type: "phone" },
  email: { title: "Email", type: "email" },
  items: { title: "Items", type: "long_text" },
  pickup: { title: "Pickup date", type: "date" },
  due: { title: "Due date", type: "date" },
  status: { title: "Rental status", type: "status" },
  card: { title: "Card last 4", type: "text" },
  fee: { title: "Late fee charged", type: "numbers" },
  sent: { title: "Reminders sent", type: "text" },
  data: { title: "Data", type: "text" },
} as const;

type Key = keyof typeof MONDAY_COLUMNS;

export async function mondayQuery<T = unknown>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
  const res = await fetch(process.env.MONDAY_API_URL || "https://api.monday.com/v2", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: env("MONDAY_API_TOKEN"), "API-Version": process.env.MONDAY_API_VERSION || "2026-10" },
    body: JSON.stringify({ query, variables }),
    cache: "no-store",
  });
  const json = (await res.json()) as { data?: T; errors?: { message: string }[]; error_message?: string };
  if (!res.ok || json.errors || json.error_message)
    throw new Error(`Monday.com: ${json.errors?.map((e) => e.message).join("; ") || json.error_message || res.statusText}`);
  return json.data as T;
}

let columnIds: Record<Key, string> | null = null;

async function columns(board: string): Promise<Record<Key, string>> {
  if (columnIds) return columnIds;
  const d = await mondayQuery<{ boards: { columns: { id: string; title: string }[] }[] }>(
    `query ($b: [ID!]) { boards(ids: $b) { columns { id title } } }`,
    { b: [board] },
  );
  const byTitle = new Map(d.boards[0]?.columns.map((c) => [c.title.toLowerCase(), c.id]));
  const out = {} as Record<Key, string>;
  for (const [k, c] of Object.entries(MONDAY_COLUMNS)) {
    const id = byTitle.get(c.title.toLowerCase());
    if (!id) throw new Error(`Monday.com board is missing the "${c.title}" column. Run npm run setup:monday.`);
    out[k as Key] = id;
  }
  columnIds = out;
  return out;
}

const statusLabel = { reserved: "Reserved", ready: "Ready", out: "Out", returned: "Returned", cancelled: "Cancelled" } as const;

function values(r: Rental, c: Record<Key, string>) {
  const v: Record<string, unknown> = {
    // Phone column needs a country; US numbers get one, others live in Data only.
    ...(r.phone.startsWith("+1") ? { [c.phone]: { phone: r.phone, countryShortName: "US" } } : {}),
    ...(r.email ? { [c.email]: { email: r.email, text: r.email } } : {}),
    [c.items]: { text: r.items },
    [c.pickup]: { date: r.pickupDate },
    [c.due]: { date: r.dueDate },
    [c.status]: { label: statusLabel[r.status] },
    [c.card]: r.cardLast4,
    [c.fee]: String(r.lateFeeCharged),
    [c.sent]: r.remindersSent.join(", "),
    [c.data]: JSON.stringify({ ...r, id: undefined }),
  };
  return v;
}

interface Item {
  id: string;
  name: string;
  column_values: { id: string; text: string | null }[];
}

function toRental(item: Item, c: Record<Key, string>): Rental | undefined {
  const raw = item.column_values.find((v) => v.id === c.data)?.text;
  if (!raw) return undefined;
  try {
    return { ...(JSON.parse(raw) as Rental), id: item.id };
  } catch {
    return undefined;
  }
}

// --- read cache ---
// Online the app runs on several servers at once, each with its own copy of this cache, so a change
// made on one server isn't seen by the others until their copy expires. Keep it short: lists may lag
// by up to 10 seconds, and the rental page and all money operations read the rental fresh.
const TTL = Number(process.env.MONDAY_CACHE_SECONDS || 10) * 1000;
let cache: { at: number; rentals: Rental[] } | null = null;
const fresh = () => cache && Date.now() - cache.at < TTL;
function put(r: Rental) {
  if (!cache) return;
  const i = cache.rentals.findIndex((x) => x.id === r.id);
  if (i >= 0) cache.rentals[i] = r;
  else cache.rentals.push(r);
}
/** For tests and the "refresh from Monday.com" action. */
export function clearMondayCache() {
  cache = null;
  columnIds = null;
}

export function mondayRentals(local: Store): Pick<Store, "listRentals" | "getRental" | "findRentalByPhone" | "findRentalByToken" | "createRental" | "updateRental"> {
  const board = env("MONDAY_RENTALS_BOARD_ID");
  const groupId = env("MONDAY_GROUP_ID") || undefined;
  void local;

  async function all(): Promise<Rental[]> {
    if (fresh()) return [...cache!.rentals].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    const c = await columns(board);
    const out: Rental[] = [];
    let cursor: string | null = null;
    do {
      const d: { boards?: { items_page: { cursor: string | null; items: Item[] } }[]; next_items_page?: { cursor: string | null; items: Item[] } } =
        cursor
          ? await mondayQuery(`query ($c: String!) { next_items_page(cursor: $c, limit: 200) { cursor items { id name column_values(ids: ["${c.data}"]) { id text } } } }`, { c: cursor })
          : await mondayQuery(`query ($b: [ID!]) { boards(ids: $b) { items_page(limit: 200) { cursor items { id name column_values(ids: ["${c.data}"]) { id text } } } } }`, { b: [board] });
      const page: { cursor: string | null; items: Item[] } = cursor ? d.next_items_page! : d.boards![0].items_page;
      for (const it of page.items) {
        const r = toRental(it, c);
        if (r) out.push(r);
      }
      cursor = page.cursor;
    } while (cursor);
    cache = { at: Date.now(), rentals: out };
    return [...out].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }

  return {
    listRentals: all,
    async getRental(id, opts) {
      if (!opts?.fresh && fresh()) return cache!.rentals.find((r) => r.id === id);
      const c = await columns(board);
      const d = await mondayQuery<{ items: Item[] }>(`query ($i: [ID!]) { items(ids: $i) { id name column_values(ids: ["${c.data}"]) { id text } } }`, { i: [id] });
      const r = d.items[0] ? toRental(d.items[0], c) : undefined;
      if (r) put(r);
      return r;
    },
    async findRentalByPhone(phone) {
      const digits = phone.replace(/\D/g, "").slice(-10);
      const list = (await all()).filter((r) => r.phone.replace(/\D/g, "").slice(-10) === digits);
      return list.find((r) => r.status === "out") ?? list.at(-1);
    },
    async findRentalByToken(t) {
      return (await all()).find((r) => r.measureToken === t);
    },
    async createRental(input) {
      const c = await columns(board);
      const draft: Rental = { ...input, id: "pending", createdAt: new Date().toISOString() };
      const d = await mondayQuery<{ create_item: { id: string } }>(
        `mutation ($b: ID!, $g: String, $n: String!, $v: JSON!) { create_item(board_id: $b, group_id: $g, item_name: $n, column_values: $v, create_labels_if_missing: true) { id } }`,
        { b: board, g: groupId, n: input.customerName, v: JSON.stringify(values(draft, c)) },
      );
      // The item id lives on the item itself, so one call is enough.
      const rental = { ...draft, id: d.create_item.id };
      put(rental);
      return rental;
    },
    async updateRental(id, patch) {
      const c = await columns(board);
      // Read the item itself, not the cache: another server may have changed it since we cached it.
      const current = await this.getRental(id, { fresh: true });
      if (!current) throw new Error("Rental not found");
      const next = { ...current, ...patch, id };
      await mondayQuery(
        `mutation ($b: ID!, $i: ID!, $v: JSON!) { change_multiple_column_values(board_id: $b, item_id: $i, column_values: $v, create_labels_if_missing: true) { id } }`,
        { b: board, i: id, v: JSON.stringify(values(next, c)) },
      );
      put(next);
      return next;
    },
  };
}

/** Post a message to the rental's Monday.com updates feed (best effort). */
export async function mondayNote(itemId: string, body: string) {
  if (!env("MONDAY_API_TOKEN") || !env("MONDAY_RENTALS_BOARD_ID")) return;
  try {
    await mondayQuery(`mutation ($i: ID!, $b: String!) { create_update(item_id: $i, body: $b) { id } }`, { i: itemId, b: body });
  } catch {
    /* the local message log still has it */
  }
}

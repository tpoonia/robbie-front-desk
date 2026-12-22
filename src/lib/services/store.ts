import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { Message, Rental, Settings, Wedding } from "@/lib/domain/types";
import { addDays, nyToday } from "@/lib/domain/rules";
import { config } from "./config";
import { mondayRentals } from "./monday";

export interface Store {
  listRentals(): Promise<Rental[]>;
  /** fresh: skip any read cache (use before taking or recording money). */
  getRental(id: string, opts?: { fresh?: boolean }): Promise<Rental | undefined>;
  findRentalByPhone(phone: string): Promise<Rental | undefined>;
  findRentalByToken(token: string): Promise<Rental | undefined>;
  createRental(r: Omit<Rental, "id" | "createdAt">): Promise<Rental>;
  updateRental(id: string, patch: Partial<Rental>): Promise<Rental>;
  listWeddings(): Promise<Wedding[]>;
  getWedding(id: string): Promise<Wedding | undefined>;
  findWeddingByToken(token: string): Promise<Wedding | undefined>;
  createWedding(w: Omit<Wedding, "id" | "createdAt" | "statusToken">): Promise<Wedding>;
  listMessages(rentalId?: string): Promise<Message[]>;
  getMessage(id: string): Promise<Message | undefined>;
  addMessage(m: Omit<Message, "id" | "at"> & { at?: string }): Promise<Message>;
  updateMessage(id: string, patch: Partial<Message>): Promise<Message>;
  getSettings(): Promise<Settings>;
  setSettings(s: Settings): Promise<Settings>;
  reset(): Promise<void>;
}

interface Db {
  rentals: Rental[];
  weddings: Wedding[];
  messages: Message[];
  settings: Settings;
}

const DATA_DIR = process.env.DATA_DIR || (process.env.VERCEL ? "/tmp/robbie" : path.join(process.cwd(), ".data"));
const FILE = path.join(DATA_DIR, "db.json");

let cache: Db | null = null;
let queue: Promise<unknown> = Promise.resolve();

/**
 * Online (Vercel), each request can run on a different server, so a file can't hold the data:
 * it lives in Upstash Redis instead (free, added from Vercel's Storage tab, which sets these).
 * On a computer it's the .data/db.json file.
 */
const REDIS_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || "";
const REDIS_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || "";
const KEY = process.env.REDIS_KEY || "robbie-front-desk:db";
export const persistence = REDIS_URL && REDIS_TOKEN ? "redis" : "file";
/** Online (Vercel) with no Redis: each server keeps its own copy, so saves get lost. */
export function notSaving(env: Record<string, string | undefined> = process.env, mode: string = persistence): boolean {
  return mode === "file" && !!env.VERCEL;
}
if (notSaving()) console.warn("[store] Online without a database: add Upstash Redis in Vercel > Storage, or activity, weddings and stock counts won't stick.");

async function redis<T>(cmd: (string | number)[]): Promise<T> {
  const res = await fetch(REDIS_URL, { method: "POST", headers: { Authorization: `Bearer ${REDIS_TOKEN}` }, body: JSON.stringify(cmd), cache: "no-store" });
  const j = (await res.json().catch(() => ({}))) as { result?: T; error?: string };
  if (!res.ok || j.error) throw new Error(`Database: ${j.error ?? `HTTP ${res.status}`}`);
  return j.result as T;
}
/** Save only if nobody else saved since we read (version check), so two servers can't overwrite each other. */
const SAVE_IF_UNCHANGED = "if (redis.call('GET', KEYS[2]) or '0') == ARGV[1] then redis.call('SET', KEYS[1], ARGV[2]); redis.call('SET', KEYS[2], ARGV[3]); return 1 else return 0 end";
const MAX_MESSAGES = 3000; // keep the stored history well under the database's size limit

async function readRedis(): Promise<{ db: Db; v: string }> {
  const [raw, v] = await redis<[string | null, string | null]>(["MGET", KEY, `${KEY}:v`]);
  return { db: withoutSamples(raw ? (JSON.parse(raw) as Db) : seed()), v: v ?? "0" };
}
async function writeRedis(db: Db, v: string): Promise<boolean> {
  if (db.messages.length > MAX_MESSAGES) db.messages = db.messages.slice(-MAX_MESSAGES);
  const ok = await redis<number>(["EVAL", SAVE_IF_UNCHANGED, 2, KEY, `${KEY}:v`, v, JSON.stringify(db), String(Number(v) + 1)]);
  return ok === 1;
}

async function load(): Promise<Db> {
  if (persistence === "redis") return (await readRedis()).db;
  if (cache) return cache;
  try {
    cache = withoutSamples(JSON.parse(await fs.readFile(FILE, "utf8")) as Db);
  } catch {
    cache = seed();
    await save(cache);
  }
  return cache;
}

async function save(db: Db) {
  if (persistence === "redis") {
    const { v } = await readRedis();
    await writeRedis(db, v);
    return;
  }
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(FILE, JSON.stringify(db, null, 2));
}

/** Serialise writes so two requests can't overwrite each other (online: read, change, save-if-unchanged, retry). */
function write<T>(fn: (db: Db) => T | Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    if (persistence === "redis") {
      for (let attempt = 0; attempt < 5; attempt++) {
        const { db, v } = await readRedis();
        const out = await fn(db);
        if (await writeRedis(db, v)) return out;
        await new Promise((r) => setTimeout(r, 40 * (attempt + 1)));
      }
      throw new Error("The database was busy; please try again.");
    }
    const db = await load();
    const out = await fn(db);
    await save(db);
    return out;
  });
  queue = run.catch(() => undefined);
  return run;
}

const token = () => randomUUID().replace(/-/g, "").slice(0, 16);

export const localStore: Store = {
  async listRentals() {
    return [...(await load()).rentals].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  },
  async getRental(id) {
    return (await load()).rentals.find((r) => r.id === id);
  },
  async findRentalByPhone(phone) {
    const digits = phone.replace(/\D/g, "").slice(-10);
    const list = (await load()).rentals.filter((r) => r.phone.replace(/\D/g, "").slice(-10) === digits);
    return list.find((r) => r.status === "out") ?? list.at(-1);
  },
  async findRentalByToken(t) {
    return (await load()).rentals.find((r) => r.measureToken === t);
  },
  createRental(r) {
    return write((db) => {
      const rental: Rental = { ...r, id: `r_${token()}`, createdAt: new Date().toISOString() };
      db.rentals.push(rental);
      return rental;
    });
  },
  updateRental(id, patch) {
    return write((db) => {
      const i = db.rentals.findIndex((r) => r.id === id);
      if (i < 0) throw new Error("Rental not found");
      db.rentals[i] = { ...db.rentals[i], ...patch, id };
      return db.rentals[i];
    });
  },
  async listWeddings() {
    return [...(await load()).weddings].sort((a, b) => a.weddingDate.localeCompare(b.weddingDate));
  },
  async getWedding(id) {
    return (await load()).weddings.find((w) => w.id === id);
  },
  async findWeddingByToken(t) {
    return (await load()).weddings.find((w) => w.statusToken === t);
  },
  createWedding(w) {
    return write((db) => {
      const wedding: Wedding = { ...w, id: `w_${token()}`, statusToken: token(), createdAt: new Date().toISOString() };
      db.weddings.push(wedding);
      return wedding;
    });
  },
  async listMessages(rentalId) {
    const all = (await load()).messages;
    return (rentalId ? all.filter((m) => m.rentalId === rentalId) : all).slice().sort((a, b) => a.at.localeCompare(b.at));
  },
  async getMessage(id) {
    return (await load()).messages.find((m) => m.id === id);
  },
  addMessage(m) {
    return write((db) => {
      const msg: Message = { ...m, id: `m_${token()}`, at: m.at ?? new Date().toISOString() };
      db.messages.push(msg);
      return msg;
    });
  },
  updateMessage(id, patch) {
    return write((db) => {
      const i = db.messages.findIndex((m) => m.id === id);
      if (i < 0) throw new Error("Message not found");
      db.messages[i] = { ...db.messages[i], ...patch, id };
      return db.messages[i];
    });
  },
  async getSettings() {
    return (await load()).settings;
  },
  setSettings(s) {
    return write((db) => {
      db.settings = { ...db.settings, ...s };
      return db.settings;
    });
  },
  async reset() {
    cache = seed();
    await save(cache);
  },
};

/** Rentals live in Monday.com when connected; weddings, messages and settings stay local. */
export function getStore(): Store {
  if (config.store === "live") return { ...localStore, ...mondayRentals(localStore) };
  return localStore;
}

/**
 * With Monday connected, rentals come from the board, so the sample weddings and sample
 * alerts would point at sample rentals that don't exist there (opening them gave a 404).
 * Drop anything tied to a sample rental or the sample wedding.
 */
export function withoutSamples(db: Db): Db {
  if (config.store !== "live") return db;
  const ids = new Set(sampleData().rentals.map((r) => r.id));
  return {
    ...db,
    rentals: db.rentals.filter((r) => !ids.has(r.id)),
    weddings: db.weddings.filter((w) => w.id !== "w_demo"),
    messages: db.messages.filter((m) => !(m.rentalId && ids.has(m.rentalId))),
  };
}

function seed(): Db {
  return withoutSamples(sampleData());
}

function sampleData(): Db {
  const t = nyToday();
  const now = new Date().toISOString();
  const wid = "w_demo";
  const base = {
    consent: true,
    remindersSent: [] as string[],
    lateFeeCharged: 0,
    createdAt: now,
    cardBrand: "VISA",
  };
  const rentals: Rental[] = [
    { ...base, id: "r_demo1", styleId: "black-black-sterling-471", customerName: "James Ortiz", phone: "+12125550142", email: "james.ortiz@example.com", items: "Black peak-lapel tux 40R, white shirt 15.5/34, bow tie, patent shoes 10", pickupDate: addDays(t, -3), dueDate: addDays(t, 2), status: "out", squareCustomerId: "DEMO_CUS_1", squareCardId: "ccof:demo1", cardLast4: "4242", remindersSent: ["d4", "d3"], packageId: "full", price: 243, deposit: 100, paidAmount: 243 },
    { ...base, id: "r_demo2", styleId: "blue-navy-sterling-suit-371", customerName: "Marcus Bell", phone: "+12125550178", email: "marcus.bell@example.com", items: "Navy suit 42L, light blue shirt, burgundy tie", pickupDate: addDays(t, -4), dueDate: addDays(t, 1), status: "out", squareCustomerId: "DEMO_CUS_2", squareCardId: "ccof:demo2", cardLast4: "1881", remindersSent: ["d4", "d3", "d2"], packageId: "jacket-pants", price: 179, deposit: 100, paidAmount: 179 },
    { ...base, id: "r_demo3", styleId: "black-black-raven-204", customerName: "Daniel Kim", phone: "+12125550113", email: "daniel.kim@example.com", items: "Midnight shawl tux 38R, studs and cufflinks, shoes 9", pickupDate: addDays(t, -5), dueDate: t, status: "out", squareCustomerId: "DEMO_CUS_3", squareCardId: "ccof:demo3", cardLast4: "0005", cardBrand: "MASTERCARD", remindersSent: ["d4", "d3", "d2", "d1", "call"], callOutcome: "confirmed", packageId: "full", price: 243, deposit: 100, paidAmount: 243 },
    { ...base, id: "r_demo4", styleId: "gray-medium-gray-3-piece", customerName: "Anthony Russo", phone: "+12125550199", email: "anthony.russo@example.com", items: "Grey three-piece suit 44R, shoes 11", pickupDate: addDays(t, -7), dueDate: addDays(t, -2), status: "out", squareCustomerId: "DEMO_CUS_4", squareCardId: "ccof:demo4", cardLast4: "3220", remindersSent: ["d4", "d3", "d2", "d1", "call", "d0", `overdue:${addDays(t, -1)}`], callOutcome: "no-answer", packageId: "custom", price: 210, deposit: 100, paidAmount: 210 },
    { ...base, id: "r_demo5", styleId: "white-ivory-dawson-sarno-160", customerName: "Chris Okafor", phone: "+12125550120", email: "chris.okafor@example.com", items: "Ivory dinner jacket 40L, black trousers 34, bow tie", pickupDate: addDays(t, 1), dueDate: addDays(t, 5), status: "reserved", squareCustomerId: "DEMO_CUS_5", squareCardId: "ccof:demo5", cardLast4: "9424", packageId: "full", price: 243, deposit: 100, paidAmount: 100 },
    { ...base, id: "r_demo6", styleId: "black-black-sterling-471", customerName: "Leo Martinez", phone: "+12125550166", email: "leo.martinez@example.com", items: "Black tux 42R full package", pickupDate: addDays(t, -10), dueDate: addDays(t, -6), status: "returned", returnedDate: addDays(t, -6), squareCustomerId: "DEMO_CUS_6", squareCardId: "ccof:demo6", cardLast4: "5100", remindersSent: ["d2", "d1", "d0", "thanks"], packageId: "full", price: 243, deposit: 100, paidAmount: 243 },
    { ...base, id: "r_demo7", styleId: "white-ivory-harrison-sarno-161", customerName: "Sofia Reyes", phone: "+12125550177", email: "sofia.reyes@example.com", items: "Women's ivory tuxedo suit, size 6, black loafers 8", pickupDate: addDays(t, -1), dueDate: addDays(t, 3), status: "out", remindersSent: ["d4"], measurements: { fit: "women", bust: "34", waist: "27", hips: "37", inseam: "30", shoulder: "15", dressSize: "6", shoe: "8", submittedAt: now }, squareCustomerId: "DEMO_CUS_10", squareCardId: "ccof:demo10", cardLast4: "6011", cardBrand: "DISCOVER", packageId: "custom", price: 220, deposit: 100, paidAmount: 100, lateFeePerDay: 30 },
    // Wedding party
    { ...base, id: "r_wed1", styleId: "blue-navy-tuxedo-navy-satin-lapel", customerName: "Ethan Lee", phone: "+12125550101", email: "ethan.lee@example.com", items: "Groom: navy shawl tux 40R, shoes 10", pickupDate: addDays(t, 6), dueDate: addDays(t, 10), status: "reserved", weddingId: wid, measureToken: "ethanleemeasure01", measurements: { fit: "men", chest: "40", waist: "33", inseam: "32", sleeve: "34", neck: "15.5", jacketSize: "40R", shoe: "10", submittedAt: now }, packageId: "full", price: 243, deposit: 100, paidAmount: 243, squareCustomerId: "DEMO_CUS_7", squareCardId: "ccof:demo7", cardLast4: "4242" },
    { ...base, id: "r_wed2", styleId: "black-black-chandler-155", customerName: "Ryan Patel", phone: "+12125550102", email: "ryan.patel@example.com", items: "Groomsman: black tux, size TBD", pickupDate: addDays(t, 6), dueDate: addDays(t, 10), status: "reserved", weddingId: wid, measureToken: "ryanpatelmeasure2", measurements: { fit: "men", chest: "42", waist: "34", inseam: "31", sleeve: "33", neck: "16", shoe: "11", submittedAt: now }, packageId: "full", price: 243, deposit: 100, paidAmount: 100, squareCustomerId: "DEMO_CUS_8", squareCardId: "ccof:demo8", cardLast4: "1111" },
    { ...base, id: "r_wed3", styleId: "black-black-chandler-155", customerName: "Sam Brooks", phone: "+13105550103", email: "sam.brooks@example.com", items: "Groomsman (out of town, Los Angeles): black tux", pickupDate: addDays(t, 6), dueDate: addDays(t, 10), status: "reserved", weddingId: wid, measureToken: "sambrooksmeasur3", squareCustomerId: "DEMO_CUS_9", squareCardId: "ccof:demo-decline-9", cardLast4: "0010", packageId: "full", price: 243, deposit: 100, paidAmount: 0, chargeAttempts: 1 },
    { ...base, id: "r_wed4", styleId: "black-black-chandler-155", customerName: "Noah Fischer", phone: "+16175550104", email: "noah.fischer@example.com", items: "Groomsman (out of town, Boston): black tux", pickupDate: addDays(t, 6), dueDate: addDays(t, 10), status: "reserved", weddingId: wid, measureToken: "noahfischermeas4", squareCustomerId: "", squareCardId: "", cardLast4: "" },
  ];
  const weddings: Wedding[] = [
    { id: wid, name: "Lee–Moreno wedding", weddingDate: addDays(t, 8), groomName: "Ethan Lee", groomPhone: "+12125550101", groomEmail: "ethan.lee@example.com", fittingDate: addDays(t, 3), statusToken: "leemorenostatus1", createdAt: now },
  ];
  // Times in New York (UTC-5 in winter): 10am reminders, 3pm calls.
  const at = (d: string, nyHour: number, min = 0) => `${d}T${String(nyHour + 5).padStart(2, "0")}:${String(min).padStart(2, "0")}:00.000Z`;
  const messages: Message[] = [
    { id: "m_s1", rentalId: "r_demo2", channel: "sms", direction: "out", to: "+12125550178", key: "d2", body: "Hi Marcus, a reminder that your Robbie & Co. rental is due back in 2 days. Late returns are $40/day. Reply with any questions. — Robbie & Co.", status: "delivered", at: at(addDays(t, -1), 10) },
    { id: "m_s2", rentalId: "r_demo3", channel: "sms", direction: "out", to: "+12125550113", key: "d1", body: "Hi Daniel, a reminder that your Robbie & Co. rental is due back tomorrow. Late returns are $40/day. Reply with any questions. — Robbie & Co.", status: "delivered", at: at(addDays(t, -1), 10, 1) },
    { id: "m_s3", rentalId: "r_demo4", channel: "call", direction: "out", to: "+12125550199", key: "call", body: "Hello Anthony, this is a reminder from Robbie and Company. Your rental is due back tomorrow at 149 West 36th Street.", status: "delivered", at: at(addDays(t, -3), 15) },
    { id: "m_s3b", rentalId: "r_demo4", channel: "note", direction: "out", body: "Reminder call: no answer.", status: "handled", at: at(addDays(t, -3), 15, 1) },
    { id: "m_s4", rentalId: "r_demo4", channel: "sms", direction: "in", from: "+12125550199", body: "Sorry! Can my brother drop it off on Saturday instead?", status: "flagged", ai: { kind: "flag", reason: "Someone else returning it", suggestedReply: "Hi Anthony, of course your brother can drop it off. The late fee is $40 per day until it's back, so Saturday would add to the current total. — Robbie & Co." }, at: at(addDays(t, -1), 17, 42) },
  ];
  messages.push({ id: "m_s5", rentalId: "r_wed3", channel: "note", direction: "out", key: "payfail:deposit", status: "flagged", ai: { kind: "flag", reason: "Payment failed" }, body: "Payment problem: the $100 deposit didn't go through on the card ending 0010. Square said: Authorization error: 'GENERIC_DECLINE'. Call the customer for another card, or try again from the rental page.", at: at(addDays(t, -1), 11, 5) });
  // Payment history for the sample rentals, so refunds can be shown.
  for (const r of rentals) {
    const paid = r.paidAmount ?? 0;
    if (paid <= 0) continue;
    const dep = Math.min(r.deposit ?? paid, paid);
    const when = `${r.pickupDate < t ? r.pickupDate : addDays(t, -1)}T16:00:00.000Z`;
    r.payments = [{ id: `DEMO_PAY_${r.id}_dep`, kind: "deposit", amount: dep, at: when }];
    if (paid > dep) r.payments.push({ id: `DEMO_PAY_${r.id}_bal`, kind: "balance", amount: paid - dep, at: when });
  }
  return { rentals, weddings, messages, settings: {} };
}

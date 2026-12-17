import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { Message, Rental, Settings, Wedding } from "@/lib/domain/types";
import { addDays, nyToday } from "@/lib/domain/rules";
import { config } from "./config";
import { mondayRentals } from "./monday";

export interface Store {
  listRentals(): Promise<Rental[]>;
  getRental(id: string): Promise<Rental | undefined>;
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

async function load(): Promise<Db> {
  if (cache) return cache;
  try {
    cache = JSON.parse(await fs.readFile(FILE, "utf8")) as Db;
  } catch {
    cache = seed();
    await save(cache);
  }
  return cache;
}

async function save(db: Db) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(FILE, JSON.stringify(db, null, 2));
}

/** Serialise writes so two requests can't overwrite each other. */
function write<T>(fn: (db: Db) => T | Promise<T>): Promise<T> {
  const run = queue.then(async () => {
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

function seed(): Db {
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
    { ...base, id: "r_demo1", customerName: "James Ortiz", phone: "+12125550142", email: "james.ortiz@example.com", items: "Black peak-lapel tux 40R, white shirt 15.5/34, bow tie, patent shoes 10", pickupDate: addDays(t, -3), dueDate: addDays(t, 2), status: "out", squareCustomerId: "DEMO_CUS_1", squareCardId: "ccof:demo1", cardLast4: "4242" },
    { ...base, id: "r_demo2", customerName: "Marcus Bell", phone: "+12125550178", email: "marcus.bell@example.com", items: "Navy suit 42L, light blue shirt, burgundy tie", pickupDate: addDays(t, -4), dueDate: addDays(t, 1), status: "out", squareCustomerId: "DEMO_CUS_2", squareCardId: "ccof:demo2", cardLast4: "1881", remindersSent: ["d2"] },
    { ...base, id: "r_demo3", customerName: "Daniel Kim", phone: "+12125550113", email: "daniel.kim@example.com", items: "Midnight shawl tux 38R, studs and cufflinks, shoes 9", pickupDate: addDays(t, -5), dueDate: t, status: "out", squareCustomerId: "DEMO_CUS_3", squareCardId: "ccof:demo3", cardLast4: "0005", cardBrand: "MASTERCARD", remindersSent: ["d2", "d1"] },
    { ...base, id: "r_demo4", customerName: "Anthony Russo", phone: "+12125550199", email: "anthony.russo@example.com", items: "Grey three-piece suit 44R, shoes 11", pickupDate: addDays(t, -7), dueDate: addDays(t, -2), status: "out", squareCustomerId: "DEMO_CUS_4", squareCardId: "ccof:demo4", cardLast4: "3220", remindersSent: ["d2", "d1", "d0", "call", `overdue:${addDays(t, -1)}`] },
    { ...base, id: "r_demo5", customerName: "Chris Okafor", phone: "+12125550120", email: "chris.okafor@example.com", items: "Ivory dinner jacket 40L, black trousers 34, bow tie", pickupDate: addDays(t, 1), dueDate: addDays(t, 5), status: "reserved", squareCustomerId: "DEMO_CUS_5", squareCardId: "ccof:demo5", cardLast4: "9424" },
    { ...base, id: "r_demo6", customerName: "Leo Martinez", phone: "+12125550166", email: "leo.martinez@example.com", items: "Black tux 42R full package", pickupDate: addDays(t, -10), dueDate: addDays(t, -6), status: "returned", squareCustomerId: "DEMO_CUS_6", squareCardId: "ccof:demo6", cardLast4: "5100", remindersSent: ["d2", "d1", "d0", "thanks"] },
    // Wedding party
    { ...base, id: "r_wed1", customerName: "Ethan Lee", phone: "+12125550101", email: "ethan.lee@example.com", items: "Groom: navy shawl tux 40R, shoes 10", pickupDate: addDays(t, 6), dueDate: addDays(t, 10), status: "reserved", weddingId: wid, measureToken: "ethanleemeasure01", measurements: { chest: "40", waist: "33", inseam: "32", sleeve: "34", neck: "15.5", shoe: "10", submittedAt: now }, squareCustomerId: "DEMO_CUS_7", squareCardId: "ccof:demo7", cardLast4: "4242" },
    { ...base, id: "r_wed2", customerName: "Ryan Patel", phone: "+12125550102", email: "ryan.patel@example.com", items: "Groomsman: black tux, size TBD", pickupDate: addDays(t, 6), dueDate: addDays(t, 10), status: "reserved", weddingId: wid, measureToken: "ryanpatelmeasure2", measurements: { chest: "42", waist: "34", inseam: "31", sleeve: "33", neck: "16", shoe: "11", submittedAt: now }, squareCustomerId: "DEMO_CUS_8", squareCardId: "ccof:demo8", cardLast4: "1111" },
    { ...base, id: "r_wed3", customerName: "Sam Brooks", phone: "+13105550103", email: "sam.brooks@example.com", items: "Groomsman (out of town, Los Angeles): black tux", pickupDate: addDays(t, 6), dueDate: addDays(t, 10), status: "reserved", weddingId: wid, measureToken: "sambrooksmeasur3", squareCustomerId: "DEMO_CUS_9", squareCardId: "ccof:demo9", cardLast4: "7777" },
    { ...base, id: "r_wed4", customerName: "Noah Fischer", phone: "+16175550104", email: "noah.fischer@example.com", items: "Groomsman (out of town, Boston): black tux", pickupDate: addDays(t, 6), dueDate: addDays(t, 10), status: "reserved", weddingId: wid, measureToken: "noahfischermeas4", squareCustomerId: "", squareCardId: "", cardLast4: "" },
  ];
  const weddings: Wedding[] = [
    { id: wid, name: "Lee–Moreno wedding", weddingDate: addDays(t, 8), groomName: "Ethan Lee", groomPhone: "+12125550101", groomEmail: "ethan.lee@example.com", fittingDate: addDays(t, 3), statusToken: "leemorenostatus1", createdAt: now },
  ];
  // Times in New York (UTC-5 in winter): 10am reminders, 3pm calls.
  const at = (d: string, nyHour: number, min = 0) => `${d}T${String(nyHour + 5).padStart(2, "0")}:${String(min).padStart(2, "0")}:00.000Z`;
  const messages: Message[] = [
    { id: "m_s1", rentalId: "r_demo2", channel: "sms", direction: "out", to: "+12125550178", key: "d2", body: "Hi Marcus, a reminder that your Robbie & Co. rental is due back in 2 days. Late returns are $40/day. Reply with any questions. — Robbie & Co.", status: "delivered", at: at(addDays(t, -1), 10) },
    { id: "m_s2", rentalId: "r_demo3", channel: "sms", direction: "out", to: "+12125550113", key: "d1", body: "Hi Daniel, a reminder that your Robbie & Co. rental is due back tomorrow. Late returns are $40/day. Reply with any questions. — Robbie & Co.", status: "delivered", at: at(addDays(t, -1), 10, 1) },
    { id: "m_s3", rentalId: "r_demo4", channel: "call", direction: "out", to: "+12125550199", key: "call", body: "Due-day reminder call — no answer, voicemail left.", status: "delivered", at: at(addDays(t, -2), 15) },
    { id: "m_s4", rentalId: "r_demo4", channel: "sms", direction: "in", from: "+12125550199", body: "Sorry! Can my brother drop it off on Saturday instead?", status: "flagged", ai: { kind: "flag", reason: "Someone else returning it", suggestedReply: "Hi Anthony, of course your brother can drop it off. The late fee is $40 per day until it's back, so Saturday would add to the current total. — Robbie & Co." }, at: at(addDays(t, -1), 17, 42) },
  ];
  return { rentals, weddings, messages, settings: {} };
}

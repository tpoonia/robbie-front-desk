import { describe, expect, it, vi, beforeEach } from "vitest";

// A tiny stand-in for Upstash Redis's REST API (MGET, GET, SET, EVAL of our save-if-unchanged script).
const data = new Map<string, string>();
let beforeEval: (() => Promise<void>) | null = null;
async function fakeRedis(_url: string, init: { body: string }) {
  const [cmd, ...args] = JSON.parse(init.body) as string[];
  let result: unknown = null;
  if (cmd === "MGET") result = args.map((k) => data.get(k) ?? null);
  else if (cmd === "GET") result = data.get(args[0]) ?? null;
  else if (cmd === "SET") { data.set(args[0], args[1]); result = "OK"; }
  else if (cmd === "EVAL") {
    if (beforeEval) { const f = beforeEval; beforeEval = null; await f(); }
    const [, , k1, k2, expected, value, next] = args;
    if ((data.get(k2) ?? "0") === expected) { data.set(k1, value); data.set(k2, next); result = 1; } else result = 0;
  } else throw new Error("unexpected " + cmd);
  return { ok: true, status: 200, json: async () => ({ result }) };
}

async function server() {
  vi.resetModules();
  process.env.KV_REST_API_URL = "https://fake.upstash.io";
  process.env.KV_REST_API_TOKEN = "t";
  return (await import("./store")) as typeof import("./store");
}

describe("online database (Upstash Redis)", () => {
  beforeEach(() => { data.clear(); vi.stubGlobal("fetch", vi.fn(fakeRedis)); });

  it("is used when Vercel's Redis settings are present", async () => {
    const a = await server();
    expect(a.persistence).toBe("redis");
  });

  it("shares data between servers", async () => {
    const a = (await server()).getStore();
    await a.setSettings({ stock: { "black-black-raven-204": 7 } });
    const b = (await server()).getStore();
    expect((await b.getSettings()).stock?.["black-black-raven-204"]).toBe(7);
  });

  it("keeps both changes when two servers save at the same moment", async () => {
    const a = (await server()).getStore();
    const b = (await server()).getStore();
    await a.getSettings(); // seed
    // While server A is saving, server B saves a different change first.
    beforeEval = async () => { await b.setSettings({ stock: { "red-red-mk-604": 3 } }); };
    await a.setSettings({ demoToday: "2030-01-01" });
    const fresh = await (await server()).getStore().getSettings();
    expect(fresh.demoToday).toBe("2030-01-01");
    expect(fresh.stock?.["red-red-mk-604"]).toBe(3);
  });
});

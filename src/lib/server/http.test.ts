import { describe, it, expect } from "vitest";
import { z } from "zod";
import { friendlyIssues, handle } from "./http";

describe("API errors staff can read", () => {
  it("turns technical validation errors into plain English", () => {
    const r = z.object({ name: z.string().min(2), weddingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), groomEmail: z.string().email(), groomPhone: z.string().min(1) })
      .safeParse({ name: "x", weddingDate: "nope", groomEmail: "bad", groomPhone: "" });
    const msg = friendlyIssues(r.error!);
    expect(msg).toBe("Name is too short. Wedding date isn't valid. Groom email isn't a valid email. Groom phone is required.");
    expect(msg).not.toMatch(/pattern|expected|string/);
  });

  it("answers a test-mode card with 400 (fix it), not 500 (server broke)", async () => {
    const res = await handle(async () => { throw new Error("This card was saved while Square was in test mode, so Square doesn't have it."); });
    expect(res.status).toBe(400);
  });

  it("still answers unexpected errors with 500", async () => {
    const res = await handle(async () => { throw new Error("socket hang up"); });
    expect(res.status).toBe(500);
  });
});

describe("cancel errors are fixable (400)", () => {
  it("answers 400 for cancelling a suit that's out", async () => {
    const res = await handle(async () => { throw new Error("Only a booking that hasn't been picked up can be cancelled"); });
    expect(res.status).toBe(400);
  });
});

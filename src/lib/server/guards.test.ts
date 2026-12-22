import { afterEach, describe, expect, it, vi } from "vitest";
import { loginBlocked } from "./auth";

afterEach(() => vi.unstubAllEnvs());

describe("staff sign-in once the app is online", () => {
  it("is open on a Mac running the app, even with the demo password", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("STAFF_PASSWORD", "");
    expect(loginBlocked()).toBeNull();
  });
  it("is refused online until a real staff password is set", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("STAFF_PASSWORD", "");
    vi.stubEnv("SESSION_SECRET", "x".repeat(64));
    expect(loginBlocked()).toMatch(/staff password/i);
    vi.stubEnv("STAFF_PASSWORD", "robbie-demo");
    expect(loginBlocked()).toMatch(/staff password/i);
    vi.stubEnv("STAFF_PASSWORD", "short");
    expect(loginBlocked()).toMatch(/at least 10/i);
  });
  it("is refused online without a session secret", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("STAFF_PASSWORD", "a-long-staff-password");
    vi.stubEnv("SESSION_SECRET", "");
    expect(loginBlocked()).toMatch(/SESSION_SECRET/);
    vi.stubEnv("SESSION_SECRET", "x".repeat(64));
    expect(loginBlocked()).toBeNull();
  });
});

describe("demo tools", () => {
  it("are on while texts are pretend on the Mac, off online unless asked for", async () => {
    const { demoToolsOn } = await import("@/lib/services/config");
    vi.stubEnv("NODE_ENV", "development");
    expect(demoToolsOn("demo")).toBe(true);
    expect(demoToolsOn("live")).toBe(false);
    vi.stubEnv("NODE_ENV", "production");
    expect(demoToolsOn("demo")).toBe(false);
    vi.stubEnv("ENABLE_DEMO_CLOCK", "true");
    expect(demoToolsOn("live")).toBe(true);
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("ENABLE_DEMO_CLOCK", "false");
    expect(demoToolsOn("demo")).toBe(false);
  });
});

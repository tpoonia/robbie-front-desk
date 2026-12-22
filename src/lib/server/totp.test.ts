import { describe, it, expect } from "vitest";
import { totp, verifyTotp, newSecret } from "./totp";

// RFC 6238 test secret "12345678901234567890" in base32
const S = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";

describe("authenticator codes (RFC 6238)", () => {
  it("matches the official test values", () => {
    expect(totp(S, 59_000)).toBe("287082");
    expect(totp(S, 1111111109_000)).toBe("081804");
    expect(totp(S, 1234567890_000)).toBe("005924");
  });
  it("accepts the current code and one step either side, nothing else", () => {
    const now = 1234567890_000;
    expect(verifyTotp(S, totp(S, now), now).ok).toBe(true);
    expect(verifyTotp(S, totp(S, now - 30_000), now).ok).toBe(true);
    expect(verifyTotp(S, totp(S, now - 90_000), now).ok).toBe(false);
    expect(verifyTotp(S, "000000", now).ok).toBe(false);
    expect(verifyTotp(S, "abc", now).ok).toBe(false);
  });
  it("makes 32-character base32 secrets", () => {
    expect(newSecret()).toMatch(/^[A-Z2-7]{32}$/);
  });
});

import { describe, expect, it } from "vitest";
import { brandOf, expiryError, formatExpiry, validateCard } from "./card";

const now = new Date(2026, 11, 17); // 17 Dec 2026
const good = { number: "4111 1111 1111 1111", exp: "12/26", cvc: "111", zip: "94103" };

describe("expiry", () => {
  it("needs MM/YY", () => {
    expect(expiryError("1226", now)).toMatch(/MM\/YY/);
    expect(expiryError("12/2026", now)).toMatch(/MM\/YY/);
    expect(expiryError("ab/cd", now)).toMatch(/MM\/YY/);
  });
  it("rejects month 00 and 13", () => {
    expect(expiryError("00/27", now)).toMatch(/01 to 12/);
    expect(expiryError("13/27", now)).toMatch(/01 to 12/);
  });
  it("is good through the end of the current month, expired before it", () => {
    expect(expiryError("12/26", now)).toBeUndefined();
    expect(expiryError("11/26", now)).toBe("This card has expired");
    expect(expiryError("01/20", now)).toBe("This card has expired");
    expect(expiryError("01/27", now)).toBeUndefined();
  });
  it("refuses dates more than 20 years out", () => {
    expect(expiryError("12/46", now)).toBeUndefined();
    expect(expiryError("01/47", now)).toMatch(/year/);
  });
});

describe("validateCard", () => {
  it("accepts Square's test Visa", () => {
    expect(validateCard(good, now)).toMatchObject({ ok: true, brand: "VISA" });
  });
  it("checks number length per brand and the checksum", () => {
    expect(validateCard({ ...good, number: "4111 1111 1111 1112" }, now).errors.number).toBeTruthy();
    expect(validateCard({ ...good, number: "4111 1111 1111" }, now).errors.number).toBeTruthy();
    expect(validateCard({ ...good, number: "3782 822463 10005", cvc: "1234" }, now)).toMatchObject({ ok: true, brand: "AMEX" });
  });
  it("needs 4 digits of CVC for Amex and 3 otherwise", () => {
    expect(validateCard({ ...good, cvc: "1111" }, now).errors.cvc).toMatch(/3-digit/);
    expect(validateCard({ ...good, number: "378282246310005", cvc: "111" }, now).errors.cvc).toMatch(/4-digit/);
  });
  it("needs a 5-digit ZIP", () => {
    expect(validateCard({ ...good, zip: "" }, now).errors.zip).toBeTruthy();
    expect(validateCard({ ...good, zip: "9410" }, now).errors.zip).toBeTruthy();
  });
  it("reports every bad field at once", () => {
    expect(Object.keys(validateCard({ number: "", exp: "", cvc: "", zip: "" }, now).errors).sort()).toEqual(["cvc", "exp", "number", "zip"]);
  });
  it("knows the brands", () => {
    expect(brandOf("5105105105105100")).toBe("MASTERCARD");
    expect(brandOf("2223003122003222")).toBe("MASTERCARD");
    expect(brandOf("6011111111111117")).toBe("DISCOVER");
  });
});

describe("formatExpiry", () => {
  it("inserts the slash and pads single months", () => {
    expect(formatExpiry("1229", "")).toBe("12/29");
    expect(formatExpiry("4", "")).toBe("04/");
    expect(formatExpiry("1", "")).toBe("1");
    expect(formatExpiry("12", "1")).toBe("12/");
  });
  it("lets backspace remove the slash", () => {
    expect(formatExpiry("12", "12/")).toBe("1");
  });
});

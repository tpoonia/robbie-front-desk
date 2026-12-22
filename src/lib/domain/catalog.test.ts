import { describe, expect, it } from "vitest";
import { STYLES, available, defaultStock, stockFor, styleById } from "./catalog";

const r = (o: Partial<{ id: string; styleId: string; status: string; pickupDate: string; dueDate: string }>) => ({ id: "x", styleId: "s", status: "reserved", pickupDate: "2026-12-10", dueDate: "2026-12-14", ...o });

describe("catalog", () => {
  it("has every style from the site with unique ids", () => {
    expect(STYLES.length).toBe(67);
    expect(new Set(STYLES.map((s) => s.id)).size).toBe(67);
    expect(styleById("black-black-sterling-471")?.name).toBe("Black Sterling 471");
  });
  it("uses saved stock over the placeholder, ignoring bad values", () => {
    expect(stockFor("blue-blue-velvet", undefined)).toBe(0);
    expect(stockFor("blue-blue-velvet", { "blue-blue-velvet": 5 })).toBe(5);
    expect(stockFor("gray-light-gray", { "gray-light-gray": -1 })).toBe(defaultStock("gray-light-gray"));
  });
});

describe("photos and colours", () => {
  it("has a photo from Robbie's site for every style the site shows one for", () => {
    const withPhoto = STYLES.filter((s) => s.photo);
    expect(withPhoto).toHaveLength(53);
    for (const s of withPhoto) expect(s.photo).toMatch(/^https:\/\/robbiesuitsnyc\.com\/wp-content\/uploads\/20\d\d\/\d\d\/.+\.jpg$/);
  });
  it("matches numbered styles to the photo with the same number", () => {
    for (const s of STYLES.filter((x) => x.photo && /\d{3,4}$/.test(x.name) && x.group !== "collection")) {
      const num = s.name.match(/(\d{3,4})$/)![1];
      expect(s.photo, s.name).toContain(`/${num}`);
    }
  });
  it("gives every style a colour", () => {
    expect(styleById("black-black-sterling-471")?.swatch).toBe("#16171b");
    expect(styleById("blue-navy-tuxedo-black-satin-lapels-153")?.swatch).toBe("#1d2b4f");
    expect(styleById("red-burgundy-camden-154")?.swatch).toBe("#6d1f2c");
    expect(styleById("collection-super-150s-beige")?.swatch).toBe("#d6c3a1");
    expect(styleById("gray-charcoal-xavier-158")?.colour).toBe("Charcoal");
    expect(styleById("white-ivory-dawson-sarno-160")?.colour).toBe("Ivory");
    for (const s of STYLES) { expect(s.swatch).toMatch(/^#[0-9a-f]{6}$/); expect(s.colour.length).toBeGreaterThan(2); }
  });
});

describe("available", () => {
  const t = "2026-12-12";
  it("counts only overlapping, unreturned rentals of the same style", () => {
    const list = [r({ id: "a" }), r({ id: "b", styleId: "other" }), r({ id: "c", status: "returned" }), r({ id: "d", pickupDate: "2026-12-20", dueDate: "2026-12-22" })];
    expect(available("s", 2, list, "2026-12-13", "2026-12-15", t)).toBe(1);
  });
  it("treats the due-back day as still out", () => {
    expect(available("s", 1, [r({})], "2026-12-14", "2026-12-16", t)).toBe(0);
    expect(available("s", 1, [r({})], "2026-12-15", "2026-12-16", t)).toBe(1);
  });
  it("keeps an overdue rental taken until it's returned", () => {
    const late = r({ status: "out", pickupDate: "2026-12-01", dueDate: "2026-12-05" });
    expect(available("s", 1, [late], "2026-12-20", "2026-12-22", t)).toBe(0);
  });
  it("can leave out the rental being edited, and never goes below zero", () => {
    expect(available("s", 1, [r({ id: "me" })], "2026-12-10", "2026-12-14", t, "me")).toBe(1);
    expect(available("s", 0, [r({})], "2026-12-10", "2026-12-14", t)).toBe(0);
  });
});

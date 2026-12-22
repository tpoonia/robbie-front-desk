import { it, expect } from "vitest";
import { styleById } from "@/lib/domain/catalog";
import fs from "node:fs";
it("seed style ids exist", () => {
  const ids = [...fs.readFileSync("src/lib/services/store.ts","utf8").matchAll(/styleId: "([^"]+)"/g)].map(m=>m[1]);
  expect(ids.length).toBe(11);
  for (const id of ids) expect(styleById(id), id).toBeTruthy();
});

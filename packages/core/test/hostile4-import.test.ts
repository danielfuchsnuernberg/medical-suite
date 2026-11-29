// Hostile round 4, import (B215, B221, B223): names that differ only by spacing make one item, strengths never merge; the
// same drug as a controlled one is found by name; a count in another unit names both units; things made twice are listed.
// Made-up DEMO data only.
import { describe, it, expect } from "vitest";
import { nameKey, controlledKey, sameDrugKey, sameDrugOf, checkStockList, planImport, findDuplicates, unitDiffers } from "@md/core";

const HDR = ["Item", "Unit", "Batch", "Expiry", "Required", "SOH MAY"];

describe("B215 one drug written with different spacing is one name; strengths never merge", () => {
  it("spacing, capitals, slashes and unit words don't count", () => {
    const same = ["Morphine 10mg/ml", "Morphine 10 mg/ml", "MORPHINE 10 MG / ML", "morphine 10 milligrams/ml", "Morphine 10mg / mL"];
    for (const n of same) expect(nameKey(n), n).toBe(nameKey("Morphine 10mg/ml"));
    expect(nameKey("Ketamine 200mg/20ml")).toBe(nameKey("Ketamine 200 mg / 20 ml"));
    expect(nameKey("Fentanyl 100mcg/2ml")).toBe(nameKey("Fentanyl 100 µg/2 ml"));
  });
  it("strengths and other ratios stay apart", () => {
    const pairs: [string, string][] = [["Morphine 1.0 mg/ml", "Morphine 10 mg/ml"], ["Salbutamol 2.5mg", "Salbutamol 25 mg"], ["Morphine 10mg/1ml", "Morphine 10 mg/ml"],
      ["Adrenaline 1mg", "Adrenaline 1g"], ["Fentanyl 100mcg", "Fentanyl 100mg"], ["Morphine 1 10mg", "Morphine 110mg"]];
    for (const [a, b] of pairs) { expect(nameKey(a), `${a} / ${b}`).not.toBe(nameKey(b)); expect(controlledKey(a)).not.toBe(controlledKey(b)); }
  });
  it("the Store sheet and then a bag sheet make ONE morphine item (the guide's order)", () => {
    const store = checkStockList([{ name: "Stock Take", rows: [HDR, ["Morphine 10mg/ml", "amp", "M-1", "2027-07-01", null, 10]] }] as any, { trial: true });
    const p1 = planImport(store, "Stock (DEMO).xlsx", [{ id: "s", name: "Store", kind: "store" }], []);
    expect(p1.newItems).toBe(1);
    const items = [{ id: "i1", name: "Morphine 10mg/ml", state: "Active" }];
    const bags = checkStockList([{ name: "Bag 1 (DEMO)", rows: [HDR, ["Morphine 10 mg/ml", "amp", "M-2", "2027-08-01", 2, 2]] }] as any, { trial: true });
    const p2 = planImport(bags, "Bags (DEMO).xlsx", [{ id: "s", name: "Store", kind: "store" }], items);
    expect(p2.sheets[0].rows[0].itemId).toBe("i1");
    expect(p2.newItems).toBe(0);
  });
  it("in one sheet, the two spellings with the same lot are the same row twice (strict: must fix)", () => {
    const c = checkStockList([{ name: "Stock Take", rows: [HDR, ["Morphine 10mg/ml", "amp", "M-1", "2027-07-01", null, 10], ["Morphine 10 mg/ml", "amp", "M-1", "2027-07-01", null, 2]] }] as any);
    expect(c.sheets[0].rows[1].flags.some(f => f.blocking && /same item twice/.test(f.text))).toBe(true);
  });
  it("sameDrugOf finds the controlled drug with the same name, lookalike letters too, until “not the same drug” is answered", () => {
    const cd = { id: "c", name: "Morphine 10mg/ml", controlled: true, state: "Active" };
    const items = [cd, { id: "o", name: "Morphine 10 mg/ml", controlled: false }, { id: "n", name: "Morphine 10mg/1ml", controlled: false }, { id: "l", name: "Мorphine 10 mg/ml", controlled: false }];
    expect(sameDrugOf(items[1], items)?.id).toBe("c");
    expect(sameDrugOf(items[3], items)?.id).toBe("c");                       // Cyrillic М
    expect(sameDrugOf(items[2], items)).toBe(null);                          // near, not the same: the loading's “near” rule covers it
    expect(sameDrugOf(cd, items)).toBe(null);
    expect(sameDrugOf({ ...items[1], notSameDrug: ["c"] }, items)).toBe(null);
    expect(sameDrugKey("Morphine 10 MG/ML")).toBe(sameDrugKey("Morphine 10mg/ml"));
  });
});

describe("B223 a count in another unit than the Unit column is marked with both units", () => {
  it("“2 boxes” against amp names both; “5 x amps” and “3 ampoules” against amp don't", () => {
    const rows = [HDR, ["Ketamine 200mg/20ml (DEMO)", "amp", "K1", "", 2, "2 boxes"], ["Fentanyl 100mcg/2ml (DEMO)", "amp", "F1", "", 5, "5 x amps"],
      ["Midazolam 5mg/ml (DEMO)", "Ampoules", "Z1", "", 4, "3 ampoules"], ["Gauze (DEMO)", "pkt", "", "", null, "4 packs"], ["Saline (DEMO)", "bag", "", "", null, "2 each"]];
    const c = checkStockList([{ name: "Stock Take", rows }] as any, { trial: true });
    const [k, f, z, g, s] = c.sheets[0].rows;
    expect(k.counts[0]).toBe(2);
    expect(k.check!.join("; ")).toMatch(/units differ: the count says “boxes”, the Unit column says “amp”/);
    expect(k.flags.some(x => x.check && /units differ/.test(x.text))).toBe(true);
    for (const r of [f, z, g, s]) expect(r.check!.join("; "), r.tidied).not.toMatch(/units differ/);
    expect(unitDiffers("2 vials", "amp")).toEqual({ said: "vials", column: "amp" });
    expect(unitDiffers("2", "amp")).toBe(null);
    expect(unitDiffers("2 boxes", "")).toBe(null);
  });
});

describe("B221 things made twice on computers that were apart are listed to check", () => {
  it("places, items, people, numbers and the same file loaded twice", () => {
    const d = findDuplicates({
      location: [{ id: "b1", name: "Bag 3 (DEMO)", state: "Active" }, { id: "b2", name: "Bag 3 (DEMO)", state: "Active" }, { id: "b3", name: "Bag 4 (DEMO)", state: "Active" }],
      item: [{ id: "i1", name: "Gauze (example)", itemNo: "I-0004" }, { id: "i2", name: "gauze (example)", itemNo: "I-0005" }, { id: "i3", name: "Splint", itemNo: "I-0006" }, { id: "i4", name: "Tape", itemNo: "I-0006" }],
      person: [{ id: "p1", name: "Nora Example", staffNo: "S-003", state: "Active" }, { id: "p2", name: "Nora  Example", staffNo: "S-003", state: "Active" }, { id: "p3", name: "Nora Example", state: "Archived" }],
      event: [{ id: "e1", what: "imported a stock list", hash: "ab".repeat(16), file: "Medevac (DEMO).xlsx", createdAt: 1 }, { id: "e2", what: "imported a stock list", hash: "ab".repeat(16), file: "Medevac (DEMO) newer.xlsx", createdAt: 2 }],
    });
    expect(d.map(x => x.kind).sort()).toEqual(["file", "item", "itemNo", "person", "place", "staffNo"]);
    expect(d.find(x => x.kind === "person")!.ids).toEqual(["p1", "p2"]);
  });
  it("a load, a restore, then the same load again is not a double", () => {
    const h = "cd".repeat(16);
    expect(findDuplicates({ event: [{ id: "e1", what: "imported a stock list", hash: h, createdAt: 1 }, { id: "r", what: "restored a backup", createdAt: 2 }, { id: "e2", what: "imported a stock list", hash: h, createdAt: 3 }] })).toEqual([]);
  });
});

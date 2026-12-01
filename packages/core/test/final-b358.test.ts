// Final round (30 Nov 2026), B358: a row of a drug that already waits for the Head Doctor as a suspected controlled drug (another
// load's row, or a row ticked in this list) waits too, by itself, never ordinary stock. Same drug = core sameDrugKey.
// Invented DEMO names only.
import { describe, it, expect } from "vitest";
import { checkStockList, planImport, rowKey } from "@md/core";

const HDR = ["Item", "Unit", "Batch", "Expiry", "Required", "SOH MAY"];
const bags = checkStockList([
  { name: "Bag 1 (DEMO)", rows: [HDR, ["Morphine 10 mg/ml", "amp", "B1-M", "2027-08-01", 2, 2], ["Ketamine 50mg/ml", "vial", "B1-K", "2027-08-01", 1, 1], ["Gauze (example)", "pack", "", "", 4, 3], ["Morphine 1.0mg/ml", "amp", "B1-X", "2027-08-01", 1, 1]] },
  { name: "Bag 2 (DEMO)", rows: [HDR, ["Morphine 10mg/ml", "amp", "B2-M", "2027-08-01", 2, 2]] },
] as any, { trial: true });
const store = { id: "st", name: "Store", kind: "store", state: "Active" };
const byItem = (p: ReturnType<typeof planImport>) => Object.fromEntries(p.sheets.flatMap(s => s.rows.map(r => [`${s.name}: ${r.item}`, r.waits])));

describe("B358 rows of a drug that waits for the Head Doctor wait too", () => {
  it("another load's waiting rows (Store list ticked, not confirmed yet): the bag rows of the same drug wait by themselves", () => {
    const waiting = [{ item: "Morphine 10mg/ml", state: "Active" }, { item: "Ketamine 50mg/ml", state: "Active" }];
    const p = planImport(bags, "Medevac Bags (DEMO).xlsx", [store], [], { waiting });
    expect(byItem(p)).toEqual({
      "Bag 1 (DEMO): Morphine 10 mg/ml": "suggested", "Bag 1 (DEMO): Ketamine 50mg/ml": "suggested", "Bag 1 (DEMO): Gauze (example)": null,
      "Bag 1 (DEMO): Morphine 1.0mg/ml": null,                     // another strength (decimal point counts): not the same drug
      "Bag 2 (DEMO): Morphine 10mg/ml": "suggested" });
    const m = p.sheets[1].rows[0];
    expect(m.like).toBe("Morphine 10mg/ml");                          // the screen shows "controlled drug: waits for the Head Doctor"
    expect(p.waiting).toBe(3); expect(p.load).toBe(2);
  });
  it("without waiting rows (or only decided ones) nothing changes", () => {
    for (const waiting of [undefined, [], [{ item: "Morphine 10mg/ml", state: "Archived" }]]) {
      const p = planImport(bags, "b.xlsx", [store], [], { waiting });
      expect(p.waiting).toBe(0); expect(p.load).toBe(5);
      expect(p.sheets.flatMap(s => s.rows).some(r => r.like)).toBe(false);
    }
  });
  it("a row ticked in this list: the same drug's other rows wait with it; unticking frees them", () => {
    const tick = rowKey({ sheet: "Bag 2 (DEMO)", row: 2 });
    const p = planImport(bags, "b.xlsx", [store], [], { suggested: new Set([tick]) });
    expect(byItem(p)["Bag 1 (DEMO): Morphine 10 mg/ml"]).toBe("suggested");
    expect(p.sheets[0].rows[0].like).toBe("Morphine 10mg/ml");
    expect(p.sheets[1].rows[0].like).toBeUndefined();               // the ticked row keeps its own box
    expect(p.waiting).toBe(2);
    expect(planImport(bags, "b.xlsx", [store], [], { suggested: new Set() }).waiting).toBe(0);
    // a ticked row of a skipped sheet marks nothing
    expect(planImport(bags, "b.xlsx", [store], [], { suggested: new Set([tick]), targets: { "Bag 2 (DEMO)": { kind: "skip" } } }).waiting).toBe(0);
  });
});

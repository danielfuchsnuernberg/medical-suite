// Hostile round 8, fixer "people": B341 (the item column's header words: “Consumables” spelled right, “Medication(s)”, “Drug(s)”,
// “Description”, “Item name”, “Name” …) and B342 (a file where nothing can be loaded says so plainly). Invented rows only.
import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { findColumns, checkStockList, readXlsx, planImport, NOTHING_NO_ITEM_COLUMN, NOTHING_NO_ROWS } from "../src";

describe("B341 header words for the item column", () => {
  // the attacker's repro (hunt 8 “guide”), plus the words of the brief, in any case
  const words = ["Consumables", "Consumable", "Consuables", "Consumable(s)", "Medication & Consumables", "Item", "Items", "Item(s)", "Item name", "Item names",
    "Medication", "Medications", "Medication(s)", "Medicine", "Medicines", "Medicine(s)", "Drug", "Drugs", "Drug(s)", "Drug name", "Description", "Name", "Product", "Product name",
    "CONSUMABLES", "consumables", "MEDICATION", "item NAME"];
  for (const h of words) it(`“${h}” is the item column`, () => {
    const r = findColumns([[h, "Unit", "Expiry", "May 2026"]]);
    expect(r, h).not.toBeNull();
    expect(r!.columns.item).toBe(0);
  });

  it("the words of the real files still work (“Consuables”, “List items”, “Medication & Consumables”)", () => {
    for (const h of ["Consuables", "List items", "Items list", "List", "Consuable & Medication list", "List of consuables", "Medication & Consumables"])
      expect(findColumns([[h, "Unit", "SOH FEB"]])?.columns.item, h).toBe(0);
  });

  it("no false matches: names of other things aren't the item column", () => {
    for (const h of ["Patient name", "Checked by name", "Name of checker", "Signature", "Date", "Drug company", "Product code", "Description of fault", "Medical officer"])
      expect(findColumns([[h, "Unit", "Expiry", "May 2026"]])?.columns.item ?? null, h).toBeNull();
  });

  it("a generic word (“Name”, “Description”, “Product”) needs another known column in the same row", () => {
    expect(findColumns([["Name", "Signature", "Date"]])).toBeNull();
    expect(findColumns([["Description"]])).toBeNull();
    // a “Name / Signature / Date” block above the table is not the header; the real header below is
    const r = findColumns([["Name", "Signature", "Date"], ["", "", ""], ["Description", "Unit", "Batch", "Expiry", "May 2026"], ["Gauze (example)", "pack", "G-1", "05/2027", 4]]);
    expect(r?.header).toBe(2);
    expect(r?.columns.item).toBe(0);
    expect(r?.columns.unit).toBe(1);
  });

  it("a strong word beats a generic one in the same row (“Code | Description | Item” takes Item)", () => {
    expect(findColumns([["Description", "Item", "Unit"]])?.columns.item).toBe(1);
    expect(findColumns([["Item", "Name", "Unit"]])?.columns.item).toBe(0);
  });

  it("a bag sheet headed “Consumables” loads like one headed “Consuables” (same rows)", () => {
    const sheet = (h: string) => [{ name: "Bag 9 (example)", rows: [[h, "Unit", "Expiry", "May 2026"], ["Gauze (example)", "pack", "05/2027", 3], ["Saline (example)", "bag", "", 2]] as any[][] }];
    const a = checkStockList(sheet("Consuables"), { trial: true }), b = checkStockList(sheet("Consumables"), { trial: true });
    expect(b.rows).toBe(2);
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
  });

  // The real bag file (iCloud, read only, never in Git): its item header fixed to “Consumables” in memory loads every bag, the
  // same rows as the file as it is. Only counts are compared; skipped where the file isn't on this computer.
  const real = (process.env.HOME ?? "") + "/Library/Mobile Documents/com~apple~CloudDocs/AI Projects/REACH Inventory/Source data (real)/Medevac Bag Check List (counts to May 2026).xlsx";
  it.skipIf(!existsSync(real))("real bag file: the header fixed to “Consumables” (in memory) still loads every bag", async () => {
    const sheets = await readXlsx(new Uint8Array(readFileSync(real)));
    const before = checkStockList(sheets, { trial: true }), pb = planImport(before, "bags.xlsx", [], []);
    let fixed = 0;
    for (const s of sheets) { const f = findColumns(s.rows); if (f && /consu?m?able/i.test(String(s.rows[f.header][f.columns.item]))) { s.rows[f.header][f.columns.item] = "Consumables"; fixed++; } }
    expect(fixed).toBeGreaterThan(0);
    const after = checkStockList(sheets, { trial: true }), pa = planImport(after, "bags.xlsx", [], []);
    expect(after.sheets.filter(s => !s.columns).length).toBe(0);
    expect([after.rows, pa.load, pa.sheets.length]).toEqual([before.rows, pb.load, pb.sheets.length]);
  });
});

describe("B342 a file where nothing can be loaded says so plainly", () => {
  it("every sheet skipped (no item column): the plain reason", () => {
    const c = checkStockList([{ name: "Bag 1", rows: [["Stuff", "Unit", "May 2026"], ["Gauze (example)", "pack", 3]] }, { name: "Bag 2", rows: [["Things", "Expiry"], ["Saline (example)", ""]] }] as any);
    expect(c.rows).toBe(0);
    expect(c.nothing).toBe("Nothing in this file can be loaded: no sheet has a column for the item names");
    expect(c.nothing).toBe(NOTHING_NO_ITEM_COLUMN);
  });
  it("an empty file: the same reason", () => {
    expect(checkStockList([] as any).nothing).toBe(NOTHING_NO_ITEM_COLUMN);
    expect(checkStockList([{ name: "Sheet1", rows: [] }] as any).nothing).toBe(NOTHING_NO_ITEM_COLUMN);
  });
  it("an item column but no rows: says that instead", () => {
    expect(checkStockList([{ name: "Bag 1", rows: [["Item", "Unit", "May 2026"]] }] as any).nothing).toBe(NOTHING_NO_ROWS);
  });
  it("a file with rows: no such note", () => {
    const c = checkStockList([{ name: "Bag 1", rows: [["Stuff"]] }, { name: "Bag 2", rows: [["Item", "Unit", "May 2026"], ["Gauze (example)", "pack", 3]] }] as any);
    expect(c.rows).toBe(1);
    expect("nothing" in c).toBe(false);
  });
});

// Hostile round 2, loading into the store (B133, B136, B140, 28 Nov 2026). Invented DEMO names only.
import { describe, it, expect } from "vitest";
import { Door, MemoryBackend, InventoryStore, RegisterStore } from "../src";
import { checkStockList, planImport, demoSeedChanges } from "@md/core";

let clock = Date.UTC(2026, 10, 28, 9, 0);
const now = () => (clock += 1000);
const H = ["Item", "Unit", "Batch", "Expiry", "Required", "SOH MAR"];
const open = async (trial = true) => { const d = await Door.open({ backend: new MemoryBackend(), seed: demoSeedChanges, now }); return { d, inv: new InventoryStore(d, { trial }), reg: new RegisterStore(d) }; };
const cara = (d: Door) => d.get("person", "demo-p3")!;
const places = (d: Door) => d.records("location").map(l => ({ id: l.id, name: String(l.name), kind: l.kind, state: l.state }));
const items = (d: Door) => d.records("item").map(i => ({ id: i.id, name: String(i.name), unit: i.unit, controlled: i.controlled, state: i.state }));
const plan = (d: Door, sheets: { name: string; rows: unknown[][] }[], trial = true, targets?: any) =>
  planImport(checkStockList(sheets.map(s => ({ name: s.name, rows: [H, ...s.rows] as any })), { trial }), "Stock Take 2026.xlsx", places(d), items(d), { targets });

describe("B133 a near name of a controlled drug waits and asks, also in the nurses' program", () => {
  it("“Morphine 1.0 mg/ml” waits with the question as its note, without joining “Morphine 10 mg/ml (demo)”", async () => {
    const { d, inv, reg } = await open(false);
    const p = plan(d, [{ name: "Store", rows: [["Morphine 1.0 mg/ml (demo)", "amp", "Z-1", "", 5, 4]] }], false);
    await inv.loadImport(cara(d), p, "Stock Take 2026.xlsx", 0);
    const [w] = reg.waitingImports();
    expect(w).toMatchObject({ itemId: null, why: "controlled" });
    expect(String(w.toCheck)).toMatch(/close to the controlled drug “Morphine 10 mg\/ml \(demo\)”/);
  });
  it("a hand-made plan can't load a near name as ordinary stock", async () => {
    const { d, inv } = await open();
    const p: any = { sheets: [{ name: "Store", target: { kind: "place", id: "demo-l0" }, rows: [{ key: "Store#2", sheet: "Store", row: 2, item: "Morphine 30 mg/ml (demo)", itemId: null, unit: "amp", qty: 2, month: "MAR", lot: "", expiry: null, required: null, waits: null, blocking: false }] }], load: 1, waiting: 0, newItems: 1, newBags: [], skipped: 0 };
    await expect(inv.loadImport(cara(d), p, "f.xlsx", 0)).rejects.toThrow(/controlled drug/);
  });
});

describe("B136 places: one name rule, and a new bag never takes a place's name", () => {
  it("“Kit 9” and “Kit 9.” as two new bags are refused by the store too", async () => {
    const { d, inv } = await open();
    const p = plan(d, [{ name: "Kit 9", rows: [["Gauze DEMO", "pk", "L", "", 2, 3]] }, { name: "Kit 9.", rows: [["Gauze DEMO", "pk", "L", "", 2, 5]] }]);
    p.samePlace = undefined;                                                         // the store doesn't trust the screen
    await expect(inv.loadImport(cara(d), p, "f.xlsx", 0)).rejects.toThrow(/go to the same place/);
    expect(d.records("location").filter(l => /^Kit 9/.test(String(l.name)))).toHaveLength(0);
  });
  it("a new bag named like a place that is there is refused", async () => {
    const { d, inv } = await open();
    const name = String(d.get("location", "demo-l3")!.name);
    const p = plan(d, [{ name: "B", rows: [["Gauze DEMO", "pk", "L", "", 2, 5]] }], true, { B: { kind: "new", name: name.toUpperCase() + "." } });
    expect(p.nameTaken).toEqual(["B"]);
    await expect(inv.loadImport(cara(d), p, "f.xlsx", 0)).rejects.toThrow(/already a place called/);
    expect(d.records("location").filter(l => String(l.name).toLowerCase().startsWith(name.toLowerCase()))).toHaveLength(1);
  });
});

describe("B140 the store side of small loading issues", () => {
  it("left out: only rows of sheets that are loaded", async () => {
    const { d, inv } = await open();
    const c = checkStockList([{ name: "A", rows: [H, ["G1 DEMO", "pk", "", "", 2, 3], ["G2 DEMO", "pk", "", "", 2, "Half"]] as any }, { name: "B", rows: [H, ["G3 DEMO", "pk", "", "", 2, 3], ["G4 DEMO", "pk", "", "", 2, 4]] as any }], { trial: true });
    const p = planImport(c, "f.xlsx", places(d), items(d), { targets: { B: { kind: "skip" } } });
    await inv.loadImport(cara(d), p, "f.xlsx", 0);
    expect(d.records("event").filter(e => e.what === "imported a stock list").map(e => e.leftOut)).toEqual([1]);
  });
  it("an amount written as text is saved as a number", async () => {
    const { d, inv } = await open();
    const p: any = { sheets: [{ name: "A", target: { kind: "place", id: "demo-l0" }, rows: [{ key: "A#2", sheet: "A", row: 2, item: "Q DEMO", itemId: null, unit: "", qty: "5", month: "MAR", lot: "", expiry: null, required: null, waits: null, blocking: false }] }], load: 1, waiting: 0, newItems: 1, newBags: [], skipped: 0 };
    await inv.loadImport(cara(d), p, "f.xlsx", 0);
    const it = d.records("item").find(i => i.name === "Q DEMO")!;
    expect(d.records("line").find(l => l.itemId === it.id)!.qty).toBe(5);
  });
});

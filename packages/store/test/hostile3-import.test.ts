// Hostile round 3 (B159, B161) in the store: a forged loading plan can't bring in a huge required amount or a lookalike
// controlled drug as ordinary stock; a typed item name is cleaned and a mixed-alphabet one refused. Made-up DEMO data only.
import { describe, it, expect } from "vitest";
import { Door, MemoryBackend, InventoryStore } from "../src";
import { demoSeedChanges } from "@md/core";

let clock = Date.UTC(2026, 10, 28, 9, 0);
const now = () => (clock += 1000);
const open = async () => { const d = await Door.open({ backend: new MemoryBackend(), seed: demoSeedChanges, now }); return { d, inv: new InventoryStore(d, { trial: true }) }; };
const cara = (d: Door) => d.get("person", "demo-p3")!;
const plan = (row: Record<string, unknown>) => ({ sheets: [{ name: "A", target: { kind: "place" as const, id: "demo-l0" }, rows: [{ key: "A#2", sheet: "A", row: 2, item: "Gauze DEMO", itemId: null, unit: "pk", qty: 3, month: "MAR", lot: "", expiry: null, required: null, waits: null, blocking: false, ...row }] }], load: 1, waiting: 0, newItems: 1, newBags: [], skipped: 0 });

describe("B159 the store checks the required amount of every loaded row", () => {
  it("1e300, 2.5 or −1 is refused; 1,000,000 loads", async () => {
    const { d, inv } = await open();
    for (const required of [1e300, 2.5, -1, "lots"]) await expect(inv.loadImport(cara(d), plan({ required }) as any, "f.xlsx", 0)).rejects.toThrow(/required amount.*Nothing was loaded/);
    await inv.loadImport(cara(d), plan({ required: 1_000_000 }) as any, "f.xlsx", 0);
    const line = d.records("line").find(l => d.get("item", String(l.itemId))?.name === "Gauze DEMO")!;
    expect(line.required).toBe(1_000_000);
  });
});

describe("B161 lookalike names in the store", () => {
  it("a lookalike of a controlled drug (Cyrillic М) can only wait, even marked “to check”", async () => {
    const { d, inv } = await open();
    const cd = String(d.get("item", "demo-i5")!.name);                                  // “Morphine 10 mg/ml (demo)”
    const fake = cd.replace("M", "М");
    await expect(inv.loadImport(cara(d), plan({ item: fake, check: "the name mixes alphabets" }) as any, "f.xlsx", 0)).rejects.toThrow(/controlled drug/);
    await expect(inv.loadImport(cara(d), plan({ item: cd.replace("i", "ı") , check: "x" }) as any, "f.xlsx", 0)).rejects.toThrow(/controlled drug/);
    expect(d.records("item").some(i => String(i.name) === fake)).toBe(false);
  });
  it("a mixed-alphabet name with no “to check” mark is refused; invisible characters are taken out of the stored name", async () => {
    const { d, inv } = await open();
    await expect(inv.loadImport(cara(d), plan({ item: "Gаuze DEMO" }) as any, "f.xlsx", 0)).rejects.toThrow(/mixes alphabets/);
    await inv.loadImport(cara(d), plan({ item: "Tape​ DEMO‮" }) as any, "f.xlsx", 0);
    expect(d.records("item").some(i => i.name === "Tape DEMO")).toBe(true);
  });
  it("a typed new item: “Мorphine” is refused, a zero-width space is taken out", async () => {
    const { d, inv } = await open();
    await expect(inv.addItem(d.get("person", "demo-p1")!, { name: "Мorphine DEMO", locationId: "demo-l0", qty: 1 })).rejects.toThrow(/mixes alphabets/);
    const id = await inv.addItem(d.get("person", "demo-p1")!, { name: "Splint​ DEMO", locationId: "demo-l0", qty: 1 });
    expect(d.get("item", id)!.name).toBe("Splint DEMO");
  });
});

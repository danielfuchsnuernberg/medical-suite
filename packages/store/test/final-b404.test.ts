// B404 (final normal-use round 7, N2): a delivery list whose sheet is named "Delivery Dec" (stock-take columns: Items List, Unit, Batch,
// Expiry, SOH DEC; no required-amount column) defaulted to "New bag: Delivery Dec", and Load made that bag with the delivery. Now such
// a sheet defaults to the Store; a sheet named like an existing bag still goes to that bag, and a bag's check list (with a required
// column, Q26 part 2 = A) still offers its new bag. A new bag from a delivery list is only made when the person picks it. Invented data.
import { it, expect } from "vitest";
import { Door, MemoryBackend } from "../src";
import { demoSeedChanges, planImport, checkStockList } from "@md/core";

const open = async () => { let t = Date.UTC(2026, 11, 1, 1, 0); return Door.open({ backend: new MemoryBackend(), seed: demoSeedChanges, now: () => (t += 1000) }); };
const places = (d: Door) => d.records("location").map(l => ({ id: l.id, name: String(l.name), kind: l.kind, state: l.state }));
const items = (d: Door) => d.records("item").map(i => ({ id: i.id, name: String(i.name), unit: i.unit, controlled: i.controlled, state: i.state }));
const delivery = [["Items List", "Unit", "Batch", "Expiry", "SOH DEC"], ["Adrenaline 1mg/ml (demo)", "amp", "AD-9", "05/2028", 20], ["Gauze swabs (demo)", "pack", "", "", 30]];

it("B404 a delivery list (no required column) named after no place defaults to the Store, not a new bag", async () => {
  const door = await open();
  const store = places(door).find(p => p.kind === "store")!;
  const c = checkStockList([{ name: "Delivery Dec", rows: delivery }] as any);
  const plan = planImport(c, "Delivery Dec.xlsx", places(door), items(door));
  expect(plan.sheets[0].target).toEqual({ kind: "place", id: store.id });
  expect(plan.newBags).toEqual([]);
  // the person can still choose a new bag
  const chosen = planImport(c, "Delivery Dec.xlsx", places(door), items(door), { targets: { "Delivery Dec": { kind: "new", name: "Delivery Dec" } } });
  expect(chosen.newBags).toEqual(["Delivery Dec"]);
});

it("B404 a sheet named exactly like an existing bag still goes to that bag; a bag check list with a required column still offers its new bag (Q26 = A)", async () => {
  const door = await open();
  const bag = places(door).find(p => p.kind !== "store")!;
  const toBag = planImport(checkStockList([{ name: bag.name, rows: delivery }] as any), "Delivery Dec.xlsx", places(door), items(door));
  expect(toBag.sheets[0].target).toEqual({ kind: "place", id: bag.id });
  const kit = [["Items  List", "Standard", "Batch", "Expiry", "SOH Mar"], ["Crepe bandage (demo)", 6, "C-1", "05/2028", 4]];
  const newBag = planImport(checkStockList([{ name: "Snake Bite Kit (demo)", rows: kit }] as any), "Medevac Bag Check List.xlsx", places(door), items(door));
  expect(newBag.sheets[0].target).toEqual({ kind: "new", name: "Snake Bite Kit (demo)" });
});

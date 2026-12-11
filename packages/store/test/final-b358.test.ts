// Final round (30 Nov 2026), B358 (controlled drugs, safety): bag rows of a drug the Store list marked as controlled, still waiting
// for the Head Doctor, wait too (never ordinary stock), in both orders; confirming one waiting row puts only that row's counted
// amount into the register; one register per drug; register = shelves. Invented DEMO names only.
import { describe, it, expect } from "vitest";
import { trialMac, PIN_L } from "./hostile2Helpers";
import { checkStockList, planImport, rowKey, sameDrugKey, balanceOf, ledger } from "@md/core";

const T = 120_000;
const err = (p: Promise<unknown>) => p.then(() => "", e => String((e as Error)?.message ?? e));
type Mac = Awaited<ReturnType<typeof trialMac>>;
const HDR = ["Item", "Unit", "Batch", "Expiry", "Required", "SOH MAY"];
const STORE_LIST = [{ name: "Stock Take", rows: [HDR, ["Morphine 10mg/ml", "amp", "MX-101", "2027-07-01", null, 8], ["Morphine 10mg/ml", "amp", "MX-102", "2027-09-01", null, 5], ["Ketamine 50mg/ml", "vial", "KX-1", "2027-07-01", null, 4], ["Bandage (example)", "roll", "", "", null, 30]] }];
const BAG_LIST = [
  { name: "Bag 1 (adult)", rows: [HDR, ["Morphine 10 mg/ml", "amp", "B1-M", "2027-08-01", 2, 2], ["Ketamine 50mg/ml", "vial", "B1-K", "2027-08-01", 1, 1], ["Bandage (example)", "roll", "", "", 4, 3]] },
  { name: "Bag 2 (adult)", rows: [HDR, ["Morphine 10mg/ml", "amp", "B2-M", "2027-08-01", 2, 2]] }];
const TICK = new Set([rowKey({ sheet: "Stock Take", row: 2 }), rowKey({ sheet: "Stock Take", row: 3 }), rowKey({ sheet: "Stock Take", row: 4 })]);

/** As the Load preview does it (BackupImport.jsx): the plan sees the places, the items and the rows waiting already. */
function plan(A: Mac, file: string, sheets: unknown[], suggested = new Set<string>(), waiting = true) {
  const checked = checkStockList(sheets as any, { trial: true });
  const places = A.d.records("location").filter(l => l.state === "Active").map(l => ({ id: l.id, name: String(l.name), kind: l.kind, state: l.state }));
  const items = A.d.records("item").map(i => ({ id: i.id, name: String(i.name), unit: i.unit, controlled: i.controlled, state: i.state }));
  return { checked, p: planImport(checked, file, places, items, { suggested, ...(waiting ? { waiting: A.d.records("importwait") } : {}) }) };
}
const load = async (A: Mac, file: string, sheets: unknown[], suggested?: Set<string>) => { const { checked, p } = plan(A, file, sheets, suggested); return A.inv.loadImport(A.P(A.danny), p, file, checked.blocking); };
const drugs = (A: Mac, name: string) => A.d.records("item").filter(i => sameDrugKey(String(i.name)) === sameDrugKey(name));
const shelves = (A: Mac, itemId: string) => A.d.records("line").filter(l => l.itemId === itemId && l.state === "Active").reduce((s, l) => s + Number(l.qty), 0);
const balance = (A: Mac, itemId: string) => balanceOf(ledger(A.d.records("cdline") as any, A.d.records("cddecision") as any, itemId));
const confirmAll = async (A: Mac) => { for (const w of A.reg.waitingImports()) expect(await err(A.reg.confirmImport(A.P(A.drL), w.id, true, A.anna, PIN_L))).toBe(""); };
const bagPlace = async (A: Mac) => { if (!A.d.records("location").some(l => l.name === "Bag 2 (adult)")) await A.set.add(A.P(A.danny), "bag", "Bag 2 (adult)"); };

function endState(A: Mac) {
  for (const [name, total] of [["Morphine 10mg/ml", 17], ["Ketamine 50mg/ml", 5]] as const) {
    const all = drugs(A, name);
    expect(all.length).toBe(1);                                          // one item, one register per drug
    expect(all[0].controlled).toBe(true);
    expect(shelves(A, all[0].id)).toBe(total);
    expect(balance(A, all[0].id)).toBe(total);                          // register = shelves
  }
  expect(A.d.refused().length).toBe(0);
}

describe("B358 bag rows of a drug the Store list marked as controlled", () => {
  it("bags loaded BEFORE the Head Doctor confirmed: the bag rows wait by themselves; each is confirmed on its own", async () => {
    const A = await trialMac(); await bagPlace(A);
    expect(await load(A, "Stock Take (DEMO).xlsx", STORE_LIST, TICK)).toMatchObject({ loaded: 1, waiting: 3 });
    const { p } = plan(A, "Medevac Bags (DEMO).xlsx", BAG_LIST);
    const rows = p.sheets.flatMap(s => s.rows.map(r => [s.name, r.item, r.waits, r.like ?? null]));
    expect(rows).toEqual([
      ["Bag 1 (adult)", "Morphine 10 mg/ml", "suggested", "Morphine 10mg/ml"],
      ["Bag 1 (adult)", "Ketamine 50mg/ml", "suggested", "Ketamine 50mg/ml"],
      ["Bag 1 (adult)", "Bandage (example)", null, null],
      ["Bag 2 (adult)", "Morphine 10mg/ml", "suggested", "Morphine 10mg/ml"]]);
    expect(await load(A, "Medevac Bags (DEMO).xlsx", BAG_LIST)).toMatchObject({ loaded: 1, waiting: 3 });
    // nothing of either drug is on a shelf as ordinary stock
    expect(A.d.records("line").filter(l => l.state === "Active" && drugs(A, "Morphine 10mg/ml").concat(drugs(A, "Ketamine 50mg/ml")).some(i => i.id === l.itemId)).length).toBe(0);
    expect(A.reg.waitingImports().length).toBe(6);
    // the first confirmation opens the register at that row's count only (8), not more
    const [first] = A.reg.waitingImports();
    expect(await err(A.reg.confirmImport(A.P(A.drL), first.id, true, A.anna, PIN_L))).toBe("");
    const m = drugs(A, "Morphine 10mg/ml"); expect(m.length).toBe(1);
    expect(balance(A, m[0].id)).toBe(8); expect(shelves(A, m[0].id)).toBe(8);
    await confirmAll(A);
    endState(A);
    // one register line per confirmed row, each counted; a doctor confirms alone (B504)
    const lines = A.d.records("cdline").filter(l => l.itemId === m[0].id);
    expect(lines.map(l => `${l.kind} ${l.qty} ${l.place}`)).toEqual(["opening 8 Store", "correction 5 Store", "correction 2 Bag 1 (adult)", "correction 2 Bag 2 (adult)"]);
    expect(lines.every(l => l.witness === null || l.witness === undefined)).toBe(true);
  }, T);

  it("bags loaded AFTER the Head Doctor confirmed: the bag rows wait as the controlled drug (as before); same end", async () => {
    const A = await trialMac(); await bagPlace(A);
    await load(A, "Stock Take (DEMO).xlsx", STORE_LIST, TICK);
    await confirmAll(A);
    const { p } = plan(A, "Medevac Bags (DEMO).xlsx", BAG_LIST);
    expect(p.sheets.flatMap(s => s.rows).map(r => r.waits)).toEqual(["controlled", "controlled", null, "controlled"]);
    await load(A, "Medevac Bags (DEMO).xlsx", BAG_LIST);
    await confirmAll(A);
    endState(A);
  }, T);

  it("the store itself refuses a bag row of a waiting drug as ordinary stock (a plan made without the waiting rows)", async () => {
    const A = await trialMac(); await bagPlace(A);
    await load(A, "Stock Take (DEMO).xlsx", STORE_LIST, TICK);
    const { checked, p } = plan(A, "Medevac Bags (DEMO).xlsx", BAG_LIST, new Set(), false);
    expect(p.waiting).toBe(0);
    const before = A.d.messages().length;
    expect(await err(A.inv.loadImport(A.P(A.danny), p, "Medevac Bags (DEMO).xlsx", checked.blocking))).toMatch(/waits for a doctor as a controlled drug .*Nothing was loaded\./);
    expect(A.d.messages().length).toBe(before);
  }, T);

  it("a waiting row's confirmation never brings ordinary stock of that item elsewhere into the register unseen", async () => {
    const A = await trialMac(); await bagPlace(A);
    // the old way: the bag list loaded first, nothing ticked: Morphine 10mg/ml is ordinary stock in Bag 2 (2)
    await load(A, "Bag 2 (DEMO).xlsx", [BAG_LIST[1]]);
    await load(A, "Stock Take (DEMO).xlsx", [{ name: "Stock Take", rows: [HDR, ["Morphine 10mg/ml", "amp", "MX-101", "2027-07-01", null, 8]] }], new Set([rowKey({ sheet: "Stock Take", row: 2 })]));
    const [w] = A.reg.waitingImports();
    const m = drugs(A, "Morphine 10mg/ml")[0];
    expect(await err(A.reg.confirmImport(A.P(A.drL), w.id, true, A.anna, PIN_L))).toMatch(/also has ordinary stock that wasn't counted for the register \(Bag 2 \(adult\) 2\)/);
    expect(A.d.records("cdline").filter(l => l.itemId === m.id).length).toBe(0);   // nothing written
    expect(A.d.get("item", m.id)!.controlled).not.toBe(true);
    // the way out the message names: made a controlled drug on its page (all shelves, witnessed), then the row joins it
    await A.reg.setControlled(A.P(A.drL), m.id, true, { witness: A.anna, myPin: PIN_L });
    expect(balance(A, m.id)).toBe(2);
    expect(await err(A.reg.confirmImport(A.P(A.drL), w.id, true, A.anna, PIN_L))).toBe("");
    expect(shelves(A, m.id)).toBe(10); expect(balance(A, m.id)).toBe(10);
    expect(drugs(A, "Morphine 10mg/ml").length).toBe(1);
  }, T);
});

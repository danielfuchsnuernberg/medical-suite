// Hostile pass, real-data loading (B99–B107, 28 Nov 2026). Made-up rows shaped like what the testers and the real files showed.
import { describe, it, expect } from "vitest";
import { Door, MemoryBackend, InventoryStore, RegisterStore } from "../src";
import { checkStockList, planImport, readAnyDates, readTrialCount, juneStaff, professionFromJob, demoSeedChanges } from "@md/core";

let clock = Date.UTC(2026, 10, 28, 9, 0);
const now = () => (clock += 1000);
const H = ["Item", "Unit", "Batch", "Expiry", "Required", "SOH FEB", "SOH MAR"];
const sheet = (rows: unknown[][], dates?: boolean[][]) => ({ name: "Bag 1 (example)", rows: [H, ...rows] as any, ...(dates ? { dates: [[], ...dates] } : {}) });
const rowsOf = (c: ReturnType<typeof checkStockList>) => c.sheets[0].rows;

describe("B99 batch numbers stay numbers unless Excel shows them as a date", () => {
  it("plain number → the lot; date-formatted → a date (trial: the expiry when empty); strict no longer blocks a plain batch number", () => {
    const rows = [["A", "pk", 46000, "01/05/2027", 4, null, 2], ["B", "pk", 46000, "", 4, null, 2]];
    const plain = checkStockList([sheet(rows, [[false, false, false], [false, false, false]])], { trial: true });
    expect(rowsOf(plain).map(r => [r.lot, r.expiry])).toEqual([["46000", "2027-05-01"], ["46000", ""]]);
    const strictPlain = checkStockList([sheet(rows, [[false, false, false], [false, false, false]])]);
    expect(strictPlain.blocking).toBe(0);
    const asDate = checkStockList([sheet(rows, [[false, false, true], [false, false, true]])], { trial: true });
    expect(rowsOf(asDate)[1]).toMatchObject({ lot: "", expiry: "2025-12-09" });
  });
});

describe("B100 every readable expiry date in a cell is used", () => {
  it.each([
    ["1/05/2027 /", ["2027-05-01"]], ["03/2027 (2 boxes)", ["2027-03-01"]], ["exp 01/03/2027", ["2027-03-01"]], ["Mar 2027", ["2027-03-01"]], ["March 2027", ["2027-03-01"]],
    ["31/02/2027 & 01/03/2027", ["2027-03-01"]], ["2027-03-15 & 2028-01-01", ["2027-03-15", "2028-01-01"]], ["03/27 & 08/27", ["2027-03-01", "2027-08-01"]], ["no date", []],
  ])("%s", (cell, want) => { expect(readAnyDates(cell)).toEqual(want); });
  it("a cell with one readable date loads it, marked", () => {
    const c = checkStockList([sheet([["A", "pk", "", "03/2027 (2 boxes)", 4, null, 2]])], { trial: true });
    expect(rowsOf(c)[0]).toMatchObject({ expiry: "2027-03-01" });
    expect(rowsOf(c)[0].check!.join()).toMatch(/expiry read as 2027-03-01/);
  });
});

describe("B103 only counts with a known unit word are read", () => {
  it.each([["2 pkt", 2], ["3pairs", 3], ["2x roll", 2], ["1 pairsa", 1], ["1 +2 +3 = 6", 6], ["5 expired", null], ["2 missing", null], ["Half = 3", null], ["Exp = 4", null], ["99999999999999999999 pkt", null], ["2 boxes of 10", null]])("%s", (t, n) => {
    const r = readTrialCount(String(t), 4);
    expect(r.ok ? r.n : null).toBe(n);
  });
  it("“Full” only with a whole required amount of 1 or more", () => {
    expect(readTrialCount("Full", 3)).toMatchObject({ ok: true, n: 3 });
    for (const req of [0, -3, 2.6, null]) expect(readTrialCount("FULL", req as any).ok).toBe(false);
  });
});

describe("B102 duplicates add each row's own newest amount; a left-out twin blocks nobody", () => {
  it("different newest months: 5 + 3 = 8", () => {
    const c = checkStockList([sheet([["D", "pk", "A", "", 4, 5, null], ["D", "pk", "A", "", 4, null, 3]])], { trial: true });
    const p = planImport(c, "f.xlsx", [], []);
    expect(p.sheets[0].rows.map(r => r.qty)).toEqual([8]);
  });
  it("“Half” first, then 3 and 4: one line of 7, the “Half” row left out", () => {
    const c = checkStockList([sheet([["D", "pk", "A", "", 4, null, "Half"], ["D", "pk", "A", "", 4, null, 3], ["D", "pk", "A", "", 4, null, 4]])], { trial: true });
    const p = planImport(c, "f.xlsx", [], []);
    expect(p.sheets[0].rows.map(r => r.qty)).toEqual([7]);
    expect(p.skipped).toBe(2);
  });
  it("the second row's guess text is kept", () => {
    const c = checkStockList([sheet([["D", "pk", "A", "", 4, null, 2], ["D", "pk", "A", "", 4, null, "5 pkt"]])], { trial: true });
    expect(rowsOf(c)[0].check!.join()).toMatch(/“5 pkt” in SOH MAR read as 5/);
  });
});

describe("B101, B104, B106, B107 in the store", () => {
  const open = async () => { const d = await Door.open({ backend: new MemoryBackend(), seed: demoSeedChanges, now }); return { d, inv: new InventoryStore(d, { trial: true }), reg: new RegisterStore(d) }; };
  const cara = (d: Door) => d.get("person", "demo-p3")!;
  it("B107 a controlled drug written slightly differently still waits for the Head Doctor", async () => {
    const { d } = await open();
    const items = d.records("item").map(i => ({ id: i.id, name: String(i.name), controlled: i.controlled, state: i.state }));
    const name = String(d.get("item", "demo-i5")!.name);                          // “Morphine 10 mg/ml (demo)”
    const variant = name.replace("10 mg/ml", "10mg/ml");
    expect(variant).not.toBe(name);
    const c = checkStockList([{ name: "Bag 2 (child)", rows: [["Item", "SOH MAR"], [variant, 3]] }]);
    const p = planImport(c, "f.xlsx", d.records("location").map(l => ({ id: l.id, name: String(l.name), kind: l.kind, state: l.state })), items);
    expect(p.sheets[0].rows[0].waits).toBe("controlled");
  });
  it("B104 two sheets to one place are refused; B101 a guessed controlled-drug amount keeps its note to the line", async () => {
    const { d, inv, reg } = await open();
    const row = (k: string, item: string, extra = {}) => ({ key: k, sheet: k, row: 2, item, itemId: null, unit: "pk", qty: 3, month: "MAR", lot: "", expiry: null, required: null, waits: null, blocking: false, ...extra });
    const two = { sheets: [{ name: "A", target: { kind: "place" as const, id: "demo-l0" }, rows: [row("A", "X1")] }, { name: "B", target: { kind: "place" as const, id: "demo-l0" }, rows: [row("B", "X1")] }], load: 2, waiting: 0, newItems: 1, newBags: [], skipped: 0 };
    await expect(inv.loadImport(cara(d), two as any, "f.xlsx", 0)).rejects.toThrow("go to the same place");
    const cd = { sheets: [{ name: "A", target: { kind: "place" as const, id: "demo-l0" }, rows: [row("A", String(d.get("item", "demo-i5")!.name), { waits: "controlled", check: "count “3 pkt” read as 3" })] }], load: 0, waiting: 1, newItems: 0, newBags: [], skipped: 0 };
    await inv.loadImport(cara(d), cd as any, "f.xlsx", 0);
    const w = d.records("importwait")[0];
    expect(w.toCheck).toBe("count “3 pkt” read as 3");
  });
  it("B103 an amount over the limit is refused; B106 a clean row clears an old “to check”", async () => {
    const { d, inv } = await open();
    const big = { sheets: [{ name: "A", target: { kind: "place" as const, id: "demo-l0" }, rows: [{ key: "A#2", sheet: "A", row: 2, item: "Big", itemId: null, unit: "", qty: 1e20, month: "MAR", lot: "", expiry: null, required: null, waits: null, blocking: false }] }], load: 1, waiting: 0, newItems: 1, newBags: [], skipped: 0 };
    await expect(inv.loadImport(cara(d), big as any, "f.xlsx", 0)).rejects.toThrow("Nothing was loaded");
    const mk = (check?: string) => ({ sheets: [{ name: "A", target: { kind: "place" as const, id: "demo-l0" }, rows: [{ key: "A#2", sheet: "A", row: 2, item: "Clean me", itemId: null, unit: "", qty: 2, month: "MAR", lot: "", expiry: null, required: null, waits: null, blocking: false, ...(check ? { check } : {}) }] }], load: 1, waiting: 0, newItems: 1, newBags: [], skipped: 0 });
    await inv.loadImport(cara(d), mk("count “2 pkt” read as 2") as any, "f.xlsx", 0);
    const line = d.records("line").find(l => d.get("item", String(l.itemId))?.name === "Clean me")!;
    expect(line.toCheck).toBeTruthy();
    const again = mk(); again.sheets[0].rows[0].itemId = line.itemId as any;
    await inv.loadImport(cara(d), again as any, "f.xlsx", 0);
    expect(d.get("line", line.id)!.toCheck).toBeNull();
  });
});

describe("B105 June people", () => {
  it("“Dr.” → “Dr”; a title alone isn't a person; both kinds of quotes; brackets inside names; professions only from clear words", () => {
    const html = `const personnel=[ p({id:'A1',title:'Dr.',firstName:'Alex',lastName:'Sample',jobRole:'Physician'}), p({id:"A2", firstName : "Bea", lastName: "O'Test [nurse]", jobRole: "Midwife"}),
      p({id:'A3',title:'Dr.',jobRole:'Physician'}), p({id:'A4',firstName:'Cy',lastName:'Example',jobRole:"Doctor's Assistant"}) ];`;
    expect(juneStaff(html).map(p => [p.name, p.profession])).toEqual([["Dr Alex Sample", "Doctor"], ["Bea O'Test [nurse]", "Nurse"], ["Cy Example", "Other"]]);
    for (const [job, want] of [["Dr's driver", "Other"], ["Not a doctor - admin", "Other"], ["Nursing Assistant", "Other"], ["Medical Officer", "Doctor"], ["Registered Nurse", "Nurse"]] as const) expect(professionFromJob(job)).toBe(want);
  });
});

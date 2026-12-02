// Fixer "confirm" (30 Nov 2026): B354 (a second waiting import row of a drug that is already controlled joins that drug's register,
// never a second controlled drug) and B355 (a row whose name is only close to a controlled drug is answered like the same-drug
// panel: the same drug, another strength, a different drug). Invented names and DEMO-style data only.
import { describe, it, expect } from "vitest";
import { trialMac, twoMacs, tables, PIN_L } from "./hostile2Helpers";
import { sameDrugKey, waitAnswers, SAME_DRUG_ANSWERS, balanceOf, ledger } from "@md/core";

const T = 120_000;
const err = (p: Promise<unknown>) => p.then(() => "", e => String((e as Error)?.message ?? e));
type Mac = Awaited<ReturnType<typeof trialMac>>;
type Door = Mac["d"];

const row = (sheet: string, n: number, item: string, qty: number, extra: Record<string, unknown> = {}) =>
  ({ key: `${sheet}#${n}`, sheet, row: n, item, itemId: null, unit: "vial", qty, month: "May", lot: `L-${n}`, expiry: "2027-07-01", required: null, blocking: false, waits: "suggested as controlled", ...extra });
/** One file with a Store sheet and a Bag 1 sheet, every row ticked "controlled drug?" (as Danny does when the drug isn't marked yet). */
const list = (A: Mac, store: unknown[], bag: unknown[]) => ({ sheets: [
  { name: "Stock Take", target: { kind: "place", id: A.store }, rows: store },
  { name: "Bag 1 (adult)", target: { kind: "place", id: A.bag }, rows: bag }],
  load: 0, waiting: store.length + bag.length, newItems: 0, newBags: [], skipped: 0 } as any);
const drugs = (d: Door, name: string) => d.records("item").filter(i => i.controlled === true && sameDrugKey(String(i.name)) === sameDrugKey(name));
const shelf = (d: Door, itemId: string, place?: string) => d.records("line").filter(l => l.itemId === itemId && l.state === "Active" && (!place || l.locationId === place)).reduce((s, l) => s + Number(l.qty), 0);
const balance = (d: Door, itemId: string) => balanceOf(ledger(d.records("cdline") as any, d.records("cddecision") as any, itemId));
const confirmAll = async (A: Mac) => { for (const w of A.reg.waitingImports()) expect(await err(A.reg.confirmImport(A.P(A.drL), w.id, true, A.anna, PIN_L))).toBe(""); };

describe("B354 a second row of a drug that is already controlled joins its register", () => {
  it("Ketamine 50mg/ml in the Store list and in a bag list, both ticked: one drug, one register, both places", async () => {
    const A = await trialMac();
    await A.inv.loadImport(A.P(A.danny), list(A, [row("Stock Take", 2, "Ketamine 50mg/ml", 6)], [row("Bag 1 (adult)", 3, "Ketamine 50mg/ml", 1)]), "lists.xlsx", 0);
    expect(A.reg.waitingImports().length).toBe(2);
    const [w1, w2] = A.reg.waitingImports();
    expect(A.reg.waitDrug(w2.id)).toBeNull();                              // nothing is controlled yet
    expect(await err(A.reg.confirmImport(A.P(A.drL), w1.id, true, A.anna, PIN_L))).toBe("");
    const k = drugs(A.d, "Ketamine 50mg/ml"); expect(k.length).toBe(1);
    expect(A.reg.waitDrug(w2.id)).toMatchObject({ how: "same", drug: { id: k[0].id } });   // the screen says: into its register
    expect(await err(A.reg.confirmImport(A.P(A.drL), w2.id, true, A.anna, PIN_L))).toBe("");
    const after = drugs(A.d, "Ketamine 50mg/ml");
    expect(after.map(i => i.id)).toEqual([k[0].id]);                       // never a second controlled drug
    expect(shelf(A.d, k[0].id, A.store)).toBe(6);
    expect(shelf(A.d, k[0].id, A.bag)).toBe(1);                            // Q52: the number counted on that shelf
    expect(balance(A.d, k[0].id)).toBe(7);
    expect(A.d.refused().length).toBe(0);
    // the bag's register line says where it came from
    const lines = A.d.records("cdline").filter(l => l.itemId === k[0].id).map(l => `${l.kind} ${l.qty} ${l.place}`);
    expect(lines).toEqual(["opening 6 Store", "correction 1 Bag 1 (adult)"]);
  }, T);

  it("Morphine 10mg/ml (Store) and Morphine 10 mg/ml (bag): one drug", async () => {
    const A = await trialMac();
    await A.inv.loadImport(A.P(A.danny), list(A, [row("Stock Take", 2, "Morphine 10mg/ml", 9)], [row("Bag 1 (adult)", 4, "Morphine 10 mg/ml", 1)]), "lists.xlsx", 0);
    await confirmAll(A);
    const m = drugs(A.d, "Morphine 10mg/ml"); expect(m.length).toBe(1);
    expect(shelf(A.d, m[0].id)).toBe(10);
    expect(balance(A.d, m[0].id)).toBe(10);
  }, T);

  it("two lots of one drug in one list: one drug, two stock lines", async () => {
    const A = await trialMac();
    await A.inv.loadImport(A.P(A.danny), list(A, [row("Stock Take", 2, "Ketamine 50mg/ml", 4), row("Stock Take", 3, "Ketamine 50mg/ml", 2)], []), "store.xlsx", 0);
    await confirmAll(A);
    const k = drugs(A.d, "Ketamine 50mg/ml"); expect(k.length).toBe(1);
    expect(A.d.records("line").filter(l => l.itemId === k[0].id && l.state === "Active").map(l => [l.lot, l.qty]).sort()).toEqual([["L-2", 4], ["L-3", 2]]);
    expect(balance(A.d, k[0].id)).toBe(6);
  }, T);

  it("a row of a drug that was marked controlled before (the helper's Morphine (example)) goes into that register", async () => {
    const A = await trialMac();
    const before = balance(A.d, A.morphine);
    await A.inv.loadImport(A.P(A.danny), list(A, [row("Stock Take", 2, "MORPHINE  (Example)", 3)], []), "store.xlsx", 0);
    await confirmAll(A);
    expect(drugs(A.d, "Morphine (example)").map(i => i.id)).toEqual([A.morphine]);
    expect(balance(A.d, A.morphine)).toBe(before + 3);
    expect(shelf(A.d, A.morphine, A.store)).toBe(3);
  }, T);

  it("a different strength never joins: it waits for the same-drug answer", async () => {
    const A = await trialMac();
    await A.inv.loadImport(A.P(A.danny), list(A, [row("Stock Take", 2, "Ketamine 50mg/ml", 6)], [row("Bag 1 (adult)", 3, "Ketamine 100mg/ml", 1)]), "lists.xlsx", 0);
    const [w1, w2] = A.reg.waitingImports();
    expect(await err(A.reg.confirmImport(A.P(A.drL), w1.id, true, A.anna, PIN_L))).toBe("");
    expect(A.reg.waitDrug(w2.id)).toMatchObject({ how: "near", drug: { name: "Ketamine 50mg/ml" } });
    expect(await err(A.reg.confirmImport(A.P(A.drL), w2.id, true, A.anna, PIN_L))).toMatch(/^Ketamine 100mg\/ml has a name close to the controlled drug Ketamine 50mg\/ml\. Say which it is/);
    expect(drugs(A.d, "Ketamine 100mg/ml").length).toBe(0);                // nothing made quietly
    expect(A.reg.waitingImports().length).toBe(1);
  }, T);

  it("two Macs apart each confirm one row of the same new drug: one register on both, identical, nothing refused", async () => {
    const { A, B, PB, regB } = await twoMacs();
    await A.inv.loadImport(A.P(A.danny), list(A, [row("Stock Take", 2, "Ketamine 50mg/ml", 6)], [row("Bag 1 (adult)", 3, "Ketamine 50 mg/ml", 1)]), "lists.xlsx", 0);
    await A.d.sync(); await B.sync();
    await regB.setPin(PB(A.drL), PIN_L, PIN_L).catch(() => undefined);
    const [w1, w2] = A.reg.waitingImports();
    // apart: neither has seen the other's confirmation
    expect(await err(A.reg.confirmImport(A.P(A.drL), w1.id, true, A.anna, PIN_L))).toBe("");
    expect(await err(regB.confirmImport(PB(A.drL), w2.id, true, A.anna, PIN_L))).toBe("");
    for (let i = 0; i < 2; i++) { await A.d.sync(); await B.sync(); }
    for (const d of [A.d, B]) {
      const k = drugs(d, "Ketamine 50mg/ml"); expect(k.length).toBe(1);
      expect(shelf(d, k[0].id, A.store)).toBe(6);
      expect(shelf(d, k[0].id, A.bag)).toBe(1);
      expect(balance(d, k[0].id)).toBe(7);
      expect(d.refused().length).toBe(0);
      expect(d.records("importwait").filter(w => w.state === "Active").length).toBe(0);
    }
    expect(tables(B)).toBe(tables(A.d));
  }, T);
});

describe("B355 a row only close to a controlled drug: the same drug, another strength, or a different drug", () => {
  const near = async () => {
    const A = await trialMac();
    await A.inv.loadImport(A.P(A.danny), list(A, [row("Stock Take", 5, "Morphine sulfate (example)", 4, { waits: "controlled", near: "the name is close to the controlled drug “Morphine (example)” but not the same (strength, unit or salt): check which drug this is" })], []), "store.xlsx", 0);
    return { A, w: A.reg.waitingImports()[0] };
  };
  it("the answers are the panel's three, worded for a row", () => {
    const a = waitAnswers("Morphine (example)");
    expect(a.map(x => x.value)).toEqual(SAME_DRUG_ANSWERS.map(x => x.value));
    expect(a.map(x => x.label)).toEqual(["The same drug: into the register of Morphine (example)", "A controlled drug too, another strength: its own register", "A different drug: not a controlled drug (ordinary stock)"]);
  });
  it("'Controlled drug' alone is refused: nothing makes its own register quietly", async () => {
    const { A, w } = await near();
    expect(A.reg.waitDrug(w.id)).toMatchObject({ how: "near", drug: { id: A.morphine } });
    expect(await err(A.reg.confirmImport(A.P(A.drL), w.id, true, A.anna, PIN_L))).toMatch(/Say which it is: the same drug \(into the register of Morphine \(example\)\), another strength \(its own register\), or a different drug \(ordinary stock\)\.$/);
    expect(A.d.records("item").filter(i => i.controlled === true).length).toBe(1);
  }, T);
  it("the same drug: into Morphine's register, the check note answered", async () => {
    const { A, w } = await near();
    const before = balance(A.d, A.morphine);
    expect(await err(A.reg.confirmImport(A.P(A.drL), w.id, "controlled", A.anna, PIN_L))).toBe("");
    expect(A.d.records("item").filter(i => i.controlled === true).map(i => i.id)).toEqual([A.morphine]);
    expect(balance(A.d, A.morphine)).toBe(before + 4);
    const l = A.d.records("line").find(x => x.itemId === A.morphine && x.locationId === A.store)!;
    expect(l.qty).toBe(4); expect(l.toCheck ?? null).toBeNull();
    expect(String(A.d.records("cdline").filter(x => x.itemId === A.morphine).pop()!.reason)).toContain("listed as “Morphine sulfate (example)”");
  }, T);
  it("the same drug, for a row the list named for an existing ordinary item: into Morphine's register (the rules let it)", async () => {
    const A = await trialMac();
    const ord = await A.inv.addItem(A.P(A.anna), { name: "Morphine sulfate (example)", locationId: A.bag, qty: 2 });
    await A.inv.loadImport(A.P(A.danny), list(A, [row("Stock Take", 6, "Morphine sulfate (example)", 5, { itemId: ord, waits: "controlled", near: "close to Morphine (example)" })], []), "store.xlsx", 0);
    const w = A.reg.waitingImports()[0];
    const before = balance(A.d, A.morphine);
    expect(await err(A.reg.confirmImport(A.P(A.drL), w.id, "controlled", A.anna, PIN_L))).toBe("");
    expect(balance(A.d, A.morphine)).toBe(before + 5);
    expect(shelf(A.d, A.morphine, A.store)).toBe(5);
    expect(A.d.refused().length).toBe(0);
  }, T);
  it("another strength: a controlled drug with its own register, saying so", async () => {
    const { A, w } = await near();
    expect(await err(A.reg.confirmImport(A.P(A.drL), w.id, "strength", A.anna, PIN_L))).toBe("");
    const it = A.d.records("item").find(i => i.name === "Morphine sulfate (example)")!;
    expect(it.controlled).toBe(true);
    expect(it.controlledNote).toBe("Another strength of Morphine (example): its own register (a doctor's answer)");   // Q80: was "(Head Doctor)"
    expect(balance(A.d, it.id)).toBe(4);
  }, T);
  it("a different drug: ordinary stock, not asked again", async () => {
    const { A, w } = await near();
    expect(await err(A.reg.confirmImport(A.P(A.drL), w.id, "different", undefined, PIN_L))).toBe("");
    const it = A.d.records("item").find(i => i.name === "Morphine sulfate (example)")!;
    expect(it.controlled).toBe(false); expect(it.notSameDrug).toEqual([A.morphine]);
    expect(shelf(A.d, it.id)).toBe(4);
    expect(A.reg.sameDrugOpen().some(x => x.item.id === it.id)).toBe(false);
  }, T);
  it("a row flagged by the load (lookalike letters) is asked, never joined by name; 'the same drug' then joins", async () => {
    const A = await trialMac();
    await A.inv.loadImport(A.P(A.danny), list(A, [row("Stock Take", 7, "Мorphine (example)", 2, { waits: "controlled", near: "uses letters from another alphabet" })], []), "store.xlsx", 0);
    const w = A.reg.waitingImports()[0];
    expect(A.reg.waitDrug(w.id)).toMatchObject({ how: "near", drug: { id: A.morphine } });
    expect(await err(A.reg.confirmImport(A.P(A.drL), w.id, true, A.anna, PIN_L))).toMatch(/Say which it is/);
    expect(await err(A.reg.confirmImport(A.P(A.drL), w.id, "strength", A.anna, PIN_L))).toMatch(/is written as the same strength as Morphine \(example\)/);
    const before = balance(A.d, A.morphine);
    expect(await err(A.reg.confirmImport(A.P(A.drL), w.id, "controlled", A.anna, PIN_L))).toBe("");
    expect(balance(A.d, A.morphine)).toBe(before + 2);
    expect(A.d.records("item").filter(i => i.controlled === true).length).toBe(1);
  }, T);
  it("'another strength' for a row that isn't close to a controlled drug is refused", async () => {
    const A = await trialMac();
    await A.inv.loadImport(A.P(A.danny), list(A, [row("Stock Take", 2, "Fentanyl (example)", 2)], []), "store.xlsx", 0);
    const w = A.reg.waitingImports()[0];
    expect(A.reg.waitDrug(w.id)).toBeNull();
    expect(await err(A.reg.confirmImport(A.P(A.drL), w.id, "strength", A.anna, PIN_L))).toMatch(/isn't close to another controlled drug/);
  }, T);
});

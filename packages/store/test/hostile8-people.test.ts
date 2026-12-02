// Hostile round 8, fixer "people": B343 (the same-drug answer says what really happens: a controlled drug with its own
// register), B344 (a third answer: another strength of a controlled drug, its own register), B339 (confirming a waiting import
// row a second time says where it was confirmed). Invented names and DEMO-style data only.
import { describe, it, expect } from "vitest";
import { trialMac, twoMacs, PIN_L, PIN_M } from "./hostile2Helpers";
import { SAME_DRUG_ANSWERS, sameDrugDone, balanceOf, ledger } from "@md/core";

const T = 120_000;
const err = (p: Promise<unknown>) => p.then(() => "", e => String((e as Error)?.message ?? e));
type Mac = Awaited<ReturnType<typeof trialMac>>;
const regBal = (A: Mac, itemId: string) => A.reg.balance ? A.reg.balance(itemId) : null;

describe("B343 'the same drug' makes a controlled drug with its own register, and says so", () => {
  it("the answer, the toast words and the card note all say 'its own register'; the drug's balance is unchanged", async () => {
    const A = await trialMac();
    const near = await A.inv.addItem(A.P(A.anna), { name: "Morphine sulfate (example)", locationId: A.store, qty: 2 });
    const open = A.reg.sameDrugOpen().find(x => x.item.id === near)!;
    expect(open.drug.id).toBe(A.morphine);
    const before = regBal(A, A.morphine);
    expect(await err(A.reg.decideSameDrug(A.P(A.drL), near, A.morphine, "controlled", PIN_L, A.anna))).toBe("");
    const it = A.d.get("item", near)!;
    expect(it.controlled).toBe(true);
    expect(it.controlledNote).toBe("The same drug as Morphine (example), kept in its own register (a doctor's answer)");   // Q80: was "(Head Doctor)"
    expect(regBal(A, A.morphine)).toEqual(before);                        // Morphine's balance doesn't include it
    expect(regBal(A, near)).toBe(2);                                      // its own register, opened at its shelf amount
    expect(sameDrugDone("controlled", "Morphine sulfate (example)", "Morphine (example)")).toBe("Morphine sulfate (example): a controlled drug now, with its own register (the same drug as Morphine (example); Morphine (example)'s balance doesn't include it).");
    expect(SAME_DRUG_ANSWERS.map(a => a.label)).toEqual(["The same drug: a controlled drug too, its own register", "A controlled drug too, another strength: its own register", "A different drug (ordinary stock)"]);
    expect(SAME_DRUG_ANSWERS.find(a => a.value === "controlled")!.label).not.toMatch(/into its register/);
  }, T);
});

describe("B344 a third answer: another strength of a controlled drug", () => {
  it("'strength' makes it a controlled drug with its own register (Q80: a doctor and her PIN, no witness); never ordinary stock", async () => {
    const A = await trialMac();
    const other = await A.inv.addItem(A.P(A.anna), { name: "Morphine 10mg/ml (example)", locationId: A.store, qty: 3 });
    expect(A.reg.sameDrug(A.morphine).find(x => x.item.id === other)?.how).toBe("near");
    // Q80 (1 Dec 2026): a doctor (any, was: only the Head Doctor) and her PIN; no witness (was: a witness too)
    expect(await err(A.reg.decideSameDrug(A.P(A.anna), other, A.morphine, "strength", ""))).not.toBe("");
    expect(await err(A.reg.decideSameDrug(A.P(A.drM), other, A.morphine, "strength", ""))).not.toBe("");
    expect(A.d.get("item", other)!.controlled).toBe(false);
    expect(await err(A.reg.decideSameDrug(A.P(A.drM), other, A.morphine, "strength", PIN_M))).toBe("");
    const it = A.d.get("item", other)!;
    expect(it.controlled).toBe(true);
    expect(it.controlledNote).toBe("Another strength of Morphine (example): its own register (a doctor's answer)");   // Q80: was "(Head Doctor)"
    expect(regBal(A, other)).toBe(3);
    expect(A.reg.sameDrugOpen().some(x => x.item.id === other)).toBe(false);
    expect(sameDrugDone("strength", "Morphine 10mg/ml (example)", "Morphine (example)")).toBe("Morphine 10mg/ml (example): a controlled drug now, another strength of Morphine (example), with its own register.");
  }, T);

  it("'strength' doesn't fit the same name written another way (the same strength): refused with plain words", async () => {
    const A = await trialMac();
    const fen = await A.inv.addItem(A.P(A.anna), { name: "Fentanyl (example)", locationId: A.store, qty: 2 });
    const same = await A.inv.addItem(A.P(A.anna), { name: "Fen-tanyl (example)", locationId: A.store, qty: 1 });
    await A.reg.setControlled(A.P(A.drL), fen, true, { witness: A.anna, myPin: PIN_L });
    expect(A.reg.sameDrug(fen).find(x => x.item.id === same)?.how).toBe("same");
    expect(await err(A.reg.decideSameDrug(A.P(A.drL), same, fen, "strength", PIN_L, A.anna))).toBe("Fen-tanyl (example) is the same drug written another way (the same strength): answer “the same drug” or “a different drug”.");
    expect(await err(A.reg.setControlled(A.P(A.drL), fen, false, { reason: "test", myPin: PIN_L }))).toBe("");
    expect(await err(A.reg.setControlled(A.P(A.drL), fen, true, { witness: A.anna, myPin: PIN_L, sameDrug: { [same]: "strength" } }))).toMatch(/is the same drug written another way/);
    expect(A.d.get("item", same)!.controlled).toBe(false);
  }, T);

  it("'a different drug' stays for really different drugs: ordinary stock", async () => {
    const A = await trialMac();
    const other = await A.inv.addItem(A.P(A.anna), { name: "Morphine 10mg/ml (example)", locationId: A.store, qty: 3 });
    expect(await err(A.reg.decideSameDrug(A.P(A.drL), other, A.morphine, "different", PIN_L))).toBe("");
    expect(A.d.get("item", other)!.controlled).toBe(false);
    expect(A.d.get("item", other)!.notSameDrug).toEqual([A.morphine]);
  }, T);

  it("ticking 'Controlled drug' answers 'strength' in the same save", async () => {
    const A = await trialMac();
    const ket = await A.inv.addItem(A.P(A.anna), { name: "Ketamine 50mg/ml (example)", locationId: A.store, qty: 4 });
    const ket2 = await A.inv.addItem(A.P(A.anna), { name: "Ketamine 500mg/10ml (example)", locationId: A.store, qty: 1 });
    const left = await A.reg.setControlled(A.P(A.drL), ket, true, { witness: A.anna, myPin: PIN_L, sameDrug: { [ket2]: "strength" } });
    expect(left).toEqual([]);
    expect(A.d.get("item", ket2)!.controlled).toBe(true);
    expect(A.d.get("item", ket2)!.controlledNote).toBe("Another strength of Ketamine 50mg/ml (example): its own register (a doctor's answer)");   // Q80: was "(Head Doctor)"
    expect([regBal(A, ket), regBal(A, ket2)]).toEqual([4, 1]);
  }, T);
});

describe("B339 confirming a waiting import row a second time says where it was confirmed", () => {
  const plan = (A: Mac) => ({ sheets: [{ name: "Sheet", target: { kind: "place", id: A.store }, rows: [
    { key: "Y#0", sheet: "Sheet", row: 2, item: "Diazepam (example)", itemId: null, unit: "amp", qty: 4, month: "May", lot: "D-1", expiry: "2027-07-01", required: null, blocking: false, waits: "suggested as controlled" }] }],
    load: 0, waiting: 1, newItems: 0, newBags: [], skipped: 0 } as any);

  it("on the same computer", async () => {
    const A = await trialMac();
    await A.inv.loadImport(A.P(A.danny), plan(A), "list.xlsx", 0);
    const w = A.reg.waitingImports()[0];
    expect(await err(A.reg.confirmImport(A.P(A.drL), w.id, true, A.anna, PIN_L))).toBe("");
    expect(await err(A.reg.confirmImport(A.P(A.drL), w.id, true, A.anna, PIN_L))).toBe("This row was already confirmed on this computer (by Dr L. Example). Nothing was changed.");
  }, T);

  it("on another computer: names that computer", async () => {
    const { A, B, PB, regB } = await twoMacs();
    await A.inv.loadImport(A.P(A.danny), plan(A), "list.xlsx", 0);
    await A.d.sync(); await B.sync();
    const w = regB.waitingImports()[0]; expect(w).toBeTruthy();
    expect(await err(A.reg.confirmImport(A.P(A.drL), w.id, true, A.anna, PIN_L))).toBe("");
    await A.d.sync(); await B.sync();
    await regB.setPin(PB(A.drL), PIN_L, PIN_L).catch(() => undefined);
    expect(await err(regB.confirmImport(PB(A.drL), w.id, true, A.anna, PIN_L))).toBe("This row was already confirmed on Danny Example's computer (by Dr L. Example). Nothing was changed.");
  }, T);
});

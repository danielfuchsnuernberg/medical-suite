// Hostile round 5, B261 (attacker "screens", finding 2): an ordinary item the Controlled drugs page lists as “same or near”
// a controlled drug can't change stock until the Head Doctor decides. Invented DEMO names only.
import { describe, it, expect } from "vitest";
import { folder, now, Door, MemoryBackend, Accounts, InventoryStore, RegisterStore } from "./hostile2Helpers";
import { sameOrNearOpen } from "@md/core";

const W = "pass-word-123", PIN = "482613";
async function setup() {
  const d = await Door.open({ backend: new MemoryBackend(), device: "mac-aaaaaaaaaa", now, real: true });
  const acc = new Accounts(d);
  const danny = (await acc.setUp({ name: "Danny Example", job: "Pilot", office: "Management" }, W, W)).id;
  const P = (id: string) => d.get("person", id)!;
  const inv = new InventoryStore(d, { trial: true }), reg = new RegisterStore(d);
  const drL = (await acc.addPerson(P(danny), { name: "Dr L. Example", job: "Doctor", level: "Manage" })).id;
  await acc.setProfession(P(danny), drL, "Doctor");
  const anna = (await acc.addPerson(P(danny), { name: "Nora Example", job: "Nurse", level: "Work" })).id;
  await acc.setProfession(P(danny), anna, "Nurse");
  await acc.setMedicalCode(P(drL), "PNG-MED-0001");
  await reg.grant(P(danny), drL);
  await reg.setPin(P(drL), PIN, PIN);
  const store = d.records("location").find(l => l.kind === "store")!.id;
  const cdId = await inv.addItem(P(drL), { name: "Morphine 10 mg/ml (demo)", locationId: store, qty: 10 });
  await reg.setControlled(P(drL), cdId, true, { witness: anna, myPin: PIN });
  // Anna adds the variant afterwards, as in the attacker's repro
  const v = await inv.addItem(P(anna), { name: "Morphine sulfate 5 mg (demo)", locationId: store, qty: 2 });
  const line = d.records("line").find(l => l.itemId === v)!.id;
  return { d, P, inv, reg, drL, anna, cdId, v, line, store };
}

describe("B261 a near name waits for the Head Doctor", () => {
  it("listed on the page, and its stock can't change until decided; the refusal says what to do", async () => {
    const S = await setup();
    expect(S.reg.sameDrugOpen().map(x => [x.item.id, x.how])).toEqual([[S.v, "near"]]);
    expect(S.inv.sameDrugWait(S.v)).toMatchObject({ drug: { id: S.cdId }, how: "near" });
    await expect(S.inv.adjust(S.P(S.anna), S.line, "restock", 1)).rejects.toThrow(/a name close to the controlled drug “Morphine 10 mg\/ml \(demo\)”.*Head Doctor decides.*Controlled drugs/);
    await expect(S.inv.adjust(S.P(S.drL), S.line, "dispense", 1)).rejects.toThrow(/Head Doctor decides/);
    await expect(S.inv.saveCounts(S.P(S.anna), { [S.line]: 5 })).rejects.toThrow(/Head Doctor decides/);
    expect(S.d.get("line", S.line)!.qty).toBe(2);
  });
  it("after “different”: ordinary stock again", async () => {
    const S = await setup();
    await S.reg.decideSameDrug(S.P(S.drL), S.v, S.cdId, "different", PIN);
    expect(S.reg.sameDrugOpen()).toEqual([]);
    expect(await S.inv.adjust(S.P(S.anna), S.line, "restock", 1)).toBe(3);
  });
  it("after “controlled”: only through the register", async () => {
    const S = await setup();
    await S.reg.decideSameDrug(S.P(S.drL), S.v, S.cdId, "controlled", PIN, S.anna);
    await expect(S.inv.adjust(S.P(S.anna), S.line, "restock", 1)).rejects.toThrow(/controlled-drug register/);
    expect(S.reg.balance(S.v)).toBe(2);
  });
  it("the page's list and the freeze agree item for item (registerStore and core)", async () => {
    const S = await setup();
    for (const name of ["Morphine 10mg/ml (demo)", "Morphine 5 mg (demo)", "Morphine oral solution (demo)", "Paracetamol 500 mg (demo)", "Ketamine 50 mg/ml (demo)"])
      await S.d.apply({ recordType: "item", op: "create", data: { name, controlled: false, unit: "amp" }, by: S.drL });
    const items = S.d.records("item");
    const page = S.reg.sameDrugOpen().map(x => x.item.id).sort();
    expect(sameOrNearOpen(items).map(x => x.item.id).sort()).toEqual(page);
    expect(items.filter(i => S.inv.sameDrug(i.id)).map(i => i.id).sort()).toEqual(page);
    expect(page.length).toBe(3);
  });
});

// Hostile round 8, fixer "people" (guide finding 1, B347 program part): the only doctor is Head Doctor without a mark; giving a
// second doctor the right keeps her Head Doctor (marked in the same save), on every Mac. Invented names only.
import { describe, it, expect } from "vitest";
import { Door, MemoryBackend, Accounts, InventoryStore, RegisterStore, folder, now, tables, PIN_L } from "./hostile2Helpers";

const T = 120_000;
async function oneDoctor(level: "Manage" | "Work", withFolder = false) {
  const f = folder();
  const d = await Door.open({ backend: new MemoryBackend(), device: "mac-aaaaaaaaaa", now, real: true, ...(withFolder ? { transport: f.transport("mac-aaaaaaaaaa") } : {}) });
  const acc = new Accounts(d), inv = new InventoryStore(d), reg = new RegisterStore(d);
  const P = (id: string) => d.get("person", id)!;
  const danny = (await acc.setUp({ name: "Danny Example", job: "Pilot", office: "Management" }, "danny-pass-123", "danny-pass-123")).id;
  const store = d.records("location").find(l => l.kind === "store")!.id;
  const drL = (await acc.addPerson(P(danny), { name: "Dr L. Example", job: "Doctor", level })).id;
  await acc.setProfession(P(danny), drL, "Doctor");
  await acc.setMedicalCode(P(drL), "PNG-MED-0101");
  await reg.grant(P(danny), drL);                                        // the first doctor: Head Doctor without a mark
  await reg.setPin(P(drL), PIN_L, PIN_L);
  const anna = (await acc.addPerson(P(danny), { name: "Anna Testnurse", job: "Nurse", level: "Work" })).id;
  await acc.setProfession(P(danny), anna, "Nurse");
  const drQ = (await acc.addPerson(P(danny), { name: "Dr Quinn Example", job: "Doctor", level: "Work" })).id;
  await acc.setProfession(P(danny), drQ, "Doctor");
  await acc.setMedicalCode(P(drQ), "PNG-MED-0102");
  const ket = await inv.addItem(P(anna), { name: "Ketamine (example)", locationId: store, qty: 5 });
  return { d, f, acc, inv, reg, P, danny, drL, drQ, anna, ket };
}

describe("B347 the only doctor (Head Doctor) gives a second doctor the right: she stays Head Doctor", () => {
  it("Dr L. at Manage level", async () => {
    const M = await oneDoctor("Manage");
    expect(M.reg.isHead(M.drL)).toBe(true);
    expect(M.P(M.drL).headDoctor).not.toBe(true);                       // implicit: the only doctor
    const r = await M.reg.grant(M.P(M.drL), M.drQ);
    expect(r).toEqual({ staysHead: "Dr L. Example", headEnds: null });
    expect(M.d.refused()).toEqual([]);
    expect(M.reg.heads().map(p => p.id)).toEqual([M.drL]);
    expect(M.P(M.drL).headDoctor).toBe(true);
    expect(M.P(M.drQ).cdRight).toBe(true);
    await M.reg.setControlled(M.P(M.drL), M.ket, true, { witness: M.anna, myPin: PIN_L });
    expect(M.d.get("item", M.ket)!.controlled).toBe(true);
  }, T);

  it("a later grant, with a Head Doctor marked, changes no Head mark", async () => {
    const M = await oneDoctor("Manage");
    await M.reg.grant(M.P(M.drL), M.drQ);
    const drR = (await M.acc.addPerson(M.P(M.danny), { name: "Dr R. Example", job: "Doctor", level: "Work" })).id;
    await M.acc.setProfession(M.P(M.danny), drR, "Doctor");
    await M.acc.setMedicalCode(M.P(drR), "PNG-MED-0103");
    const headAt = M.P(M.drL).headAt;
    expect(await M.reg.grant(M.P(M.drQ), drR)).toEqual({ staysHead: null, headEnds: null });
    expect(M.P(M.drL).headAt).toBe(headAt);
    expect(M.reg.heads().map(p => p.id)).toEqual([M.drL]);
  }, T);

  it("Work level (until the rules accept her own mark): the right is given, and the screen is told the automatic Head Doctor ends", async () => {
    const M = await oneDoctor("Work");
    expect(await M.reg.grant(M.P(M.drL), M.drQ)).toEqual({ staysHead: "Dr L. Example", headEnds: null });
    expect(M.d.refused()).toEqual([]);
    expect(M.P(M.drQ).cdRight).toBe(true);
    expect(M.reg.heads().map(p => p.id)).toEqual([M.drL]);   // B347 rule in incoming.ts: she stays Head Doctor
  }, T);

  it("on two Macs: identical, Dr L. Head Doctor on both, marking controlled works on the other Mac", async () => {
    const M = await oneDoctor("Manage", true);
    await M.d.sync();
    const B = await Door.open({ backend: new MemoryBackend(), transport: M.f.transport("mac-bbbbbbbbbb"), device: "mac-bbbbbbbbbb", now, real: true });
    await B.sync();
    await new Accounts(B).setUp({ personId: M.danny }, "danny-pass-b1", "danny-pass-b1");
    await B.sync(); await M.d.sync();
    await M.reg.grant(M.P(M.drL), M.drQ);
    await M.d.sync(); await B.sync(); await M.d.sync();
    expect(tables(B)).toBe(tables(M.d));
    expect(B.refused()).toEqual([]); expect(M.d.refused()).toEqual([]);
    const regB = new RegisterStore(B);
    expect(regB.heads().map(p => p.id)).toEqual([M.drL]);
    await regB.setPin(B.get("person", M.drL)!, PIN_L, PIN_L);
    await regB.setControlled(B.get("person", M.drL)!, M.ket, true, { witness: M.anna, myPin: PIN_L });
    await B.sync(); await M.d.sync();
    expect(M.d.get("item", M.ket)!.controlled).toBe(true);
    expect(tables(B)).toBe(tables(M.d));
  }, T);
});

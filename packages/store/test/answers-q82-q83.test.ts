// Q82 = A, Q83 = A (Danny, 1 Dec 2026; B415–B417): an item's name, category and unit can be changed on its page; several items go
// into one category at once; a controlled drug's details are changed only by a doctor (any doctor, with her PIN), never by a nurse.
// The register keeps the earlier name. Both Macs agree. Invented names only.
import { it, expect, vi } from "vitest";
vi.mock("@md/core", async (orig) => {
  const m: any = await orig();
  const h = (s: string) => { let o = ""; const t = ("pw:" + s).padEnd(32, "\u0001"); for (let i = 0; i < 32; i++) o += (t.charCodeAt(i) & 0xff).toString(16).padStart(2, "0"); return o; };
  return { ...m,
    makeCredential: async (pw: string, o: any) => ({ salt: "00112233445566778899aabbccddeeff", hash: h(String(pw)), iterations: m.PASSWORD_ITERATIONS, mustChange: o.mustChange, setAt: o.at, setBy: o.setBy }),
    verifyPassword: async (c: any, pw: string) => c.hash === h(String(pw)) };
});
import { makeChange, type Change } from "@md/core";
import { fold } from "../src/fold";
import { makeWorld, fullSync, snapshot, firstDiff, PIN, type World, type Mac } from "./hostile5-chaos3-lib";

const P = (W: World, i: number, id: string) => W.macs[i].d.get("person", id)!;
const storeOf = (m: Mac) => m.d.records("location").find(l => l.kind === "store")!.id;
const agree = (W: World) => { const [A, B] = W.macs; expect(snapshot(B.d), firstDiff(A.d, B.d)).toBe(snapshot(A.d)); };
const refusedOf = (m: Mac) => m.d.refused().map(r => r.why);
const catId = (m: Mac, name: string) => m.d.records("category").find(c => c.name === name)!.id;
async function world(seed: number) {
  const W = await makeWorld(seed, 2); const [A] = W.macs;
  const P0 = (id: string) => P(W, 0, id);
  const gauze = String(await A.inv.addItem(P0(W.people.anna), { name: `Gauze ${seed} (Q82)`, locationId: storeOf(A), qty: 4 }));
  const tape = String(await A.inv.addItem(P0(W.people.anna), { name: `Tape ${seed} (Q82)`, locationId: storeOf(A), qty: 2 }));
  const drug = String(await A.inv.addItem(P0(W.people.drL), { name: `Calmorin ${seed} (Q83)`, unit: "amp", locationId: storeOf(A), qty: 3 }));
  await A.reg.setControlled(P0(W.people.drL), drug, true, { myPin: PIN("drL") });
  await fullSync(W);
  return { W, A: W.macs[0], B: W.macs[1], gauze, tape, drug, ...W.people };
}

it("Q82: a nurse corrects an ordinary item's name, category and unit; the other Mac agrees; nothing changed saves nothing", async () => {
  const { W, A, B, gauze, anna } = await world(82100);
  const cat = catId(A, "Dressings");
  expect(await A.inv.editItem(P(W, 0, anna), gauze, { name: "  Gauze  10×10 cm (Q82)  ", categoryId: cat, unit: " pack " })).toBe(true);
  expect(A.d.get("item", gauze)).toMatchObject({ name: "Gauze 10×10 cm (Q82)", categoryId: cat, unit: "pack" });
  const before = A.d.messages().length;
  expect(await A.inv.editItem(P(W, 0, anna), gauze, { name: "Gauze 10×10 cm (Q82)", categoryId: cat, unit: "pack" })).toBe(false);
  expect(A.d.messages().length).toBe(before);
  expect(await A.inv.editItem(P(W, 0, anna), gauze, { categoryId: "" })).toBe(true);   // back to no category
  expect(A.d.get("item", gauze)?.categoryId).toBe(null);
  await fullSync(W);
  expect(B.d.get("item", gauze)).toMatchObject({ name: "Gauze 10×10 cm (Q82)", categoryId: null, unit: "pack" });
  expect([...refusedOf(A), ...refusedOf(B)]).toEqual([]);
  agree(W);
}, 120_000);

it("Q82: a name another item has, a controlled drug's name, mixed alphabets, an empty name and an archived category are refused; View level can't edit", async () => {
  const { W, A, gauze, tape, drug, anna, vic } = await world(82200);
  const me = P(W, 0, anna);
  const tapeName = String(A.d.get("item", tape)!.name);
  await expect(A.inv.editItem(me, gauze, { name: tapeName.toUpperCase() })).rejects.toThrow(/Another item is already called/);
  await expect(A.inv.editItem(me, gauze, { name: String(A.d.get("item", drug)!.name) })).rejects.toThrow(/Another item is already called/);
  await expect(A.inv.editItem(me, gauze, { name: String(A.d.get("item", drug)!.name).replace("(Q83)", "Q83") })).rejects.toThrow(/is the controlled drug/);   // the same drug written another way
  await expect(A.inv.editItem(me, gauze, { name: "Gauzе" })).rejects.toThrow(/mixes alphabets/);   // a Cyrillic е
  await expect(A.inv.editItem(me, gauze, { name: "   " })).rejects.toThrow(/Give the item a name/);
  await expect(A.inv.editItem(me, gauze, { categoryId: "cat-nothing" })).rejects.toThrow(/Pick a category that is in use/);
  await expect(A.inv.editItem(P(W, 0, vic), gauze, { name: "Gauze other" })).rejects.toThrow();
  await expect(A.inv.editItem(me, drug, { name: "Calmorin renamed" })).rejects.toThrow(/only a doctor changes its name/);
  expect(refusedOf(A)).toEqual([]);
}, 120_000);

it("Q82: several items go into one category in one save; a controlled drug among them is left out and counted", async () => {
  const { W, A, B, gauze, tape, drug, anna } = await world(82300);
  const cat = catId(A, "Dressings");
  expect(await A.inv.setCategory(P(W, 0, anna), [gauze, tape, drug, gauze], cat)).toEqual({ changed: 2, controlled: 1 });
  expect(await A.inv.setCategory(P(W, 0, anna), [gauze, tape], cat)).toEqual({ changed: 0, controlled: 0 });
  await fullSync(W);
  for (const m of [A, B]) { expect(m.d.get("item", gauze)?.categoryId).toBe(cat); expect(m.d.get("item", tape)?.categoryId).toBe(cat); expect(m.d.get("item", drug)?.categoryId ?? null).not.toBe(cat); }
  await expect(A.inv.setCategory(P(W, 0, anna), [gauze], "cat-nothing")).rejects.toThrow(/Pick a category/);
  expect([...refusedOf(A), ...refusedOf(B)]).toEqual([]);
  agree(W);
}, 120_000);

it("Q83: any doctor (not the Head Doctor) renames a controlled drug with her PIN; a wrong PIN changes nothing; the register keeps the earlier name; both Macs agree", async () => {
  const { W, A, B, drug, drM } = await world(83100);
  const old = String(A.d.get("item", drug)!.name);
  expect(B.reg.isHead(drM)).toBe(false);
  await expect(B.reg.editControlled(P(W, 1, drM), drug, { name: "Calmorin 10 mg/ml (Q83)" }, "000000")).rejects.toThrow();
  expect(B.d.get("item", drug)?.name).toBe(old);
  expect(await B.reg.editControlled(P(W, 1, drM), drug, { name: "Calmorin 10 mg/ml (Q83)", unit: "ampoule" }, PIN("drM"))).toBe(true);
  await fullSync(W);
  for (const m of [A, B]) {
    expect(m.d.get("item", drug)).toMatchObject({ name: "Calmorin 10 mg/ml (Q83)", unit: "ampoule", controlled: true });
    expect(m.reg.earlierNames(drug).map(e => e.name)).toEqual([old]);
    expect(m.reg.balance(drug)).toBe(3);
  }
  expect([...refusedOf(A), ...refusedOf(B)]).toEqual([]);
  agree(W);
}, 120_000);

it("Q83: a nurse can't change a controlled drug, in the store or by a change sent straight to the rules; any doctor may delete it (B506)", async () => {
  const { W, A, B, drug, anna, drM } = await world(83200);
  await expect(A.reg.editControlled(P(W, 0, anna), drug, { name: "Calmorin nurse" }, PIN("anna"))).rejects.toThrow(/Only a doctor/);
  // changes as if another computer sent them: the rules refuse a nurse's rename; a doctor's rename and delete (archive) pass
  const base = A.d.messages() as Change[];
  let at = Math.max(...base.map(c => c.at)) + 1000, n = 0;
  const forged = (p: any) => ({ ...makeChange({ ...p, at: at++ }), device: "mac-ffffffffff", messageId: `mac-ffffffffff-q83-${++n}` } as unknown as Change);
  const nurse = forged({ recordType: "item", recordId: drug, op: "set", data: { name: "Calmorin forged" }, by: anna });
  const arch = forged({ recordType: "item", recordId: drug, op: "archive", data: {}, by: drM });
  const doc = forged({ recordType: "item", recordId: drug, op: "set", data: { name: "Calmorin by Dr M", categoryId: null }, by: drM });
  const docOther = forged({ recordType: "item", recordId: drug, op: "set", data: { itemNo: "I-9999" }, by: drM });
  const r = fold([...base, nurse, arch, doc, docOther] as Change[], undefined, { rules: true });
  const why = (c: Change) => r.refused.find(x => x.change.messageId === c.messageId)?.why ?? null;
  expect(why(nurse)).toBe("only a doctor changes a controlled drug");
  expect(why(arch)).toBe("a controlled drug's stock is taken out in the register before it is deleted");   // B506: the program books it out first, in the same save
  expect(why(doc)).toBe(null);
  expect(why(docOther)).toBe("only the Head Doctor changes a controlled drug");
  void B;
}, 120_000);

it("B418: an item that waits for a doctor (a name close to a controlled drug) can't be renamed out of the wait; its category still can be set", async () => {
  const { W, A, anna } = await world(82400);
  const me = P(W, 0, anna);
  const near = String(await A.inv.addItem(me, { name: "Calmorin sulfate 5 mg (Q82)", locationId: storeOf(A), qty: 1 }));
  expect(A.inv.sameDrugWait(near)).not.toBe(null);
  await expect(A.inv.editItem(me, near, { name: "Something else (Q82)" })).rejects.toThrow(/waits for a doctor/);
  expect(A.d.get("item", near)?.name).toBe("Calmorin sulfate 5 mg (Q82)");
  const cat = catId(A, "Dressings");
  expect(await A.inv.editItem(me, near, { categoryId: cat })).toBe(true);
  expect(await A.inv.setCategory(me, [near], null)).toEqual({ changed: 1, controlled: 0 });
}, 120_000);

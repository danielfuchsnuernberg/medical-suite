// Hostile round 4, import in the store (B215, B221): the guide's order (lists loaded before any drug is controlled) gives one
// morphine; an ordinary item with a controlled drug's name changes no stock until the Head Doctor decides; the same file is
// never loaded twice; two computers that loaded one list while apart see the doubles listed. Invented DEMO names only.
import { describe, it, expect } from "vitest";
import { folder, now, Door, MemoryBackend, Accounts, InventoryStore, RegisterStore, BackupStore, MemoryFiles } from "./hostile2Helpers";
import { checkStockList, planImport, findDuplicates } from "@md/core";

const W = "pass-word-123", PIN = "482613";
const HDR = ["Item", "Unit", "Batch", "Expiry", "Required", "SOH MAY"];
async function mac(device = "mac-aaaaaaaaaa") {
  const d = await Door.open({ backend: new MemoryBackend(), device, now, real: true });
  const acc = new Accounts(d);
  const danny = (await acc.setUp({ name: "Danny Example", job: "Pilot", office: "Management" }, W, W)).id;
  return { d, acc, inv: new InventoryStore(d, { trial: true }), reg: new RegisterStore(d), danny, P: (id: string) => d.get("person", id)! };
}
type M = Awaited<ReturnType<typeof mac>>;
function load(M: { d: Door; inv: InventoryStore; P: (id: string) => any; danny: string }, file: string, sheets: { name: string; rows: unknown[][] }[], hash?: string) {
  const checked = checkStockList(sheets as any, { trial: true });
  const plan = planImport(checked, file, M.d.records("location") as any, M.d.records("item") as any);
  return M.inv.loadImport(M.P(M.danny), plan, file, checked.blocking, hash ? { hash } : {});
}
/** Dr L. (Head Doctor, PIN) and Nora (nurse, witness), as in the trial guide. */
async function doctors(M: M) {
  const drL = (await M.acc.addPerson(M.P(M.danny), { name: "Dr L. Example", job: "Doctor", level: "Manage" })).id;
  await M.acc.setProfession(M.P(M.danny), drL, "Doctor");
  const nurse = (await M.acc.addPerson(M.P(M.danny), { name: "Nora Example", job: "Nurse", level: "Work" })).id;
  await M.acc.setProfession(M.P(M.danny), nurse, "Nurse");
  await M.acc.setMedicalCode(M.P(drL), "PNG-MED-0001");
  await M.reg.grant(M.P(M.danny), drL);
  await M.reg.setPin(M.P(drL), PIN, PIN);
  return { drL, nurse };
}
const morphines = (d: Door) => d.records("item").filter(i => /morphine/i.test(String(i.name)));

describe("B215 morphine written two ways", () => {
  it("the guide's order (Store list, bag list, then marked controlled): one item, all of it in the register", async () => {
    const M = await mac();
    await load(M, "Stock Take (DEMO).xlsx", [{ name: "Stock Take", rows: [HDR, ["Morphine 10mg/ml", "amp", "M-1", "2027-07-01", null, 10], ["Gauze (example)", "pack", "", "", null, 40]] }]);
    await load(M, "Medevac Bags (DEMO).xlsx", [{ name: "Bag 1 (DEMO)", rows: [HDR, ["Morphine 10 mg/ml", "amp", "M-2", "2027-08-01", 2, 2], ["Morphine 10mg/1ml", "amp", "M-3", "2027-08-01", 1, 1]] }]);
    const same = morphines(M.d).filter(i => i.name !== "Morphine 10mg/1ml");
    expect(same.map(i => i.name)).toEqual(["Morphine 10mg/ml"]);
    const { drL, nurse } = await doctors(M);
    const near = morphines(M.d).find(i => i.name === "Morphine 10mg/1ml")!;          // near: the Head Doctor is asked (registerStore, B215)
    await M.reg.setControlled(M.P(drL), same[0].id, true, { witness: nurse, myPin: PIN, sameDrug: { [near.id]: "controlled" } });
    expect(M.reg.balance(same[0].id)).toBe(12);                                         // Store 10 + Bag 1's 2
    const bagLine = M.d.records("line").find(l => l.itemId === same[0].id && l.lot === "M-2")!;
    await expect(M.inv.saveCounts(M.P(nurse), { [bagLine.id]: 0 })).rejects.toThrow(/controlled drug/);
  });

  it("the same drug arriving as an ordinary item after it was marked controlled (another computer, older data) changes no stock until the Head Doctor decides", async () => {
    const M = await mac();
    const bag = M.d.records("location").find(l => l.kind === "store")!.id;
    const { drL, nurse } = await doctors(M);
    const cdId = await M.inv.addItem(M.P(drL), { name: "Morphine 10mg/ml", locationId: bag, qty: 10 });
    await M.reg.setControlled(M.P(drL), cdId, true, { witness: nurse, myPin: PIN });
    // the same drug, written with a space, made as an ordinary item on a computer that hadn't seen the marking (or older data)
    const shadow = "item-shadow-0001";
    await M.d.applyAll([{ recordType: "item", recordId: shadow, op: "create", data: { itemNo: "I-0099", name: "Morphine 10 mg/ml", categoryId: null, unit: "amp", controlled: false }, by: drL },
      { recordType: "line", op: "create", data: { itemId: shadow, locationId: bag, qty: 2, required: null, lot: "", expiry: null }, by: drL }]);
    const l = M.d.records("line").find(x => x.itemId === shadow)!;
    const otherPlace = (await M.d.apply({ recordType: "location", op: "create", data: { name: "Bag 2 (DEMO)", kind: "bag" }, by: M.danny })).recordId;
    await expect(M.inv.saveCounts(M.P(nurse), { [l.id]: 0 })).rejects.toThrow(/same name as the controlled drug “Morphine 10mg\/ml”/);
    await expect(M.inv.adjust(M.P(nurse), l.id, "dispense", 1)).rejects.toThrow(/Head Doctor decides/);
    await expect(M.inv.adjust(M.P(nurse), l.id, "restock", 1)).rejects.toThrow(/Head Doctor decides/);
    await expect(M.inv.move(M.P(nurse), l.id, otherPlace, 1)).rejects.toThrow(/Head Doctor decides/);
    await expect(M.inv.editLine(M.P(nurse), l.id, { qty: 5, required: "" })).rejects.toThrow(/Head Doctor decides/);
    await expect(M.inv.addLine(M.P(nurse), shadow, otherPlace, { qty: 1, required: "" })).rejects.toThrow(/Head Doctor decides/);
    await expect(M.inv.archive(M.P(nurse), "line", l.id)).rejects.toThrow(/Head Doctor decides/);
    expect(M.inv.deleteProblem(M.P(drL), "line", l.id)).toMatch(/Head Doctor decides/);
    expect(M.d.get("line", l.id)!.qty).toBe(2);
    // a new ordinary item can't take the drug's name either
    await expect(M.inv.addItem(M.P(drL), { name: "MORPHINE 10 MG / ML", locationId: bag, qty: 1 })).rejects.toThrow(/is the controlled drug/);
    // the Head Doctor answers “not the same drug” (registerStore, people fixer): ordinary again
    await M.d.apply({ recordType: "item", recordId: shadow, op: "set", data: { notSameDrug: [cdId] }, by: drL });
    await M.inv.saveCounts(M.P(nurse), { [l.id]: 1 });
    expect(M.d.get("line", l.id)!.qty).toBe(1);
  });
});

describe("B221 the same list loaded twice", () => {
  const sheet = (n: number) => [{ name: "Bag 3 (DEMO)", rows: [HDR, ["Gauze (example)", "pack", "", "", 4, n], ["Splint (example)", "pc", "", "", 1, 1]] }];
  const H = "0123456789abcdef".repeat(4);

  it("on one computer, a file with the same content is refused the second time (also renamed); after a restore it loads", async () => {
    const M = await mac();
    await load(M, "Other (DEMO).xlsx", [{ name: "Bag 9 (DEMO)", rows: [HDR, ["Tape (example)", "roll", "", "", 2, 2]] }]);   // some stock, so a backup can be restored
    const bs = new BackupStore(M.d, new MemoryFiles());
    const before = bs.exportFile(M.P(M.danny)).text;   // B295 (round 6): a backup made BEFORE the load
    await load(M, "Medevac (DEMO).xlsx", sheet(3), H);
    expect(M.inv.loadedBefore(H)).toMatchObject({ file: "Medevac (DEMO).xlsx", who: "Danny Example" });
    await expect(load(M, "Medevac (DEMO) copy.xlsx", sheet(3), H)).rejects.toThrow(/already loaded as “Medevac \(DEMO\)\.xlsx”.*Nothing was loaded/);
    expect(M.d.records("event").filter(e => e.what === "imported a stock list" && e.hash === H).length).toBe(1);
    // B295 (round 6): a restore undoes a load only when its backup didn't hold it and the load's records are really gone; a bare
    // "restored a backup" note (nothing set back) no longer counts, so a real restore of the backup made before the load is used
    await bs.restore(M.P(M.danny), before, true);
    expect(M.inv.loadedBefore(H)).toBe(null);
  });

  it("two computers apart load the same list: after they meet the third loading is refused on both, and the doubles are listed", async () => {
    const f = folder();
    const A = await mac();
    await A.d.setTransport(f.transport("mac-aaaaaaaaaa"), { all: true });
    const drL = (await A.acc.addPerson(A.P(A.danny), { name: "Dr L. Example", job: "Doctor", level: "Manage" })).id;
    const Bd = await Door.open({ backend: new MemoryBackend(), transport: f.transport("mac-bbbbbbbbbb"), device: "mac-bbbbbbbbbb", now, real: true });
    await Bd.sync(); await new Accounts(Bd).setUp({ personId: drL }, W, W); await Bd.sync(); await A.d.sync();
    const B = { d: Bd, inv: new InventoryStore(Bd, { trial: true }), P: (id: string) => Bd.get("person", id)!, danny: drL };
    await A.d.setTransport(null); await Bd.setTransport(null);
    await load(A, "Medevac (DEMO).xlsx", sheet(3), H);
    await load(B, "Medevac (DEMO).xlsx", sheet(3), H);
    await A.d.setTransport(f.transport("mac-aaaaaaaaaa")); await Bd.setTransport(f.transport("mac-bbbbbbbbbb"));
    for (let i = 0; i < 3; i++) { await A.d.sync(); await Bd.sync(); }
    for (const M of [A, B]) await expect(load(M, "Medevac (DEMO).xlsx", sheet(3), H)).rejects.toThrow(/already loaded/);
    const dups = findDuplicates({ location: A.d.records("location"), item: A.d.records("item"), person: A.d.records("person"), event: A.d.records("event") });
    expect(dups.map(x => x.kind).sort()).toEqual(["file", "item", "item", "place"]);
    expect(dups.find(x => x.kind === "place")!.text).toMatch(/2 places called “Bag 3 \(DEMO\)”/);
  });
});

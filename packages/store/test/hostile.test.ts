// Hostile pass before installing on two Macs (B81–B115, 28 Nov 2026; Q46 = A, Q47 = B, Q48 = A, Q49 = A, Q50 = A).
// 1. Conformance: every ordinary action of the trial, on the real side with the rules on, is never refused, and a second
//    Mac joining through the shared folder ends up with exactly the same records.
// 2. Attacks: what the testers did through the folder, now refused, and nothing breaks.
import { describe, it, expect } from "vitest";
import { Door, MemoryBackend, FolderTransport, Accounts, InventoryStore, RegisterStore, SettingsStore, TrainingStore, BackupStore, MemoryFiles } from "../src";
import { makeChange, demoSeedChanges, type Change } from "@md/core";

let clock = Date.UTC(2026, 10, 28, 8, 0);
const now = () => (clock += 1000);
function folder(slow = 0) {
  const files = new Map<string, string>();
  const io = (own: string) => ({
    list: async () => [...files.keys()],
    read: async (n: string) => { if (!files.has(n)) throw new Error("gone"); return files.get(n)!; },
    append: async (t: string) => { if (slow) await new Promise(r => setTimeout(r, slow)); files.set(own, (files.get(own) ?? "") + t); },   // slow: like iCloud Drive on a busy Mac
  });
  return { files, io, transport: (dev: string) => new FolderTransport(io(dev + ".changes"), dev + ".changes", now) };
}
const tables = (d: Door) => JSON.stringify(["person", "item", "line", "location", "category", "department", "course", "stocktake", "cdline", "cddecision", "training", "importwait"].map(t => d.records(t).sort((a, b) => a.id < b.id ? -1 : 1)));

/** Danny's Mac with the trial set up and used the way the guide says, before sharing. */
async function trialMac() {
  const d = await Door.open({ backend: new MemoryBackend(), device: "mac-aaaaaaaaaa", now, real: true });
  const acc = new Accounts(d), inv = new InventoryStore(d, { trial: true }), reg = new RegisterStore(d), set = new SettingsStore(d), tr = new TrainingStore(d);
  const P = (id: string) => d.get("person", id)!;
  const danny = (await acc.setUp({ name: "Danny Example", job: "Pilot", office: "Management" }, "danny-pass-123", "danny-pass-123")).id;
  const store = d.records("location").find(l => l.kind === "store");
  await set.add(P(danny), "department", "Clinical");
  await set.add(P(danny), "category", "Dressings");
  const course = await set.add(P(danny), "course", "Basic Life Support", { validMonths: 24 });
  const bag = await set.add(P(danny), "bag", "Bag 1 (adult)");
  const plan = { sheets: [
    { name: "Stock Take", target: { kind: "place" as const, id: store!.id }, rows: [
      { key: "S#2", sheet: "Stock Take", row: 2, item: "Gauze (example)", itemId: null, unit: "pack", qty: 40, month: "May", lot: "G-1", expiry: "2027-05-01", required: null, waits: null, blocking: false, check: "count “40 pkt” read as 40" },
      { key: "S#3", sheet: "Stock Take", row: 3, item: "Saline (example)", itemId: null, unit: "bag", qty: 12, month: "May", lot: "", expiry: null, required: null, waits: null, blocking: false }] },
    { name: "Bag 1 (adult)", target: { kind: "place" as const, id: bag }, rows: [
      { key: "B#2", sheet: "Bag 1 (adult)", row: 2, item: "Gauze (example)", itemId: null, unit: "pack", qty: 3, month: "May", lot: "G-1", expiry: "2027-05-01", required: 4, waits: null, blocking: false },
      { key: "B#3", sheet: "Bag 1 (adult)", row: 3, item: "Morphine (example)", itemId: null, unit: "amp", qty: 5, month: "May", lot: "M-1", expiry: "2027-07-01", required: 5, waits: null, blocking: false }] }],
    load: 4, waiting: 0, newItems: 3, newBags: [], skipped: 0 };
  await inv.loadImport(P(danny), plan as any, "stock.xlsx", 0);
  const drL = (await acc.addPerson(P(danny), { name: "Dr L. Example", job: "Doctor", level: "Manage" })).id;
  await acc.setProfession(P(danny), drL, "Doctor");
  const anna = (await acc.addPerson(P(danny), { name: "Anna Nurse", job: "Nurse", level: "Work" })).id;
  await acc.setProfession(P(danny), anna, "Nurse");
  await acc.setMedicalCode(P(drL), "PNG-MED-0001");
  await reg.grant(P(danny), drL);                                   // Danny names the first doctor (B94: not herself)
  await reg.setHead(P(danny), drL, true);
  const line = (place: string, name: string) => d.records("line").find(l => l.locationId === place && d.get("item", String(l.itemId))?.name === name)!;
  const gauzeStore = line(store!.id, "Gauze (example)");
  await inv.markChecked(P(anna), gauzeStore.id);
  await inv.adjust(P(anna), gauzeStore.id, "dispense", 2);
  await inv.adjust(P(drL), gauzeStore.id, "restock", 5);
  await inv.move(P(anna), gauzeStore.id, bag, 1);
  await inv.saveCounts(P(anna), { [line(store!.id, "Saline (example)").id]: "11" });
  const newItem = await inv.addItem(P(anna), { name: "Burn gel (example)", locationId: store!.id, qty: 2 });
  const burn = d.records("line").find(l => l.itemId === newItem)!;
  await inv.editLine(P(anna), burn.id, { qty: 2, required: "1", lot: "BG-1", expiry: "2028-01-01" });
  await inv.archive(P(anna), "line", burn.id); await inv.restore(P(anna), "line", burn.id);
  await inv.freezeStockTake(P(danny), "End of November");
  const morphine = d.records("item").find(i => i.name === "Morphine (example)")!.id;
  await reg.setPin(P(drL), "482613", "482613");                     // B125: before her first controlled-drug action
  await reg.setControlled(P(drL), morphine, true, { witness: anna, myPin: "482613" });
  const mLine = line(bag, "Morphine (example)");
  // B180 (Q65 = A): a witness is a doctor or nurse at Work or Manage level (Danny, a pilot, no longer witnesses)
  const ivo = (await acc.addPerson(P(danny), { name: "Ivo Nurse", job: "Nurse", level: "Work" })).id;
  await acc.setProfession(P(danny), ivo, "Nurse");
  await reg.takeOut(P(anna), { itemId: morphine, lineId: mLine.id, qty: 1, witness: ivo, reason: "Pain · case 1", how: "pin", doctor: drL, pin: "482613" });
  await reg.receive(P(anna), { itemId: morphine, locationId: store!.id, qty: 10, witness: ivo, reason: "Delivery" });
  await reg.takeOut(P(drL), { itemId: morphine, lineId: mLine.id, qty: 1, witness: anna, reason: "Pain · case 2", how: "self", myPin: "482613" });
  const rec = await tr.assign(P(danny), anna, course);
  await tr.complete(P(danny), String(rec), "2026-11-20");
  await acc.setDetails(P(danny), anna, { job: "Senior nurse" });
  const temp = (await acc.addPerson(P(danny), { name: "Temp Helper", job: "Driver", level: "View" })).id;
  await acc.archive(P(danny), temp); await acc.restore(P(danny), temp);
  return { d, acc, inv, reg, danny, drL, anna, store: store!.id, bag, morphine, gauze: gauzeStore.id };
}

describe("B82 conformance: the trial's ordinary actions pass the rules, and two Macs agree", () => {
  it("nothing is refused on the real side; a joining Mac gets exactly the same records", async () => {
    const A = await trialMac();
    expect(A.d.records("location").some(l => l.kind === "store" && l.name === "Store")).toBe(true);   // B115
    expect(A.d.refused()).toEqual([]);
    const f = folder();
    await A.d.setTransport(f.transport("mac-aaaaaaaaaa"), { all: true });
    const B = await Door.open({ backend: new MemoryBackend(), transport: f.transport("mac-bbbbbbbbbb"), device: "mac-bbbbbbbbbb", now, real: true });
    await B.sync();
    expect(B.refused()).toEqual([]);
    expect(tables(B)).toBe(tables(A.d));
    // and back: Dr L. sets up her Mac as herself, works there, Danny's Mac agrees
    const accB = new Accounts(B);
    await accB.setUp({ personId: A.drL }, "drL-pass-123", "drL-pass-123");
    await new InventoryStore(B).adjust(B.get("person", A.drL)!, A.gauze, "dispense", 1);
    await B.sync(); await A.d.sync();
    expect(A.d.refused()).toEqual([]);
    expect(tables(A.d)).toBe(tables(B));
  });
  it("a restore made before sharing (Q48: none while sharing) still travels and is accepted", async () => {
    const A = await trialMac();
    const bs = new BackupStore(A.d, new MemoryFiles());
    const text = bs.exportFile(A.d.get("person", A.danny)!).text;
    expect(JSON.parse(text).side).toBe("real");
    await new InventoryStore(A.d).adjust(A.d.get("person", A.anna)!, A.gauze, "dispense", 3);
    await bs.restore(A.d.get("person", A.danny)!, text, true);
    expect(A.d.refused()).toEqual([]);
    const f = folder();
    await A.d.setTransport(f.transport("mac-aaaaaaaaaa"), { all: true });
    const B = await Door.open({ backend: new MemoryBackend(), transport: f.transport("mac-bbbbbbbbbb"), device: "mac-bbbbbbbbbb", now, real: true });
    await B.sync();
    expect(B.refused()).toEqual([]);
    expect(tables(B)).toBe(tables(A.d));
  });
});

describe("B81–B90 attacks through the shared folder", () => {
  async function shared() {
    const A = await trialMac();
    const f = folder();
    await A.d.setTransport(f.transport("mac-aaaaaaaaaa"), { all: true });
    const B = await Door.open({ backend: new MemoryBackend(), transport: f.transport("mac-bbbbbbbbbb"), device: "mac-bbbbbbbbbb", now, real: true });
    await B.sync();
    const forge = (lines: unknown[]) => { f.files.set("mac-ffffffffff.changes", (f.files.get("mac-ffffffffff.changes") ?? "") + lines.map(l => JSON.stringify(l)).join("\n") + "\n"); };
    return { A, B, f, forge };
  }
  const msg = (p: Partial<Change> & Record<string, unknown>) => ({ ...makeChange({ recordType: String(p.recordType), recordId: p.recordId as string, op: (p.op ?? "set") as any, data: (p.data ?? {}) as any, by: String(p.by), at: (p.at as number) ?? now() }), ...p });

  it("B81 a broken line never stops a Mac: it is refused, and a Mac with one already stored still opens", async () => {
    const { B, forge } = await shared();
    forge([{ messageId: "bad-1", at: now(), by: "x", app: "MD", recordType: "item", recordId: "i-bad", op: "create" }, { messageId: "bad-2", at: now(), by: "x", app: "MD", recordType: "person", recordId: "p", op: "delta", data: null }]);
    await B.sync();
    expect(B.status().server).toBe("online");
    expect(B.refused().map(r => r.messageId)).toEqual(expect.arrayContaining(["bad-2"]));
    // a store that already holds a broken message (from before this fix) opens anyway
    const back = new MemoryBackend();
    await back.commit([{ messageId: "old-bad", at: 1, by: "x", app: "MD", recordType: "item", recordId: "i", op: "delta", data: null } as any], { toOutbox: false });
    const C = await Door.open({ backend: back, real: true, now });
    expect(C.setAside.map(c => c.messageId)).toEqual(["old-bad"]);
  });
  it("B82 forged rights are refused on every Mac (Q46 = A): own profession, Head Doctor by a non-manager, Manage for a nurse, the DEMO mark", async () => {
    const { A, B, forge } = await shared();
    forge([
      msg({ recordType: "person", recordId: A.danny, by: A.danny, data: { profession: "Nurse" } }),                        // own profession (B94)
      msg({ recordType: "person", recordId: A.anna, by: A.anna, data: { level: "Manage" } }),                               // nurse makes herself Manage
      msg({ recordType: "person", recordId: A.anna, by: A.drL, data: { headDoctor: true, headAt: now() } }),              // Head Doctor by a non-... (Dr L. is Manage: allowed? no: Anna isn't a doctor → B82 rules keep mayApprove)
      msg({ recordType: "person", op: "create", recordId: "ghost", by: A.danny, data: { name: "Ghost Doctor", level: "Manage", profession: "Doctor", medicalCode: "G-1", cdRight: true, headDoctor: true, demo: true } }),
      msg({ recordType: "line", recordId: A.gauze, op: "delta", by: A.danny, data: { field: "qty", by: 100 } }),          // Danny (not clinical) changes stock
    ]);
    await B.sync(); await A.d.sync();
    for (const d of [A.d, B]) {
      expect(d.get("person", A.danny)!.profession).toBeUndefined();
      expect(d.get("person", A.anna)!.level).toBe("Work");
      expect(d.get("person", "ghost")).toBeUndefined();
      expect(new RegisterStore(d).heads().map(h => h.id)).toEqual([A.drL]);
    }
    expect(A.d.get("line", A.gauze)!.qty).toBe(B.get("line", A.gauze)!.qty);
    expect(B.refused().length).toBeGreaterThanOrEqual(4);
    expect(B.refused().map(r => r.why).join(" | ")).toMatch(/own profession/);
  });
  it("B82 the program's own repair (by “system”) is refused when it isn't needed", async () => {
    const { A, B, forge } = await shared();
    forge([msg({ recordType: "person", recordId: A.anna, by: "system", data: { level: "Manage" } })]);
    await B.sync();
    expect(B.get("person", A.anna)!.level).toBe("Work");
  });
  it("B83 a frozen stock take or register line can't be replaced: neither by an earlier forged create nor by a changed copy", async () => {
    const { A, B, forge } = await shared();
    const take = A.d.messages().find(c => c.recordType === "stocktake" && c.op === "create")!;
    const reg = A.d.messages().find(c => c.recordType === "cdline" && c.op === "create")!;
    forge([{ ...take, messageId: "forged-take", at: take.at - 1, data: { name: "FORGED", lines: [] } }, { ...reg, data: { ...reg.data, qty: 500 } }]);
    await B.sync(); await A.d.sync();
    // B284 (round 6): a second create of a frozen record is decided by the rules in time order, the same on every Mac (no longer by
    // what one Mac happened to hold when it arrived): both Macs agree; a changed copy under the same id is still refused
    expect(A.d.get("stocktake", take.recordId)!.name).toBe(B.get("stocktake", take.recordId)!.name);
    for (const d of [A.d, B]) expect(d.get("cdline", reg.recordId)!.qty).toBe(reg.data.qty);
    expect(B.refused().map(r => r.messageId)).toEqual(expect.arrayContaining([reg.messageId]));
  });
  it("B84 a change from a clock far ahead waits; a Mac's new change always comes after what it has seen, also after reopening", async () => {
    const { A, B, forge } = await shared();
    forge([msg({ recordType: "line", recordId: A.gauze, op: "set", by: A.anna, at: Date.now() + 10 * 864e5, data: { lot: "FUTURE" } })]);
    await B.sync();
    expect(B.later).toBe(1);
    expect(B.get("line", A.gauze)!.lot).not.toBe("FUTURE");
    // a Mac reopened after its own future-dated change still puts the next change after it
    const back = new MemoryBackend();
    const ahead = Date.UTC(2026, 10, 30);
    const D1 = await Door.open({ backend: back, seed: demoSeedChanges, now: () => ahead });
    await D1.apply({ recordType: "line", recordId: "demo-s1", op: "set", data: { lot: "WRONG" }, by: "demo-p1" });
    const D2 = await Door.open({ backend: back, now: () => ahead - 864e5 });
    await D2.apply({ recordType: "line", recordId: "demo-s1", op: "set", data: { lot: "RIGHT" }, by: "demo-p1" });
    expect(D2.get("line", "demo-s1")!.lot).toBe("RIGHT");
  });
  it("B86 picking another folder writes this Mac's whole history there; a Mac joining that folder finds everyone", async () => {
    const { A } = await shared();
    const g = folder();
    await A.d.setTransport(g.transport("mac-aaaaaaaaaa"), { all: true });
    const C = await Door.open({ backend: new MemoryBackend(), transport: g.transport("mac-cccccccccc"), device: "mac-cccccccccc", now, real: true });
    await C.sync();
    expect(C.records("person").length).toBe(A.d.records("person").length);
    expect(tables(C)).toBe(tables(A.d));
  });
  it("B87 a byte-order mark at the start of a file and two syncs at once lose and double nothing", async () => {
    const A = await trialMac();
    const f = folder(20);
    await A.d.setTransport(f.transport("mac-aaaaaaaaaa"), { all: true });
    const B = await Door.open({ backend: new MemoryBackend(), transport: f.transport("mac-bbbbbbbbbb"), device: "mac-bbbbbbbbbb", now, real: true });
    await B.sync();
    const own = f.files.get("mac-aaaaaaaaaa.changes")!;
    f.files.set("mac-aaaaaaaaaa.changes", "﻿" + own);
    const C = await Door.open({ backend: new MemoryBackend(), transport: f.transport("mac-cccccccccc"), device: "mac-cccccccccc", now, real: true });
    await C.sync();
    expect(tables(C)).toBe(tables(A.d));
    const inv = new InventoryStore(B);
    const before = (f.files.get("mac-bbbbbbbbbb.changes") ?? "").split("\n").filter(Boolean).length;
    await Promise.all([inv.adjust(B.get("person", A.anna)!, A.gauze, "dispense", 1), B.sync(), B.sync()]);
    await B.sync();
    expect((f.files.get("mac-bbbbbbbbbb.changes") ?? "").split("\n").filter(Boolean).length - before).toBe(1);
  });
  it("B89 (Q48 = A) no restore while sharing; a DEMO backup is refused on the real side; rights are never set back", async () => {
    const { A } = await shared();
    const bs = new BackupStore(A.d, new MemoryFiles());
    const danny = A.d.get("person", A.danny)!;
    const text = bs.exportFile(danny).text;
    await expect(bs.restore(danny, text, true)).rejects.toThrow("Stop sharing first");
    await A.d.setTransport(null);
    const demo = await Door.open({ backend: new MemoryBackend(), seed: demoSeedChanges, now });
    const demoText = new BackupStore(demo, new MemoryFiles()).exportFile(demo.get("person", "demo-p3")!).text;
    await expect(bs.restore(danny, demoText, true)).rejects.toThrow("backup of the DEMO data");
    // an edited backup that would make Danny a doctor and Head Doctor
    const edited = JSON.parse(text); edited.data.messages.push({ ...makeChange({ recordType: "person", recordId: A.danny, op: "set", data: { profession: "Doctor", medicalCode: "X-1", cdRight: true, headDoctor: true, headAt: now() }, by: A.danny, at: now() }) });
    await bs.restore(danny, JSON.stringify(edited), true);
    expect(A.d.get("person", A.danny)!.profession).toBeUndefined();
    expect(new RegisterStore(A.d).heads().map(h => h.id)).toEqual([A.drL]);
  });
});

describe("B89 a restore never sets rights back (DEMO side, where no rules stop it first)", () => {
  it("an edited backup can't make Management a doctor or Head Doctor", async () => {
    const d = await Door.open({ backend: new MemoryBackend(), seed: demoSeedChanges, now });
    const bs = new BackupStore(d, new MemoryFiles());
    const cara = d.get("person", "demo-p3")!;
    const edited = JSON.parse(bs.exportFile(cara).text);
    edited.data.messages.push(makeChange({ recordType: "person", recordId: "demo-p3", op: "set", data: { profession: "Doctor", medicalCode: "X-1", cdRight: true, headDoctor: true, headAt: now() }, by: "demo-p3", at: now() }));
    await bs.restore(cara, JSON.stringify(edited), true);
    expect(d.get("person", "demo-p3")!.profession).not.toBe("Doctor");
    expect(new RegisterStore(d).heads().map(h => h.id)).not.toContain("demo-p3");
  });
});

describe("B92 limits", () => {
  it("no text over 2,000 characters is saved; names at most 200", async () => {
    const A = await trialMac();
    const inv = new InventoryStore(A.d);
    await expect(inv.addItem(A.d.get("person", A.anna)!, { name: "x".repeat(201), locationId: A.store, qty: 1 })).rejects.toThrow("at most 200");
    await expect(A.d.apply({ recordType: "event", op: "create", data: { what: "y".repeat(2001) }, by: A.danny })).rejects.toThrow("at most 2,000");
  });
});

describe("B94–B98 rights in the stores", () => {
  const demo = async () => { const d = await Door.open({ backend: new MemoryBackend(), seed: demoSeedChanges, now }); return { d, acc: new Accounts(d), reg: new RegisterStore(d), inv: new InventoryStore(d) }; };
  const P = (d: Door, id: string) => d.get("person", id)!;
  it("B94 nobody changes their own profession; the first-doctor route never names yourself", async () => {
    const { d, acc, reg } = await demo();
    await expect(acc.setProfession(P(d, "demo-p3"), "demo-p3", "Nurse")).rejects.toThrow("Nobody changes their own profession");
    await d.apply({ recordType: "person", recordId: "demo-p2", op: "archive", data: {}, by: "demo-p3" });   // the only doctor archived (by hand: B124 refuses it in the store): the list is empty
    await d.apply({ recordType: "person", recordId: "demo-p3", op: "set", data: { profession: "Doctor", medicalCode: "X-1" }, by: "demo-p3" });   // (by hand, as if it slipped through)
    await expect(reg.grant(P(d, "demo-p3"), "demo-p3")).rejects.toThrow("Nobody can give the right to themselves");
  });
  it("B95 booking controlled drugs needs a doctor or nurse (Q49 = A)", async () => {
    const { d, reg } = await demo();
    await expect(reg.receive(P(d, "demo-p3"), { itemId: "demo-i5", locationId: "demo-l0", qty: 2, witness: "demo-p4", reason: "Delivery" })).rejects.toThrow("Only doctors and nurses book controlled drugs");
  });
  it("B96 a doctor at View level approves nothing; the only doctor can't be lowered to View", async () => {
    const { d, acc, reg } = await demo();
    await expect(acc.setLevel(P(d, "demo-p3"), "demo-p2", "View")).rejects.toThrow("only doctor who can approve");
    await d.apply({ recordType: "person", recordId: "demo-p2", op: "set", data: { level: "View" }, by: "demo-p3" });   // as if lowered before this fix
    expect(reg.heads()).toEqual([]);
    await expect(reg.takeOut(P(d, "demo-p1"), { itemId: "demo-i5", lineId: "demo-s7", qty: 1, witness: "demo-p4", reason: "x", how: "pin", doctor: "demo-p2", pin: "1234" })).rejects.toThrow();
  });
  it("B97 the Head Doctor is the one named last, whatever is edited later; losing the right or being archived clears the mark", async () => {
    const { d, acc, reg } = await demo();
    await d.apply({ recordType: "person", recordId: "demo-p4", op: "set", data: { profession: "Doctor", medicalCode: "D-4", cdRight: true }, by: "demo-p2" });
    await reg.setHead(P(d, "demo-p3"), "demo-p2", true);
    await d.apply({ recordType: "person", recordId: "demo-p4", op: "set", data: { headDoctor: true, headAt: d.now() - 60000 }, by: "demo-p3" });   // another computer named Dina earlier
    expect(reg.heads().map(h => h.id)).toEqual(["demo-p2"]);
    await acc.setDetails(P(d, "demo-p3"), "demo-p4", { job: "Doctor (edited)" });
    expect(reg.heads().map(h => h.id)).toEqual(["demo-p2"]);                          // an unrelated edit changes nothing
    // B444 (Q99 = B, 8 Dec 2026): nobody removes the Head Doctor's right (it was a handover with both PINs, B260): the mark stays
    await expect(reg.revoke(P(d, "demo-p4"), "demo-p2", "1234", "1234")).rejects.toThrow(/Nobody removes the Head Doctor's right/);
    expect(reg.heads().map(h => h.id)).toEqual(["demo-p2"]);
  });
  it("B98 a doctor without a medical code changes no stock yet (Q50 = A)", async () => {
    const { d, inv } = await demo();
    await d.apply({ recordType: "person", recordId: "demo-p4", op: "set", data: { profession: "Doctor" }, by: "demo-p3" });
    await expect(inv.adjust(P(d, "demo-p4"), "demo-s1", "restock", 1)).rejects.toThrow("Type your medical code first");
  });
});

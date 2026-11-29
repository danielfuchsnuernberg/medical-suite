// Hostile round 8 (fixer "rules"): attacker review3's helper, made permanent. Ordinary trial life on 2-3 Macs, each with its own clock. Invented names only.
import { Door, MemoryBackend, FolderTransport, Accounts, InventoryStore, RegisterStore, SettingsStore, BackupStore, MemoryFiles } from "../src";
import type { Change, StoredRecord } from "@md/core";
export { Door, MemoryBackend, FolderTransport, Accounts, InventoryStore, RegisterStore, SettingsStore, BackupStore, MemoryFiles };

export const TABLES = ["person", "item", "line", "location", "category", "department", "course", "stocktake", "cdline", "cddecision", "training", "importwait", "settings", "country"];
export const tables = (d: Door) => JSON.stringify(TABLES.map(t => d.records(t).sort((a, b) => a.id < b.id ? -1 : 1)));

export interface Mac { name: string; dev: string; off: number; d: Door; acc: Accounts; inv: InventoryStore; reg: RegisterStore; set: SettingsStore; bk: BackupStore; P: (id: string) => StoredRecord; be: MemoryBackend }

export function makeWorld(start = Date.UTC(2026, 10, 28, 8, 0)) {
  const w = { t: start };
  const files = new Map<string, string>();
  const io = (own: string) => ({
    list: async () => [...files.keys()],
    read: async (n: string) => { if (!files.has(n)) throw new Error("gone"); return files.get(n)!; },
    append: async (t: string) => { files.set(own, (files.get(own) ?? "") + t); },
  });
  const macs: Mac[] = [];
  const tick = (ms = 1000) => { w.t += ms; };
  async function mac(name: string, off: number, o: { backend?: MemoryBackend; legacyBefore?: number; noTransport?: boolean } = {}): Promise<Mac> {
    const dev = "mac-" + name.repeat(10).slice(0, 10);
    const now = () => (w.t += 7) + off;
    const be = o.backend ?? new MemoryBackend();
    const d = await Door.open({ backend: be, device: dev, now, real: true, transport: o.noTransport ? null : new FolderTransport(io(dev + ".changes"), dev + ".changes", now), legacyBefore: o.legacyBefore });
    const m: Mac = { name, dev, off, d, be, acc: new Accounts(d), inv: new InventoryStore(d, { trial: true }), reg: new RegisterStore(d), set: new SettingsStore(d), bk: new BackupStore(d, new MemoryFiles()), P: (id: string) => d.get("person", id)! };
    macs.push(m);
    return m;
  }
  async function sync(n = 3) { for (let k = 0; k < n; k++) for (const m of macs) { tick(500); await m.d.sync(); } }
  function folderTransport(dev: string, off: number) { const now = () => (w.t += 7) + off; return new FolderTransport(io(dev + ".changes"), dev + ".changes", now); }
  return { w, files, macs, mac, sync, tick, folderTransport };
}

/** Danny's trial set-up on Mac A (as the guide): Danny Management; departments, categories, a bag; the stock list; Dr L (Manage,
 *  Head), Dr M (Work), Anna (nurse Work); PINs; Morphine controlled with a witness. */
export async function setUpTrial(A: Mac) {
  const { d, acc, inv, reg, set } = A; const P = A.P;
  const danny = (await acc.setUp({ name: "Danny Example", job: "Pilot", office: "Management" }, "danny-pass-123", "danny-pass-123")).id;
  const store = d.records("location").find(l => l.kind === "store")!.id;
  await set.add(P(danny), "department", "Clinical");
  await set.add(P(danny), "category", "Dressings");
  const bag = await set.add(P(danny), "bag", "Bag 1 (adult)");
  const plan = { sheets: [
    { name: "Stock Take", target: { kind: "place" as const, id: store }, rows: [
      { key: "S#2", sheet: "Stock Take", row: 2, item: "Gauze (example)", itemId: null, unit: "pack", qty: 40, month: "May", lot: "G-1", expiry: "2027-05-01", required: null, waits: null, blocking: false },
      { key: "S#3", sheet: "Stock Take", row: 3, item: "Saline (example)", itemId: null, unit: "bag", qty: 12, month: "May", lot: "", expiry: null, required: null, waits: null, blocking: false },
      { key: "S#4", sheet: "Stock Take", row: 4, item: "Ketamine (example)", itemId: null, unit: "amp", qty: 7, month: "May", lot: "K-1", expiry: "2027-07-01", required: null, waits: "suggested as controlled", blocking: false }] },
    { name: "Bag 1 (adult)", target: { kind: "place" as const, id: bag }, rows: [
      { key: "B#2", sheet: "Bag 1 (adult)", row: 2, item: "Gauze (example)", itemId: null, unit: "pack", qty: 3, month: "May", lot: "G-1", expiry: "2027-05-01", required: 4, waits: null, blocking: false },
      { key: "B#3", sheet: "Bag 1 (adult)", row: 3, item: "Morphine (example)", itemId: null, unit: "amp", qty: 5, month: "May", lot: "M-1", expiry: "2027-07-01", required: 5, waits: null, blocking: false }] }],
    load: 4, waiting: 1, newItems: 3, newBags: [], skipped: 0 };
  await inv.loadImport(P(danny), plan as any, "stock.xlsx", 0);
  const drL = (await acc.addPerson(P(danny), { name: "Dr L. Example", job: "Doctor", level: "Manage" })).id;
  await acc.setProfession(P(danny), drL, "Doctor");
  const anna = (await acc.addPerson(P(danny), { name: "Anna Nurse", job: "Nurse", level: "Work" })).id;
  await acc.setProfession(P(danny), anna, "Nurse");
  const ben = (await acc.addPerson(P(danny), { name: "Ben Nurse", job: "Nurse", level: "Work" })).id;
  await acc.setProfession(P(danny), ben, "Nurse");
  await acc.setMedicalCode(P(drL), "PNG-MED-0001");
  await reg.grant(P(danny), drL);
  await reg.setHead(P(danny), drL, true);
  const drM = (await acc.addPerson(P(danny), { name: "Dr M. Second", job: "Doctor", level: "Work" })).id;
  await acc.setProfession(P(danny), drM, "Doctor");
  await acc.setMedicalCode(P(drM), "PNG-MED-0002");
  await reg.grant(P(drL), drM);
  await reg.setPin(P(drL), "482613", "482613");
  await reg.setPin(P(drM), "482614", "482614");
  const morphine = d.records("item").find(i => i.name === "Morphine (example)")!.id;
  await reg.setControlled(P(drL), morphine, true, { witness: anna, myPin: "482613" });
  const line = (place: string, name: string) => d.records("line").find(l => l.locationId === place && d.get("item", String(l.itemId))?.name === name)!.id;
  return { danny, drL, drM, anna, ben, store, bag, morphine, gauze: line(store, "Gauze (example)"), saline: line(store, "Saline (example)"), mLine: line(bag, "Morphine (example)"), gauzeBag: line(bag, "Gauze (example)") };
}

export async function join(B: Mac, personId: string, pass: string) {
  await B.d.sync();
  await B.acc.setUp({ personId }, pass, pass);
  await B.d.sync();
}

/** register = shelves for every controlled drug (Active); per drug: [name, balance, onShelves]. */
export function regVsShelves(m: Mac) {
  return m.reg.drugs().map(dr => [String(dr.name), m.reg.balance(dr.id), m.reg.onShelves(dr.id)] as const).filter(([, b, s]) => b !== s);
}
export const realRefused = (m: Mac) => m.d.refused();

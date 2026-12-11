// Shared set-up for hostile2.test.ts (hostile round 2): Danny's trial Mac, and a second Mac joined through a shared folder. Invented names only.
import { Door, MemoryBackend, FolderTransport, Accounts, InventoryStore, RegisterStore, SettingsStore, TrainingStore, BackupStore, MemoryFiles } from "../src";
import { makeChange, type Change } from "@md/core";
export { Door, MemoryBackend, FolderTransport, Accounts, InventoryStore, RegisterStore, SettingsStore, TrainingStore, BackupStore, MemoryFiles, makeChange };
export const PIN_L = "482613", PIN_M = "482614";
export let clock = Date.UTC(2026, 10, 28, 8, 0);
export const now = () => (clock += 1000);
export const setClock = (t: number) => { clock = t; };
export function folder(slow = 0) {
  const files = new Map<string, string>();
  const io = (own: string) => ({
    list: async () => [...files.keys()],
    read: async (n: string) => { if (!files.has(n)) throw new Error("gone"); return files.get(n)!; },
    append: async (t: string) => { if (slow) await new Promise(r => setTimeout(r, slow)); files.set(own, (files.get(own) ?? "") + t); },
  });
  const forge = (lines: unknown[]) => { files.set("mac-ffffffffff.changes", (files.get("mac-ffffffffff.changes") ?? "") + lines.map(l => JSON.stringify(l)).join("\n") + "\n"); };
  return { files, io, forge, transport: (dev: string) => new FolderTransport(io(dev + ".changes"), dev + ".changes", now) };
}
export const TABLES = ["person", "item", "line", "location", "category", "department", "course", "stocktake", "cdline", "cddecision", "training", "importwait", "settings", "country"];
export const tables = (d: Door) => JSON.stringify(TABLES.map(t => d.records(t).sort((a, b) => a.id < b.id ? -1 : 1)));
export const msg = (p: Partial<Change> & Record<string, unknown>) => ({ ...makeChange({ recordType: String(p.recordType), recordId: p.recordId as string, op: (p.op ?? "set") as any, data: (p.data ?? {}) as any, by: String(p.by), at: (p.at as number) ?? now() }), ...p });

export async function trialMac(opts: { wait?: boolean } = {}) {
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
      { key: "S#3", sheet: "Stock Take", row: 3, item: "Saline (example)", itemId: null, unit: "bag", qty: 12, month: "May", lot: "", expiry: null, required: null, waits: null, blocking: false },
      ...(opts.wait ? [{ key: "S#4", sheet: "Stock Take", row: 4, item: "Ketamine (example)", itemId: null, unit: "amp", qty: 7, month: "May", lot: "K-1", expiry: "2027-07-01", required: null, waits: "suggested as controlled", blocking: false }] : [])] },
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
  await reg.grant(P(danny), drL);
  await reg.setHead(P(danny), drL, true);
  // a second doctor, Dr M. (Work level), on the doctors' list
  const drM = (await acc.addPerson(P(danny), { name: "Dr M. Second", job: "Doctor", level: "Work" })).id;
  await acc.setProfession(P(danny), drM, "Doctor");
  await acc.setMedicalCode(P(drM), "PNG-MED-0002");
  await reg.grant(P(drL), drM);
  const line = (place: string, name: string) => d.records("line").find(l => l.locationId === place && d.get("item", String(l.itemId))?.name === name)!;
  const gauzeStore = line(store!.id, "Gauze (example)");
  const morphine = d.records("item").find(i => i.name === "Morphine (example)")!.id;
  await reg.setPin(P(drL), "482613", "482613");                      // B125: a doctor sets her PIN before any controlled-drug action
  await reg.setControlled(P(drL), morphine, true, { witness: anna, myPin: PIN_L });

  await reg.setPin(P(drM), "482614", "482614");
  const mLine = line(bag, "Morphine (example)");
  const saline = d.records("item").find(i => i.name === "Saline (example)")!.id;
  return { d, acc, inv, reg, set, tr, P, danny, drL, drM, anna, store: store!.id, bag, morphine, saline, gauze: gauzeStore.id, mLine: mLine.id, course };
}
/** Two real Macs sharing a folder: A = Danny's (trial), B joined and set up by Dr L. */
export async function twoMacs(opts: { wait?: boolean } = {}) {
  const A = await trialMac(opts);
  const f = folder();
  await A.d.setTransport(f.transport("mac-aaaaaaaaaa"), { all: true });
  const B = await Door.open({ backend: new MemoryBackend(), transport: f.transport("mac-bbbbbbbbbb"), device: "mac-bbbbbbbbbb", now, real: true });
  await B.sync();
  await new Accounts(B).setUp({ personId: A.drL }, "drL-pass-123", "drL-pass-123");
  await B.sync(); await A.d.sync();
  const PB = (id: string) => B.get("person", id)!;
  return { A, B, f, PB, accB: new Accounts(B), invB: new InventoryStore(B), regB: new RegisterStore(B), setB: new SettingsStore(B) };
}

/** B504 (Q122 = A): a doctor takes out alone, so witness tests book as a second nurse with the doctor in the room (their PIN). */
export async function nurse2(A: Awaited<ReturnType<typeof trialMac>>, name = "Bo Nurse") {
  const id = (await A.acc.addPerson(A.P(A.danny), { name, job: "Nurse", level: "Work" })).id;
  await A.acc.setProfession(A.P(A.danny), id, "Nurse");
  return id;
}

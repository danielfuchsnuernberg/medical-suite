// B79 (A10): two computers kept the same through a shared folder (an in-memory folder here, the way main.cjs works on disk).
import { describe, it, expect } from "vitest";
import { Door, MemoryBackend, FolderTransport, InventoryStore, Accounts } from "../src";
import { demoSeedChanges } from "@md/core";

function folder() {
  const files = new Map<string, string>();
  const io = (own: string) => ({
    list: async () => [...files.keys()],
    read: async (n: string) => { if (!files.has(n)) throw new Error("gone"); return files.get(n)!; },
    append: async (t: string) => { files.set(own, (files.get(own) ?? "") + t); },
  });
  return { files, io };
}
let clock = Date.UTC(2026, 10, 28, 1, 0);
const now = () => (clock += 1000);

describe("B79 shared folder", () => {
  it("what one Mac changes appears on the other; each writes only its own file; each message counted once", async () => {
    const f = folder();
    // Danny's Mac (real side: no DEMO data): set-up, a loaded line and Dr L. added, all before the folder is picked
    const a = await Door.open({ backend: new MemoryBackend(), device: "mac-aaaaaaaaaa", now });
    const accA = new Accounts(a);
    const danny = accA.person((await accA.setUp({ name: "Danny Example", job: "Pilot", office: "Management" }, "danny-pass-123", "danny-pass-123")).id)!;
    const drL = await accA.addPerson(danny, { name: "Dr L. Example", job: "Doctor", level: "Manage" });
    await accA.setProfession(danny, drL.id, "Doctor");
    const plan = { sheets: [{ name: "Bag 1", target: { kind: "new" as const, name: "Bag 1" }, rows: [{ key: "Bag 1#2", sheet: "Bag 1", row: 2, item: "Gauze (example)", itemId: null, unit: "pack", qty: 3, month: "May", lot: "", expiry: null, required: 4, waits: null, blocking: false }] }], load: 1, waiting: 0, newItems: 1, newBags: ["Bag 1"], skipped: 0 };
    await new InventoryStore(a).loadImport(danny, plan, "bags.xlsx", 0);
    await a.setTransport(new FolderTransport(f.io("mac-aaaaaaaaaa.changes"), "mac-aaaaaaaaaa.changes", now));
    // Dr L.'s Mac: empty, joins the folder
    const tb = new FolderTransport(f.io("mac-bbbbbbbbbb.changes"), "mac-bbbbbbbbbb.changes", now);
    const b = await Door.open({ backend: new MemoryBackend(), transport: tb, device: "mac-bbbbbbbbbb", now });
    await b.sync();
    const line = () => a.records("line")[0];
    expect(b.records("line")).toHaveLength(1);
    expect(b.get("line", line().id)!.qty).toBe(3);
    expect(b.records("person").map(p => p.name).sort()).toEqual(["Danny Example", "Dr L. Example"]);
    // Dr L. (Manage, Doctor) types her medical code on her Mac (B98), then restocks; Danny's Mac sees it
    await new Accounts(b).setMedicalCode(b.get("person", drL.id)!, "PNG-MED-0001");
    await new InventoryStore(b).adjust(b.get("person", drL.id)!, line().id, "restock", 5);
    await b.sync();
    await a.sync();
    expect(line().qty).toBe(8);
    expect(tb.others.map(o => o.file)).toEqual(["mac-aaaaaaaaaa.changes"]);
    // syncing again adds nothing twice; only the two computers' own files exist
    const before = a.log().length;
    await a.sync(); await b.sync(); await a.sync();
    expect(a.log().length).toBe(before);
    expect([...f.files.keys()].sort()).toEqual(["mac-aaaaaaaaaa.changes", "mac-bbbbbbbbbb.changes"]);
    expect(f.files.get("mac-bbbbbbbbbb.changes")!.trim().split("\n")).toHaveLength(2);   // Dr L.'s Mac wrote only its own two changes (code, restock)
  });
  it("a half-written last line (iCloud still syncing) is skipped, then read next time; junk never loads", async () => {
    const f = folder();
    const a = await Door.open({ backend: new MemoryBackend(), seed: demoSeedChanges, device: "mac-aaaaaaaaaa", now });
    await a.setTransport(new FolderTransport(f.io("mac-aaaaaaaaaa.changes"), "mac-aaaaaaaaaa.changes", now));
    await new InventoryStore(a).adjust(a.get("person", "demo-p1")!, "demo-s1", "restock", 2);   // DEMO on both Macs here
    await a.sync();
    const full = f.files.get("mac-aaaaaaaaaa.changes")!;
    f.files.set("mac-aaaaaaaaaa.changes", full.slice(0, full.length - 30) + "\nnot json\n" + JSON.stringify({ hello: 1 }) + "\n");
    const b = await Door.open({ backend: new MemoryBackend(), seed: demoSeedChanges, transport: new FolderTransport(f.io("mac-bbbbbbbbbb.changes"), "mac-bbbbbbbbbb.changes", now), device: "mac-bbbbbbbbbb", now });
    await b.sync();
    expect(b.get("line", "demo-s1")!.qty).not.toBe(a.get("line", "demo-s1")!.qty);   // the last change isn't there yet
    f.files.set("mac-aaaaaaaaaa.changes", full);
    await b.sync();
    expect(b.get("line", "demo-s1")!.qty).toBe(a.get("line", "demo-s1")!.qty);
  });
  it("passwords stay on each computer: a joining Mac sets up as an existing Manage person with its own password", async () => {
    const f = folder();
    const a = await Door.open({ backend: new MemoryBackend(), device: "mac-aaaaaaaaaa", now });
    const accA = new Accounts(a);
    const danny = (await accA.setUp({ name: "Danny Example", job: "Pilot", office: "Management" }, "danny-pass-123", "danny-pass-123")).id;
    const drLP = await accA.addPerson(accA.person(danny)!, { name: "Dr L. Example", job: "Doctor", level: "Manage" });
    await a.setTransport(new FolderTransport(f.io("mac-aaaaaaaaaa.changes"), "mac-aaaaaaaaaa.changes", now));
    expect([...f.files.values()].join("")).not.toMatch(/danny-pass-123|"cred|hash/i);
    const b = await Door.open({ backend: new MemoryBackend(), transport: new FolderTransport(f.io("mac-bbbbbbbbbb.changes"), "mac-bbbbbbbbbb.changes", now), device: "mac-bbbbbbbbbb", now });
    await b.sync();
    const accB = new Accounts(b);
    expect(accB.needsSetUp()).toBe(true);                                             // no password on this Mac yet
    await accB.setUp({ personId: drLP.id }, "drL-pass-123", "drL-pass-123");
    expect((await accB.signIn(drLP.id, "drL-pass-123")).ok).toBe(true);
    expect((await accB.signIn(danny, "danny-pass-123")).ok).toBe(false);              // Danny's password is only on his Mac
  });
});

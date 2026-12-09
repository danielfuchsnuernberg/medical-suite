// MD5 Medical Library, hostile round 1 (Stage 8): attacks on the store door (one computer, double clicks, races) and on two
// real-side computers that were apart. Made-up DEMO names only. Each test states the CORRECT behaviour.
import { describe, it, expect } from "vitest";
import { Door, MemoryBackend, Accounts, FakeServer, LibraryStore } from "../src";
import { demoSeedChanges, childFolders, type StoredRecord } from "@md/core";
import { makeWorld } from "./hostile8-rules-lib";

let clock = Date.UTC(2026, 11, 9, 1, 0);
const now = () => (clock += 1000);
const HASH = (c: string) => c.repeat(64);
const file = (c: string, o: any = {}) => ({ folderId: "", name: "Snake bite protocol " + c, hash: HASH(c), size: 1000, ext: "pdf", mime: "application/pdf", ...o });

async function demo() {
  const server = new FakeServer(); server.receive(demoSeedChanges());
  const door = await Door.open({ backend: new MemoryBackend(), transport: server.connect(), seed: demoSeedChanges, now });
  const lib = new LibraryStore(door), acc = new Accounts(door);
  const who = (id: string) => acc.person(id)!;
  return { door, lib, acc, anna: () => who("demo-p1"), ben: () => who("demo-p2"), cara: () => who("demo-p3"), dina: () => who("demo-p4") };
}
const activeNamed = (lib: LibraryStore, folderId: string, name: string) => lib.items().filter(i => i.state === "Active" && String(i.folderId ?? "") === folderId && String(i.name).toLowerCase() === name.toLowerCase());
/** Every active folder can be reached by opening folders from the top of the Library (what the screen does). */
function unreachable(folders: any[]): string[] {
  const seen = new Set<string>(); const walk = (id: string) => { for (const f of childFolders(folders, id)) if (!seen.has(f.id)) { seen.add(f.id); walk(f.id); } };
  walk("");
  return folders.filter(f => f.state === "Active" && !seen.has(f.id)).map(f => String(f.name));
}

describe("ATTACK: double clicks and two actions at once on one computer", () => {
  it("two files renamed to the same name at once: one is refused (never two files with one name in a folder)", async () => {
    const d = await demo();
    const a = await d.lib.addFile(d.anna(), file("a")), b = await d.lib.addFile(d.anna(), file("b"));
    await Promise.allSettled([d.lib.rename(d.anna(), a, "Antivenom"), d.lib.rename(d.anna(), b, "Antivenom")]);
    expect(activeNamed(d.lib, "", "Antivenom")).toHaveLength(1);
  });
  it("two files of the same name moved into one folder at once: one is refused", async () => {
    const d = await demo();
    const f1 = await d.lib.newFolder(d.anna(), "", "Old"), f2 = await d.lib.newFolder(d.anna(), "", "Older"), to = await d.lib.newFolder(d.anna(), "", "Current");
    const a = await d.lib.addFile(d.anna(), file("a", { folderId: f1, name: "Burns" })), b = await d.lib.addFile(d.anna(), file("b", { folderId: f2, name: "Burns" }));
    await Promise.allSettled([d.lib.move(d.anna(), a, to), d.lib.move(d.anna(), b, to)]);
    expect(activeNamed(d.lib, to, "Burns")).toHaveLength(1);
  });
  it("two files pinned at once keep the order they were pinned in (each its own place on the shelf)", async () => {
    const d = await demo();
    const a = await d.lib.addFile(d.anna(), file("a")), b = await d.lib.addFile(d.anna(), file("b"));
    await Promise.all([d.lib.pin(d.ben(), a, true), d.lib.pin(d.ben(), b, true)]);
    const orders = d.lib.items().filter(i => i.pinned).map(i => i.pinOrder);
    expect(new Set(orders).size).toBe(2);
  });
  it("bringing back an archived file whose name a newer file now has: never two files with one name in a folder", async () => {
    const d = await demo();
    const old = await d.lib.addFile(d.anna(), file("a", { name: "Malaria" }));
    await d.lib.archive(d.anna(), old);
    await d.lib.addFile(d.anna(), file("b", { name: "Malaria" }));
    await d.lib.restore(d.ben(), old).catch(() => {});
    expect(activeNamed(d.lib, "", "Malaria")).toHaveLength(1);
  });
  it("HOLDS: double click on Add file, New folder, Star; a name differing only in case or spaces (5)", async () => {
    const d = await demo();
    await Promise.allSettled([d.lib.addFile(d.anna(), file("a")), d.lib.addFile(d.anna(), file("a"))]);
    expect(d.lib.items()).toHaveLength(1);
    await Promise.allSettled([d.lib.newFolder(d.anna(), "", "Forms"), d.lib.newFolder(d.anna(), "", "Forms")]);
    expect(d.lib.folders()).toHaveLength(1);
    const id = d.lib.items()[0].id;
    await Promise.all([d.lib.star(d.anna(), id, true), d.lib.star(d.anna(), id, true)]);
    expect(d.door.records("libstar").filter(s => s.state === "Active")).toHaveLength(1);
    await expect(d.lib.addFile(d.anna(), file("b", { name: "  snake BITE protocol a " }))).rejects.toThrow(/already a file/);
    await expect(d.lib.newFolder(d.anna(), "", "forms")).rejects.toThrow(/already a folder/);
  });
});

describe("ATTACK: rights while working", () => {
  it("HOLDS: a person lowered to View, or archived, mid-work is refused at once (3)", async () => {
    const d = await demo();
    const id = await d.lib.addFile(d.dina(), file("a"));
    await d.acc.setLevel(d.cara(), "demo-p4", "View");
    await expect(d.lib.rename(d.dina(), id, "Mine")).rejects.toThrow(/View level/);
    await expect(d.lib.addFile(d.dina(), file("b"))).rejects.toThrow(/View level/);
    await expect(d.lib.star(d.dina(), id, true)).resolves.toBeUndefined();   // looking (and one's own star) stays
  });
  it("HOLDS: an edition of another file can't be brought back into this one; delete for good keeps files others use (4)", async () => {
    const d = await demo();
    const a = await d.lib.addFile(d.anna(), file("a")), b = await d.lib.addFile(d.anna(), file("b"));
    await expect(d.lib.bringBack(d.ben(), a, d.lib.editions(b)[0].id)).rejects.toThrow(/isn't there/);
    // the same file as the PDF copy of another file, and as an archived file's edition
    const c = await d.lib.addFile(d.anna(), file("c", { name: "Uses a's file as its PDF copy", ext: "docx", pdfHash: HASH("a") }));
    const e = await d.lib.addFile(d.anna(), file("e", { name: "Archived copy", hash: HASH("b") }));
    await d.lib.archive(d.anna(), e);
    expect(await d.lib.deleteMistake(d.ben(), a)).toEqual([]);
    expect(await d.lib.deleteMistake(d.ben(), b)).toEqual([]);
    expect(d.lib.items().map(i => i.id).sort()).toEqual([c, e].sort());
  });
});

// ─────────────────────────────────────────────────────────────────────────────
async function twoMacs() {
  const W = makeWorld(Date.UTC(2026, 11, 9, 8, 0));
  const A = await W.mac("a", 0), B = await W.mac("b", 0);
  const danny = (await A.acc.setUp({ name: "Danny Example", job: "Pilot", office: "Management" }, "danny-pass-123", "danny-pass-123")).id;
  const boss = (await A.acc.addPerson(A.P(danny), { name: "Dr Boss Example", job: "Doctor", level: "Manage" })).id;
  const wen = (await A.acc.addPerson(A.P(danny), { name: "Wen Nurse", job: "Nurse", level: "Work" })).id;
  await W.sync();
  return { W, A, B, LA: new LibraryStore(A.d), LB: new LibraryStore(B.d), boss, wen };
}
describe("ATTACK: two real computers that were apart", () => {
  it("a folder archived on one Mac while the other Mac (offline) made a folder inside it: no folder is lost from view", async () => {
    const { W, A, B, LA, LB, boss, wen } = await twoMacs();
    const f = await LA.newFolder(A.P(boss), "", "Old forms");
    await W.sync();
    // B goes offline: the nurse files new protocols in a folder inside "Old forms"
    const B2 = { d: B.d };
    W.tick(60_000);
    await LA.archiveFolder(A.P(boss), f);                   // on A, "Old forms" is empty: archived
    W.tick(60_000);
    const s = await LB.newFolder(B.P(wen), f, "Neonates");  // made later on B, which hadn't heard yet
    await LB.addFile(B.P(wen), file("d", { folderId: s, name: "Neonatal resuscitation" }));
    await W.sync();
    for (const [name, m, L] of [["A", A, LA], ["B", B2, LB]] as const) {
      expect(unreachable(L.folders()), name).toEqual([]);
      expect(m.d.refused().map(r => r.why), name).toEqual([]);
    }
  });
  it("HOLDS: a file with its edition and PDF copy arrives whole on the other Mac, nothing refused (4)", async () => {
    const { W, A, B, LA, LB, wen } = await twoMacs();
    const id = await LA.addFile(A.P(wen), file("a", { ext: "docx", pdfHash: HASH("e"), textHash: HASH("f") }));
    await W.sync();
    expect(LB.items().map(i => i.id)).toEqual([id]);
    const ed = LB.editions(id)[0];
    expect(LB.extra(ed.id)).toEqual({ pdfHash: HASH("e"), textHash: HASH("f") });
    expect(A.d.refused()).toEqual([]);
    expect(B.d.refused()).toEqual([]);
  });
  it("HOLDS: a changed program on the other Mac can't pin, delete or rewrite an edition through the shared folder (3)", async () => {
    const { W, A, B, LA, wen } = await twoMacs();
    const id = await LA.addFile(A.P(wen), file("a"));
    await W.sync();
    await expect(B.d.apply({ recordType: "libitem", recordId: id, op: "set", data: { pinned: true, pinOrder: 1 }, by: wen }, { mustKeep: true })).rejects.toThrow(/manager pins/);
    await expect(B.d.apply({ recordType: "libitem", recordId: id, op: "delete", data: {}, by: wen }, { mustKeep: true })).rejects.toThrow(/manager deletes/);
    const ed = LA.editions(id)[0].id;
    await expect(B.d.apply({ recordType: "libedition", recordId: ed, op: "set", data: { hash: HASH("9") }, by: wen }, { mustKeep: true })).rejects.toThrow(/frozen|never changes/);
  });
});

export type { StoredRecord };

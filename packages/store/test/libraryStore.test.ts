// MD5 Medical Library (F20): the store door, on the DEMO side and on the real side (where every computer checks again).
import { describe, it, expect } from "vitest";
import { Door, MemoryBackend, Accounts, FakeServer, LibraryStore, buildLog } from "../src";
import { demoSeedChanges } from "@md/core";

let clock = Date.UTC(2026, 11, 9, 1, 0);
const now = () => (clock += 1000);
const HASH = (c: string) => c.repeat(64);
const file = (c: string, o: any = {}) => ({ folderId: "", name: "Snake bite protocol " + c, hash: HASH(c), size: 1000, ext: "pdf", mime: "application/pdf", ...o });

async function demo() {
  const server = new FakeServer(); server.receive(demoSeedChanges());
  const door = await Door.open({ backend: new MemoryBackend(), transport: server.connect(), seed: demoSeedChanges, now });
  const lib = new LibraryStore(door), acc = new Accounts(door);
  const who = (id: string) => acc.person(id)!;
  return { door, server, lib, acc, anna: () => who("demo-p1"), ben: () => who("demo-p2"), cara: () => who("demo-p3"), dina: () => who("demo-p4") };
}

describe("F20 adding and changing", () => {
  it("a new file has an owner, edition 1, a check-by 3 years out, source and licence", async () => {
    const d = await demo();
    const id = await d.lib.addFile(d.anna(), file("a", { source: "WHO · free with credit", licence: "CC BY-NC-SA" }));
    const i = d.lib.items().find(x => x.id === id)!;
    expect([i.ownerId, i.checkBy, i.source, i.licence, i.state]).toEqual(["demo-p1", "2029-12-09", "WHO · free with credit", "CC BY-NC-SA", "Active"]);
    expect(d.lib.editions(id).map(e => [e.n, e.by])).toEqual([[1, "demo-p1"]]);
  });
  it("patient names, double names, bad links and unknown kinds are refused; nothing is half saved", async () => {
    const d = await demo();
    await expect(d.lib.addFile(d.anna(), file("a", { name: "J. Doe wound day 3" }))).rejects.toThrow("Patient files go to Patient Archive.");
    await expect(d.lib.addFile(d.anna(), file("a", { ext: "exe" }))).rejects.toThrow(/doesn't take/);
    await expect(d.lib.addLink(d.anna(), { folderId: "", name: "Bad", url: "http://x.org" })).rejects.toThrow(/https/);
    expect(d.lib.items()).toHaveLength(0);
    await d.lib.addFile(d.anna(), file("a"));
    await expect(d.lib.addFile(d.anna(), file("a"))).rejects.toThrow(/already a file/);
  });
  it("F20.9: Work changes own only; Management office only looks; View level only looks; Manage anyone's", async () => {
    const d = await demo();
    const id = await d.lib.addFile(d.anna(), file("a"));
    await expect(d.lib.rename(d.dina(), id, "Other")).rejects.toThrow(/owner or a manager/i);
    await expect(d.lib.archive(d.dina(), id)).rejects.toThrow(/owner or a manager/i);
    await expect(d.lib.addFile(d.cara(), file("b"))).rejects.toThrow(/Management office/);
    await d.lib.star(d.cara(), id, true);                       // looking includes one's own stars
    expect(d.lib.stars("demo-p3")).toEqual([id]);
    await d.acc.setLevel(d.cara(), "demo-p4", "View");
    await expect(d.lib.newFolder(d.dina(), "", "X")).rejects.toThrow(/View level/);
    await d.lib.rename(d.ben(), id, "Snake bite");
    await expect(d.lib.pin(d.anna(), id, true)).rejects.toThrow(/manager pins/i);
    await d.lib.pin(d.ben(), id, true);
    expect(d.lib.items()[0].pinned).toBe(true);
  });
  it("folders inside folders; only an empty one is archived; never into itself", async () => {
    const d = await demo();
    const a = await d.lib.newFolder(d.anna(), "", "Protocols"), b = await d.lib.newFolder(d.anna(), a, "Neonates");
    await d.lib.addFile(d.anna(), file("a", { folderId: b }));
    await expect(d.lib.archiveFolder(d.anna(), a)).rejects.toThrow(/empty folder/);
    await expect(d.lib.newFolder(d.anna(), "", "protocols")).rejects.toThrow(/already a folder/);
  });
});

describe("F20.6 editions", () => {
  it("a new edition replaces the file; old ones are kept; check date moves on; bringing back adds, never overwrites", async () => {
    const d = await demo();
    const id = await d.lib.addFile(d.anna(), file("a", { checkBy: "2026-12-01" }));
    await d.lib.newEdition(d.anna(), id, { hash: HASH("b"), size: 5, ext: "pdf", mime: "application/pdf", note: "Doses updated" });
    expect(d.lib.items()).toHaveLength(1);
    expect(d.lib.items()[0].checkBy).toBe("2029-12-09");
    const first = d.lib.editions(id)[0];
    await d.lib.bringBack(d.ben(), id, first.id);
    expect(d.lib.editions(id).map(e => [e.n, e.hash[0], e.note])).toEqual([[1, "a", "First edition"], [2, "b", "Doses updated"], [3, "a", "Edition 1 brought back"]]);
  });
  it("two new editions made offline at once: both kept, newest current, one file", async () => {
    const server = new FakeServer(); server.receive(demoSeedChanges());
    const mk = async () => { const c = server.connect(); const door = await Door.open({ backend: new MemoryBackend(), transport: c, seed: demoSeedChanges, now }); return { door, lib: new LibraryStore(door), acc: new Accounts(door), c }; };
    const A = await mk(), B = await mk();
    const id = await A.lib.addFile(A.acc.person("demo-p1")!, file("a"));
    await A.door.sync(); await B.door.sync();
    await A.lib.newEdition(A.acc.person("demo-p1")!, id, { hash: HASH("b"), size: 1, ext: "pdf", mime: "", note: "A" });
    await B.lib.newEdition(B.acc.person("demo-p2")!, id, { hash: HASH("c"), size: 1, ext: "pdf", mime: "", note: "B" });
    await A.door.sync(); await B.door.sync(); await A.door.sync();
    for (const x of [A, B]) {
      expect(x.lib.items()).toHaveLength(1);
      expect(x.lib.editions(id).map(e => e.note)).toEqual(["First edition", "A", "B"]);
    }
  });
});

describe("F20.10 archive and delete for good", () => {
  it("archive, bring back by a manager only; delete only a manager within 24 h, logged with the name", async () => {
    const d = await demo();
    const id = await d.lib.addFile(d.anna(), file("a"));
    await d.lib.archive(d.anna(), id);
    expect(d.lib.items()[0].state).toBe("Archived");
    await expect(d.lib.restore(d.anna(), id)).rejects.toThrow(/manager brings/i);
    await d.lib.restore(d.ben(), id);
    await expect(d.lib.deleteMistake(d.anna(), id)).rejects.toThrow(/manager deletes/i);
    const gone = await d.lib.deleteMistake(d.ben(), id);
    expect(gone).toEqual([HASH("a")]);
    expect(d.lib.items()).toHaveLength(0);
    const line = buildLog(d.door.messages()).find(e => e.recordType === "libitem" && e.op === "delete")!;
    expect([line.area, line.was?.name, line.by]).toEqual(["Library", "Snake bite protocol a", "demo-p2"]);
  });
  it("older than 24 h can only be archived; a file shared by two entries is not purged", async () => {
    const d = await demo();
    const a = await d.lib.addFile(d.anna(), file("a"));
    const b = await d.lib.addFile(d.anna(), file("a", { name: "Copy" }));
    expect(await d.lib.deleteMistake(d.ben(), b)).toEqual([]);
    clock += 25 * 3600 * 1000;
    await expect(d.lib.deleteMistake(d.ben(), a)).rejects.toThrow(/last 24 hours/);
  });
});

describe("the real side: every computer checks arriving Library changes itself", () => {
  const person = (id: string, name: string, level: string, office = "Medics") => ({ recordType: "person", recordId: id, op: "create" as const, data: { name, level, office }, by: "boss" });
  it("keeps allowed ones and refuses the others, with the reason", async () => {
    const server = new FakeServer();
    const door = await Door.open({ backend: new MemoryBackend(), transport: server.connect(), seed: null, now, real: true, device: "mac-aaaaaaaaaa" });
    await door.apply({ recordType: "person", recordId: "boss", op: "create", data: { name: "Boss", level: "Manage", office: "Medics" }, by: "setup" });
    await door.apply(person("w", "Wendy", "Work"));
    await door.apply(person("p", "Pete", "Manage", "Pilots"));
    const lib = new LibraryStore(door);
    const w = door.get("person", "w")!, p = door.get("person", "p")!;
    const id = await lib.addFile(w, file("a"));
    await expect(lib.addFile(p, file("b"))).rejects.toThrow(/medics and Management/);
    // a changed program on another computer writes without asking the store
    await expect(door.apply({ recordType: "libitem", recordId: id, op: "set", data: { pinned: true }, by: "w" }, { mustKeep: true })).rejects.toThrow(/only a manager pins/);
    await expect(door.apply({ recordType: "libitem", recordId: id, op: "set", data: { anything: 1 }, by: "boss" }, { mustKeep: true })).rejects.toThrow(/isn't part of a Library record/);
    const ed = lib.editions(id)[0].id;
    await expect(door.apply({ recordType: "libedition", recordId: ed, op: "set", data: { hash: HASH("f") }, by: "boss" }, { mustKeep: true })).rejects.toThrow(/frozen|never changes/);
    await expect(door.apply({ recordType: "libstar", op: "create", data: { personId: "boss", itemId: id }, by: "w" }, { mustKeep: true })).rejects.toThrow(/own/);
    await lib.pin(door.get("person", "boss")!, id, true);
    expect(door.get("libitem", id)!.pinned).toBe(true);
    expect(door.refused()).toHaveLength(0);
  });
});

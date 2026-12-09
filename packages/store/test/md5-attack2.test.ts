// MD5 Medical Library, hostile round 2 (Stage 8): delete for good (B463) against the way the real side works records out
// again when older changes arrive late; restore renaming and Move-or-rename (B456). Made-up names only.
import { describe, it, expect } from "vitest";
import { Door, MemoryBackend, FakeServer, Accounts, LibraryStore } from "../src";
import { demoSeedChanges, deletedHashes } from "@md/core";
import { makeWorld } from "./hostile8-rules-lib";

const HASH = (c: string) => c.repeat(64);
const file = (c: string, o: any = {}) => ({ folderId: "", name: "Protocol " + c, hash: HASH(c), size: 1000, ext: "pdf", mime: "application/pdf", ...o });

async function twoMacs() {
  const W = makeWorld(Date.UTC(2026, 11, 9, 8, 0));
  const A = await W.mac("a", 0), B = await W.mac("b", 0);
  const danny = (await A.acc.setUp({ name: "Danny Example", job: "Pilot", office: "Management" }, "danny-pass-123", "danny-pass-123")).id;
  const boss = (await A.acc.addPerson(A.P(danny), { name: "Dr Boss Example", job: "Doctor", level: "Manage" })).id;
  const wen = (await A.acc.addPerson(A.P(danny), { name: "Wen Nurse", job: "Nurse", level: "Work" })).id;
  await W.sync();
  return { W, A, B, LA: new LibraryStore(A.d), LB: new LibraryStore(B.d), danny, boss, wen };
}

describe("ATTACK on B463: a delete for good that the records later take back", () => {
  it("a manager lowered on the other Mac (earlier, while apart) deletes for good: the entry comes back, so its file must not be gone", async () => {
    const { W, A, B, LA, LB, danny, boss, wen } = await twoMacs();
    const id = await LA.addFile(A.P(wen), file("a", { name: "Snake bite protocol" }));
    await W.sync();
    // apart: on A, Management lowers Dr Boss to Work; a little later on B (not told yet) Dr Boss deletes the file for good
    W.tick(60_000);
    await A.acc.setLevel(A.P(danny), boss, "Work");
    W.tick(60_000);
    const purged = await LB.deleteMistake(B.P(boss), id);   // nothing is removed now: the shelf waits 3 days (B464)
    const forgotten = deletedHashes(LA.items(), LA.allEditions(), LA.extras());   // nothing yet on A
    expect(purged).toEqual([HASH("a")]);
    expect(forgotten).toEqual([]);
    await W.sync();
    // the late lowering makes the delete count as made by a Work nurse: refused, the entry is back on both Macs
    for (const [name, L] of [["A", LA], ["B", LB]] as const) {
      // the entry is back, so its file is no longer on the list of files to wipe: the 3 days never run out
      const back = L.items().some(i => i.id === id);
      expect({ name, back, toWipe: deletedHashes(L.items(), L.allEditions(), L.extras()) }).toEqual({ name, back: true, toWipe: [] });
    }
  });
  it("HOLDS: an ordinary delete for good reaches the other Mac, which then names the same file to remove (2)", async () => {
    const { W, A, B, LA, LB, boss, wen } = await twoMacs();
    const keep = await LA.addFile(A.P(wen), file("b", { name: "Keeps its own file" }));
    const id = await LA.addFile(A.P(wen), file("a", { name: "Added by mistake" }));
    await W.sync();
    expect(await LB.deleteMistake(B.P(boss), id)).toEqual([HASH("a")]);
    await W.sync();
    expect(deletedHashes(LA.items(), LA.allEditions(), LA.extras())).toEqual([HASH("a")]);
    expect(LA.items().map(i => i.id)).toEqual([keep]);
  });
});

let clock = Date.UTC(2026, 11, 9, 1, 0);
const now = () => (clock += 1000);
async function demo() {
  const server = new FakeServer(); server.receive(demoSeedChanges());
  const door = await Door.open({ backend: new MemoryBackend(), transport: server.connect(), seed: demoSeedChanges, now });
  const lib = new LibraryStore(door), acc = new Accounts(door);
  return { door, lib, anna: () => acc.person("demo-p1")!, ben: () => acc.person("demo-p2")!, cara: () => acc.person("demo-p3")! };
}
describe("ATTACK on B456: bringing back and Move or rename", () => {
  it("HOLDS: bringing back twice over a taken name gives (2), then (3); a 120-letter name stays 120 letters (3)", async () => {
    const d = await demo();
    const long = "L".repeat(120);
    const ids = [];
    for (let k = 0; k < 3; k++) { const id = await d.lib.addFile(d.anna(), file(String(k + 1), { name: "Malaria" })); await d.lib.archive(d.anna(), id); ids.push(id); }
    await d.lib.addFile(d.anna(), file("4", { name: "Malaria" }));
    expect(await d.lib.restore(d.ben(), ids[0])).toBe("Malaria (2)");
    expect(await d.lib.restore(d.ben(), ids[1])).toBe("Malaria (3)");
    const l = await d.lib.addFile(d.anna(), file("5", { name: long })); await d.lib.archive(d.anna(), l);
    await d.lib.addFile(d.anna(), file("6", { name: long }));
    expect((await d.lib.restore(d.ben(), l)).length).toBe(120);
  });
  it("HOLDS: Move or rename is all or nothing, and checks the name where the file goes (3)", async () => {
    const d = await demo();
    const a = await d.lib.newFolder(d.anna(), "", "Old"), b = await d.lib.newFolder(d.anna(), "", "New");
    const x = await d.lib.addFile(d.anna(), file("1", { folderId: a, name: "Burns (old)" }));
    await d.lib.addFile(d.anna(), file("2", { folderId: a, name: "Burns" }));
    await d.lib.moveRename(d.anna(), x, "Burns", b);                       // the name is taken only in the folder it leaves
    expect(d.lib.items().find(i => i.id === x)).toMatchObject({ name: "Burns", folderId: b });
    const y = await d.lib.addFile(d.anna(), file("3", { folderId: a, name: "Fluids" }));
    await expect(d.lib.moveRename(d.anna(), y, "Burns", b)).rejects.toThrow(/already a file/);
    expect(d.lib.items().find(i => i.id === y)).toMatchObject({ name: "Fluids", folderId: a });
  });
});

// MD5 Medical Library, hostile round 4 (Stage 8): who sees Library lines in Activity, rights changing while a box is open,
// check-by dates, stars and pins, and names in many languages through the store. DEMO side, made-up people and files.
// Each test states the CORRECT behaviour.
import { describe, it, expect } from "vitest";
import React from "react";
import { Door, MemoryBackend, FakeServer, Accounts, LibraryStore } from "../src";
import { demoSeedChanges } from "@md/core";

const HASH = (c: string) => c.repeat(64);
const file = (c: string, o: any = {}) => ({ folderId: "", name: "Protocol " + c, hash: HASH(c), size: 1000, ext: "pdf", mime: "application/pdf", ...o });
let clock = Date.UTC(2026, 11, 9, 1, 0);
const now = () => (clock += 1000);
async function demo() {
  const server = new FakeServer(); server.receive(demoSeedChanges());
  const door = await Door.open({ backend: new MemoryBackend(), transport: server.connect(), seed: demoSeedChanges, now });
  const lib = new LibraryStore(door), acc = new Accounts(door);
  return { door, lib, acc, anna: () => acc.person("demo-p1")!, ben: () => acc.person("demo-p2")!, cara: () => acc.person("demo-p3")! };
}
const settle = async (p: Promise<unknown>) => p.then(v => ({ ok: true, v }), e => ({ ok: false, why: String(e?.message ?? e) }));

describe("ATTACK: Activity for people who don't see the Library (F20.9: “Dispatch, pilots, engineering and ground crew don't see the Library”)", () => {
  it("a pilot signed in to the Medical Suite sees no Library lines in Activity (no file names, folders or web addresses)", async () => {
    const d = await demo();
    const pete = await d.acc.addPerson(d.cara(), { name: "Pete Pilot", job: "Pilot", level: "Work", office: "Pilots" });
    const folder = await d.lib.newFolder(d.anna(), "", "Snake bites");
    await d.lib.addFile(d.anna(), file("1", { folderId: folder, name: "Antivenom dosing" }));
    await d.lib.addLink(d.anna(), { folderId: folder, name: "Antivenom guide (web)", url: "https://example.org/antivenom" } as any);
    (globalThis as any).React = React;
    const { privateView } = await import("../../../apps/desktop/src/screens/Activity.jsx");
    const seen = privateView(d.door.log(), d.acc.person(pete.id), []).filter((e: any) => String(e.recordType).startsWith("lib"));
    expect(seen.map((e: any) => `${e.recordType} ${e.op}`)).toEqual([]);
  });
  it("HOLDS: a nurse and the Management office do see them (2)", async () => {
    const d = await demo();
    await d.lib.addFile(d.anna(), file("1", { name: "Antivenom dosing" }));
    const { privateView } = await import("../../../apps/desktop/src/screens/Activity.jsx");
    for (const who of [d.anna(), d.cara()]) expect(privateView(d.door.log(), who, []).some((e: any) => e.recordType === "libitem")).toBe(true);
  });
});

describe("ATTACK: rights changing while a box is open", () => {
  it("HOLDS: a nurse lowered to View (or archived) after opening Move, Archive, Check date or New edition can't save any of them (5)", async () => {
    const d = await demo();
    const id = await d.lib.addFile(d.anna(), file("1", { name: "Burns" }));
    const stale = d.anna();                                      // the person as the open box knows her
    await d.acc.setLevel(d.ben(), "demo-p1", "View");
    const tries = [
      d.lib.moveRename(stale, id, "Burns 2", ""), d.lib.archive(stale, id), d.lib.setCheckBy(stale, id, "2030-01-01"),
      d.lib.newEdition(stale, id, { hash: HASH("2"), size: 10, ext: "pdf", mime: "", note: "x" }), d.lib.addFile(stale, file("3")),
    ];
    const r = await Promise.all(tries.map(settle));
    expect(r.filter(x => x.ok)).toEqual([]);
  });
  it("HOLDS: a manager lowered to Work after opening “Delete for good” can't delete (1)", async () => {
    const d = await demo();
    const id = await d.lib.addFile(d.anna(), file("1", { name: "Added by mistake" }));
    const stale = d.ben();
    await d.acc.setLevel(d.cara(), "demo-p2", "Work");
    expect((await settle(d.lib.deleteMistake(stale, id))).ok).toBe(false);
    expect(d.lib.items().some(i => i.id === id)).toBe(true);
  });
});

describe("ATTACK: check-by dates, stars and pins", () => {
  it("HOLDS: check-by takes a real date or none, never 30 February, a time or words (5)", async () => {
    const d = await demo();
    const id = await d.lib.addFile(d.anna(), file("1"));
    const r: Record<string, boolean> = {};
    for (const v of ["", "2028-02-29", "2027-02-29", "2026-02-30", "2027-01-01T00:00", "soon"]) r[v || "none"] = (await settle(d.lib.setCheckBy(d.anna(), id, v))).ok;
    expect(r).toEqual({ none: true, "2028-02-29": true, "2027-02-29": false, "2026-02-30": false, "2027-01-01T00:00": false, soon: false });
  });
  it("HOLDS: stars are one's own, switched twice stay one; pins keep the order pinned; a nurse can't pin (4)", async () => {
    const d = await demo();
    const a = await d.lib.addFile(d.anna(), file("1", { name: "A" })), b = await d.lib.addFile(d.anna(), file("2", { name: "B" }));
    await Promise.all([d.lib.star(d.anna(), a, true), d.lib.star(d.anna(), a, true)]);
    await d.lib.star(d.anna(), a, false); await d.lib.star(d.anna(), a, true);
    expect(d.lib.stars("demo-p1")).toEqual([a]);
    expect(d.lib.stars("demo-p4")).toEqual([]);
    await d.lib.pin(d.ben(), b, true); await d.lib.pin(d.ben(), a, true);
    expect(d.lib.items().filter(i => i.pinned).sort((x, y) => x.pinOrder - y.pinOrder).map(i => i.id)).toEqual([b, a]);
    expect((await settle(d.lib.pin(d.anna(), a, false))).ok).toBe(false);
  });
});

describe("ATTACK on B474 through the store: names in many languages", () => {
  it("HOLDS: kept exactly as typed (10)", async () => {
    const d = await demo();
    const names = ["Mausgras sik: tritmen", "Évacuation sanitaire – protocole d’urgence", "Mordedura de serpiente: guía", "マラリア治療ガイド 第3版",
      "ការព្យាបាលជំងឺគ្រុនចាញ់", "👩‍⚕️ Nurse handbook", "🇵🇬 PNG protocols", "1️⃣ First steps", "دليل الإسعافات الأولية", "می‌خواهم"];
    for (const [k, n] of names.entries()) await d.lib.addFile(d.anna(), file("0123456789"[k], { name: n }));
    expect(d.lib.items().map(i => i.name).sort()).toEqual(names.map(n => n.normalize("NFC")).sort());
  });
});

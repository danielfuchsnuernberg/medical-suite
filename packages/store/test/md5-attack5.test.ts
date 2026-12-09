// MD5 Medical Library, hostile round 5 (Stage 8): the rights rule of B477 (“Dispatch, pilots, engineering and ground crew
// don't see the Library”) looked for on every other screen that puts records into words, and the PDF copy of someone
// else's file. DEMO side, made-up people and files. Each test states the CORRECT behaviour unless marked SEEN.
import { describe, it, expect } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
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
const SECRET = ["Antivenom dosing", "Snake bites", "example.org/antivenom", "Added by mistake", "Burns v2"];
async function busyLibrary() {
  const d = await demo();
  const folder = await d.lib.newFolder(d.anna(), "", "Snake bites");
  const id = await d.lib.addFile(d.anna(), file("1", { folderId: folder, name: "Antivenom dosing" }));
  await d.lib.addLink(d.anna(), { folderId: folder, name: "Antivenom guide (web)", url: "https://example.org/antivenom" } as any);
  await d.lib.newEdition(d.anna(), id, { hash: HASH("2"), size: 10, ext: "pdf", mime: "", note: "Burns v2" });
  await d.lib.pin(d.ben(), id, true); await d.lib.setCheckBy(d.anna(), id, "2027-01-01");
  const gone = await d.lib.addFile(d.anna(), file("3", { name: "Added by mistake" }));
  await d.lib.deleteMistake(d.ben(), gone);
  const archived = await d.lib.addFile(d.anna(), file("4", { name: "Old burns" })); await d.lib.archive(d.anna(), archived); await d.lib.restore(d.ben(), archived);
  await d.lib.star(d.anna(), id, true);
  return d;
}

describe("ATTACK on the B477 class: Library words on other screens, for people without the Library", () => {
  it("HOLDS: a pilot (and an engineer at Manage level) sees no Library line, area or name in Activity, rendered as the screen draws it (8 kinds of change)", async () => {
    const d = await busyLibrary();
    const pete = await d.acc.addPerson(d.cara(), { name: "Pete Pilot", job: "Pilot", level: "Work", office: "Pilots" });
    const erin = await d.acc.addPerson(d.cara(), { name: "Erin Engineer", job: "Engineer", level: "Manage", office: "Engineering" });
    (globalThis as any).React = React;
    const { default: Activity } = await import("../../../apps/desktop/src/screens/Activity.jsx");
    for (const p of [pete, erin]) {
      const html = renderToStaticMarkup(React.createElement(Activity, { door: d.door, tick: 0, timeZone: "Pacific/Port_Moresby", dateStyle: "long", me: d.acc.person(p.id), register: null }));
      expect({ who: p.name, library: html.includes('data-area="Library"'), names: SECRET.filter(s => html.includes(s)) }).toEqual({ who: p.name, library: false, names: [] });
    }
    const nurse = renderToStaticMarkup(React.createElement(Activity, { door: d.door, tick: 0, timeZone: "Pacific/Port_Moresby", dateStyle: "long", me: d.anna(), register: null }));
    expect(nurse.includes("Antivenom dosing")).toBe(true);
  });
  it("HOLDS: the words used on Home (To check, refused, undone) and in the sharing panel name only the kind of change, never a Library name (4)", async () => {
    const d = await busyLibrary();
    const w = await import("../../../apps/desktop/src/state/words.js");
    const msgs = d.door.messages().filter((m: any) => String(m.recordType).startsWith("lib"));
    const said = [
      ...msgs.map((m: any) => w.changeWords(m.recordType, m.op)),
      ...msgs.map((m: any) => w.toCheckWords(d.door, { messageIds: [m.messageId], recordTypes: [m.recordType] })),
      ...msgs.map((m: any) => w.thingWords(m.recordType)),
    ].join(" | ");
    expect(SECRET.filter(s => said.includes(s))).toEqual([]);
  });
});

describe("SEEN (design, not reported as a bug): a PDF copy for someone else's file", () => {
  it("any Work-level medic may give a Word file the first PDF copy, which then is its preview and print for everyone", async () => {
    const d = await demo();
    const id = await d.lib.addFile(d.ben(), file("5", { name: "Adrenaline doses", ext: "docx", mime: "" }));   // added on Windows: no copy yet
    const ed = d.lib.editions(id)[0];
    await d.lib.addExtra(d.anna(), ed.id, { pdfHash: HASH("6") });                                              // any bytes the nurse's program chose
    expect(d.lib.extra(ed.id).pdfHash).toBe(HASH("6"));
  });
});

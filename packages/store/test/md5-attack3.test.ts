// MD5 Medical Library, hostile round 3 (Stage 8): names and links as people paste them, run through the store on the
// DEMO side (made-up people and files only). Each test states the CORRECT behaviour.
import { describe, it, expect } from "vitest";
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
  return { door, lib, anna: () => acc.person("demo-p1")!, ben: () => acc.person("demo-p2")! };
}
const settle = async (p: Promise<unknown>) => p.then(v => ({ ok: true, v }), e => ({ ok: false, why: String(e?.message ?? e) }));

describe("ATTACK: names pasted from a spreadsheet or a PDF", () => {
  it("a name copied from two spreadsheet cells (“Malaria<tab>protocol”) is cleaned to a space, not refused as “1 to 120 letters”", async () => {
    const d = await demo();
    const r = await settle(d.lib.addFile(d.anna(), file("1", { name: "Malaria\tprotocol" })));
    expect(r).toEqual({ ok: true, v: expect.any(String) });
    expect(d.lib.items().map(i => i.name)).toContain("Malaria protocol");
  });
  it("HOLDS: odd spaces and invisible letters at the ends or inside are cleaned (4)", async () => {
    const d = await demo();
    for (const [k, n] of ["​ Burns​", "﻿Bites", "Fluids ", "  Fractures  "].entries()) await d.lib.addFile(d.anna(), file(String(k + 1), { name: n }));
    expect(d.lib.items().map(i => i.name).sort()).toEqual(["Bites", "Burns", "Fluids", "Fractures"]);
  });
});

describe("ATTACK: names nobody can see", () => {
  // Hangul filler, halfwidth Hangul filler, Hangul choseong filler, braille blank, combining grapheme joiner: letters
  // that are not “format” characters but draw nothing at all
  const BLANKS = ["ㅤ", "ﾠ", "ᅟ", "⠀", "͏"];
  it("a name made only of a letter that draws nothing is refused (it shows as a file with no name)", async () => {
    const d = await demo();
    const out: Record<string, boolean> = {};
    for (const [k, b] of BLANKS.entries()) out["U+" + b.codePointAt(0)!.toString(16).toUpperCase()] = (await settle(d.lib.addFile(d.anna(), file(String(k + 1), { name: b + b })))).ok;
    expect(out).toEqual({ "U+3164": false, "U+FFA0": false, "U+115F": false, "U+2800": false, "U+34F": false });
  });
  it("“Neonates” plus an invisible letter is the same name as “Neonates” in the same folder: two that look alike are never side by side", async () => {
    const d = await demo();
    await d.lib.addFile(d.anna(), file("1", { name: "Neonates" }));
    const r = await settle(d.lib.addFile(d.anna(), file("2", { name: "Neonatesㅤ" })));
    const shown = d.lib.items().filter(i => String(i.name).replace(/[ㅤﾠᅟ⠀͏]/g, "") === "Neonates").length;
    expect({ ok: r.ok, lookAlike: shown }).toEqual({ ok: r.ok, lookAlike: 1 });
  });
});

describe("ATTACK: link addresses", () => {
  it("the address the pane shows is the address that opens: no reversed letters (U+202E) and no look-alike letters in the host", async () => {
    const d = await demo();
    const tries = {
      reversed: "https://example.org/‮gro.ohw",          // shown as “https://example.org/who.org”
      lookAlike: "https://whо.int/malaria",               // Cyrillic “о”: shown as who.int, opens xn--wh-…
    };
    const out: Record<string, string> = {};
    for (const [k, url] of Object.entries(tries)) {
      const r = await settle(d.lib.addLink(d.anna(), { folderId: "", name: "Link " + k, url } as any));
      const it = d.lib.items().find(i => i.name === "Link " + k);
      // correct: refused, or kept as the address that really opens (what the browser is given)
      out[k] = !r.ok ? "refused" : String(it?.url) === new URL(String(it?.url)).href ? "shown as it opens" : "shown differently: " + JSON.stringify(it?.url);
    }
    expect(out).toEqual({ reversed: expect.stringMatching(/refused|shown as it opens/), lookAlike: expect.stringMatching(/refused|shown as it opens/) });
  });
});

describe("ATTACK: bringing back a long name ending in an emoji over a taken name", () => {
  it("the “(2)” never cuts an emoji in half (a broken letter “�” in the name)", async () => {
    const d = await demo();
    const name = "B".repeat(115) + "\u{1F489}";                 // 117 letters as JavaScript counts them, ends in a syringe
    const id = await d.lib.addFile(d.anna(), file("1", { name }));
    await d.lib.archive(d.anna(), id);
    await d.lib.addFile(d.anna(), file("2", { name }));
    const back = await d.lib.restore(d.ben(), id);
    expect(back.isWellFormed()).toBe(true);
  });
});

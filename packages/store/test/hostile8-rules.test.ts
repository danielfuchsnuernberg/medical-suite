// Hostile round 8 (fixer "rules"): the carry note (B330), relaying a removed computer's changes (B337). Invented names only.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { makeWorld, setUpTrial, join, tables, Door, MemoryBackend } from "./hostile8-rules-lib";
import { CARRY_NOTE, isCarryNote } from "../src/incoming";
import { checkBackup, fold } from "../src";

const T = 120_000;
const v143 = () => JSON.parse(readFileSync(new URL("./hostile5-v143.json", import.meta.url), "utf8"));

describe("B330 the old program's window comes only from a carry that happened", () => {
  it("a fresh trial: a forged carry note plus a forged old-form Head naming are both refused (the data wasn't begun by the old program)", async () => {
    const W = makeWorld();
    const A = await W.mac("a", 0);
    const ids = await setUpTrial(A);
    const B = await W.mac("b", 0);
    await A.d.sync(); await join(B, ids.drL, "drL-pass-123"); await W.sync();
    const tForged = W.w.t + 3600_000;
    W.tick(2 * 3600_000);
    const forged = [
      { messageId: "mac-ffffffffff~carry1", app: "MD", device: "mac-ffffffffff", at: W.w.t, by: "system", recordType: "event", recordId: "ev-carry1", op: "create", data: { what: CARRY_NOTE, carriedAt: W.w.t }, seen: {}, format: 1 },
      { messageId: "0ldh0000-aaaa-4bbb-8ccc-000000000009", app: "MD", device: "this-computer", at: tForged, by: ids.danny, recordType: "person", recordId: ids.drM, op: "set", data: { headDoctor: true } },
    ];
    W.files.set("mac-ffffffffff.changes", forged.map(l => JSON.stringify(l)).join("\n") + "\n");
    await W.sync(3);
    for (const d of [A.d, B.d]) {
      expect(d.refused().map(r => r.messageId)).toContain(forged[1].messageId);
      expect(d.records("person").filter(p => p.headDoctor === true).map(p => p.id)).toEqual([ids.drL]);
    }
    expect(tables(A.d)).toBe(tables(B.d));
  }, T);
  it("the carrying Mac writes the carry note once (opened again: no second one); a Mac joining sees it and keeps the old month too", async () => {
    const j = v143();
    const W = makeWorld(Date.UTC(2026, 10, 29, 8, 0));
    const be = new MemoryBackend(); for (const c of j.messages) be.changes.set(c.messageId, structuredClone(c));
    const A = await W.mac("a", 0, { backend: be, noTransport: true });
    const notes = () => A.d.messages().filter(c => isCarryNote(c));
    expect(notes().length).toBe(1);
    expect(A.d.refused()).toEqual([]);
    const lastOld = Math.max(...j.messages.map((c: any) => c.at));
    expect(Number(notes()[0].data.carriedAt)).toBeGreaterThan(lastOld);
    const again = await Door.open({ backend: be, device: A.dev, now: () => (W.w.t += 7), real: true });
    expect(again.messages().filter(c => isCarryNote(c)).length).toBe(1);
    // a store that already read a shared folder writes none for old lines that came from there
    const be2 = new MemoryBackend(); for (const c of j.messages) be2.changes.set(c.messageId, structuredClone(c)); be2.meta.lastSyncAt = W.w.t;
    const other = await Door.open({ backend: be2, device: "mac-bbbbbbbbbb", now: () => (W.w.t += 7), real: true });
    expect(other.messages().filter(c => isCarryNote(c)).length).toBe(0);
    // A shares; B joins and holds the same, nothing of the old month refused
    const files = W.files;
    await A.d.setTransport(W.folderTransport(A.dev, 0), { all: true });
    const B = await W.mac("b", 0);
    await B.d.sync(); await B.d.sync();
    expect(files.has(A.dev + ".changes")).toBe(true);
    const old = new Set(j.messages.map((c: any) => c.messageId));
    expect(B.d.refused().filter(r => old.has(r.messageId))).toEqual([]);
    expect(tables(B.d)).toBe(tables(A.d));
  }, T);
});

describe("B337 a computer's file removed from the folder: its changes are passed on, and Settings can name it", () => {
  it("C dispenses, retires, its file is tidied away; a Mac set up afterwards gets the same stock; missingFiles names C's file", async () => {
    const W = makeWorld();
    const A = await W.mac("a", 0);
    const ids = await setUpTrial(A);
    const B = await W.mac("b", 0);
    await A.d.sync(); await join(B, ids.drL, "drL-pass-123"); await W.sync();
    const C = await W.mac("c", 0);
    await join(C, ids.danny, "danny-pass-8"); await W.sync();
    await C.inv.adjust(C.P(ids.anna), ids.gauze, "dispense", 7); await W.sync();
    expect([A, B, C].map(m => m.d.get("line", ids.gauze)!.qty)).toEqual([33, 33, 33]);
    // C retired; its file removed from the folder
    W.macs.splice(W.macs.indexOf(C), 1); W.files.delete(C.dev + ".changes");
    await W.sync(3);
    expect(A.d.missingFiles()).toEqual([expect.objectContaining({ device: C.dev, file: C.dev + ".changes" })]);
    expect(A.d.missingFiles()[0].changes).toBeGreaterThan(0);
    const D = await W.mac("d", 0);
    await join(D, ids.danny, "danny-pass-9"); await W.sync(3);
    expect(D.d.get("line", ids.gauze)!.qty).toBe(33);
    expect(D.d.refused()).toEqual([]);
    expect(tables(D.d)).toBe(tables(A.d));
  }, T);
});

describe("B330 data begun by the old program, but no carry note anywhere", () => {
  it("no old rules at all: the old month's own-profession line is refused; with a carry note after it, kept", () => {
    const j = v143();
    const self = j.messages.find((c: any) => c.recordType === "person" && c.op === "set" && c.recordId === c.by && "profession" in c.data);
    expect(self).toBeTruthy();
    const none = fold(j.messages, undefined, { rules: true });
    expect(none.refused.map(r => r.change.messageId)).toContain(self.messageId);
    const lastOld = Math.max(...j.messages.map((c: any) => c.at));
    const note = { messageId: "mac-aaaaaaaaaa~carry", app: "MD", device: "mac-aaaaaaaaaa", at: lastOld + 10, by: "system", recordType: "event", recordId: "ev-carry", op: "create", data: { what: CARRY_NOTE, carriedAt: lastOld + 1 }, seen: {}, format: 1 };
    expect(fold([...j.messages, note], undefined, { rules: true }).refused).toEqual([]);
  });
});

describe("B336, B340 a Mac put back from its own backup takes its own changes back only from its own file", () => {
  it("a forged restore claiming B, in another file, while B takes its changes back: held for acceptance on B as on A, never applied", async () => {
    const W = makeWorld();
    const A = await W.mac("a", 0);
    const ids = await setUpTrial(A);
    const B = await W.mac("b", 0);
    await A.d.sync(); await join(B, ids.drL, "drL-pass-123"); await W.sync();
    const text = B.bk.exportFile(B.P(ids.drL)).text;
    await B.inv.adjust(B.P(ids.anna), ids.gauze, "dispense", 2); await W.sync();
    // B's store is lost; the recovery screen puts back its own backup (no own count kept)
    W.macs.splice(W.macs.indexOf(B), 1);
    const c: any = checkBackup(text, undefined, { real: true }); expect(c.ok).toBe(true);
    const be = new MemoryBackend(); await be.replace(c.messages, { toOutbox: true }); await be.setMeta({ schemaVersion: c.dataVersion, seeded: true });
    // meanwhile a forged restore under B's name sits in another computer's file
    const at = W.w.t + 1000, sv = "mac-bbbbbbbbbb~f0rged-rest0re-1";
    const forged = [
      { messageId: sv, app: "MD", device: "mac-bbbbbbbbbb", at, by: ids.danny, recordType: "line", recordId: ids.saline, op: "archive", data: { reason: "restore" }, seen: {}, format: 1, save: sv, parts: 2 },
      { messageId: "mac-bbbbbbbbbb~f0rged-rest0re-2", app: "MD", device: "mac-bbbbbbbbbb", at: at + 1, by: ids.danny, recordType: "event", recordId: "ev-f0rged-r", op: "create", data: { what: "restored a backup", records: 1 }, seen: {}, format: 1, save: sv, parts: 2 },
    ];
    W.files.set("mac-ffffffffff.changes", forged.map(l => JSON.stringify(l)).join("\n") + "\n");
    const B2 = await W.mac("b", 0, { backend: be });
    await W.sync(3);
    expect(B2.d.sameNameChanges()).toBe(2);                                   // only the forged lines are another computer's
    expect(B2.d.get("line", ids.saline)!.state).toBe("Active");
    expect(A.d.get("line", ids.saline)!.state).toBe("Active");
    expect(B2.d.get("line", ids.gauze)!.qty).toBe(A.d.get("line", ids.gauze)!.qty);
  }, T);
});

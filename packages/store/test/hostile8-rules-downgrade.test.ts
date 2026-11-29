// review3: Danny's guide "a downgrade then carry": the old program opened again on Mac A after the new version ran there and Mac B joined;
// its ordinary work is carried over again. Assert: nothing ordinary refused, Macs identical, register = shelves.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { Door, MemoryBackend, FolderTransport, Accounts, RegisterStore, InventoryStore } from "../src";
import { tables } from "./hostile8-rules-lib";

const v143 = () => JSON.parse(readFileSync(new URL("./hostile5-v143.json", import.meta.url), "utf8"));
const MIN = 60_000;

describe("review3 downgrade then carry", () => {
  for (const skewB of [0, 7 * MIN, -7 * MIN]) it(`old program's ordinary work after the new version started (B clock ${skewB / MIN} min)`, async () => {
    const j = v143(); const I = j.ids;
    const lastOld = Math.max(...j.messages.map((c: any) => c.at));
    const w = { t: lastOld + 3 * 24 * 3600_000 };
    const files = new Map<string, string>();
    const io = (own: string) => ({ list: async () => [...files.keys()], read: async (n: string) => files.get(n)!, append: async (t: string) => { files.set(own, (files.get(own) ?? "") + t); } });
    const nowA = () => (w.t += 7), nowB = () => (w.t += 7) + skewB;
    const tr = (dev: string, now: () => number) => new FolderTransport(io(dev + ".changes"), dev + ".changes", now);
    const bA = new MemoryBackend(); for (const c of j.messages) bA.changes.set(c.messageId, structuredClone(c));
    const tCarry1 = w.t;
    let A = await Door.open({ backend: bA, device: "mac-aaaaaaaaaa", now: nowA, real: true, legacyBefore: tCarry1 });
    await A.setTransport(tr("mac-aaaaaaaaaa", nowA), { all: true });
    await new Accounts(A).setUp({ personId: I.mara }, "mara-pass-123", "mara-pass-123");
    await A.sync();
    const B = await Door.open({ backend: new MemoryBackend(), device: "mac-bbbbbbbbbb", now: nowB, real: true, transport: tr("mac-bbbbbbbbbb", nowB) });
    await B.sync(); await new Accounts(B).setUp({ personId: I.mara }, "mara-pass-456", "mara-pass-456"); await B.sync(); await A.sync();
    expect(A.refused()).toEqual([]); expect(B.refused()).toEqual([]);
    // the new version's own ordinary work on B
    await new InventoryStore(B).adjust(B.get("person", I.nia)!, "0dfd1996-6523-4df8-af30-d8e33a6fe906", "dispense", 3); await B.sync(); await A.sync();
    // downgrade on A: the old program (old month's store) writes its ordinary lines, 1 day later
    w.t += 24 * 3600_000;
    const para = "0dfd1996-6523-4df8-af30-d8e33a6fe906", mline = "ef0a9283-5398-433e-8c66-021b5706bcd8";
    let k = 0; const old = (p: any, at: number) => ({ messageId: `0ld0000${k++}-aaaa-4bbb-8ccc-000000000000`, app: "MD", device: "this-computer", at, ...p });
    const t0 = w.t;
    const cdId = "0ldcd000-aaaa-4bbb-8ccc-000000000001";
    const oldLines = [
      old({ by: I.mara, recordType: "line", recordId: para, op: "delta", data: { field: "qty", by: -4, kind: "dispense" } }, t0),
      old({ by: I.nia, recordType: "line", recordId: para, op: "delta", data: { field: "qty", by: 10, kind: "restock" } }, t0 + 60_000),
      old({ by: I.kai, recordType: "cdline", recordId: cdId, op: "create", data: { itemId: I.morph, kind: "out", qty: 1, lineId: mline, witness: I.nia, reason: "case 9", how: "self", doctor: I.kai } }, t0 + 120_000),
      old({ by: I.kai, recordType: "line", recordId: mline, op: "delta", data: { field: "qty", by: -1, cdline: cdId } }, t0 + 120_001),
      old({ by: I.nia, recordType: "line", recordId: para, op: "count", data: { qty: 240, basedOn: null } }, t0 + 180_000),
      old({ by: I.mara, recordType: "person", recordId: I.vic, op: "set", data: { level: "Work" } }, t0 + 240_000),
      old({ by: I.mara, recordType: "event", recordId: "0ldev000-aaaa-4bbb-8ccc-000000000002", op: "create", data: { what: "one-time password given", personId: I.pete } }, t0 + 300_000),
    ];
    w.t += 10 * MIN;
    const tCarry2 = w.t;
    const t = (A as any).o.transport; await A.setTransport(null);
    await bA.commitWithMeta(oldLines as any, { toOutbox: true, waiting: oldLines.map(l => l.messageId) } as any, {});
    A = await Door.open({ backend: bA, device: "mac-aaaaaaaaaa", now: nowA, real: true, legacyBefore: tCarry2, transport: t });
    for (let n = 0; n < 4; n++) { w.t += 1000; await A.sync(); await B.sync(); }
    const show = (d: Door) => d.refused().map(r => `${r.recordType}/${r.op} ${r.messageId.slice(0, 9)}: ${r.why}`);
    console.log("skew", skewB, { A: show(A), B: show(B), same: tables(A) === tables(B), regA: new RegisterStore(A).balance(I.morph), shelvesA: new RegisterStore(A).onShelves(I.morph), regB: new RegisterStore(B).balance(I.morph), shelvesB: new RegisterStore(B).onShelves(I.morph) });
    expect(tables(A)).toBe(tables(B));
    expect(show(A)).toEqual([]);
    expect(show(B)).toEqual([]);
    const rA = new RegisterStore(A); expect(rA.balance(I.morph)).toBe(rA.onShelves(I.morph));
  }, 120_000);
});

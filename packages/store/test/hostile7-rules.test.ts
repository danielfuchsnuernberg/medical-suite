// Hostile round 7, fixer "rules": B300–B303, B305–B310, B320 (rules part). The attackers' repros (scratchpad hunt7/review2 A–D and
// hunt7/chaos3 repro 1–8), here asserting the FIXED behaviour, plus the "no false positives" check. Invented names only. Real PBKDF2.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { twoMacs, trialMac, folder, tables, now, Door, MemoryBackend, FolderTransport, Accounts, SettingsStore, RegisterStore, BackupStore, MemoryFiles, PIN_L } from "./hostile2Helpers";
import { fold } from "../src";
import type { Change } from "@md/core";

const T = 120_000;
const v143real = () => JSON.parse(readFileSync(new URL("./hostile6-v143-real.json", import.meta.url), "utf8"));
const v143 = () => JSON.parse(readFileSync(new URL("./hostile5-v143.json", import.meta.url), "utf8"));

describe("B300 a part-written home file never drops a real save for good", () => {
  it("review2 A1: B reads A's file cut inside a move, then whole: both Macs keep the move, nothing refused", async () => {
    const { A, B } = await twoMacs();
    await A.inv.move(A.P(A.anna), A.gauze, A.bag, 2);
    const last = A.d.messages().filter(c => (c as any).save && c.device === "mac-aaaaaaaaaa").pop() as any;
    const parts = A.d.messages().filter(c => (c as any).save === last.save);
    expect(parts.length).toBeGreaterThan(1);
    await A.d.sync(); await B.sync();
    const f2 = folder();
    await B.setTransport(f2.transport("mac-bbbbbbbbbb"), { all: true });
    await A.d.setTransport(f2.transport("mac-aaaaaaaaaa"), { all: true });
    const full = f2.files.get("mac-aaaaaaaaaa.changes")!;
    const firstLine = JSON.stringify(parts[0]);
    const cut = full.indexOf(firstLine) + firstLine.length + 1;
    f2.files.set("mac-aaaaaaaaaa.changes", full.slice(0, cut) + full.slice(cut, cut + 30));   // still downloading
    await B.sync();
    expect(B.refused()).toEqual([]);   // a file read part-way names no extra part
    f2.files.set("mac-aaaaaaaaaa.changes", full);
    for (let k = 0; k < 3; k++) { await B.sync(); await A.d.sync(); }
    expect(B.refused().filter(r => parts.some(p => p.messageId === r.messageId))).toEqual([]);
    expect(B.get("line", A.gauze)!.qty).toBe(A.d.get("line", A.gauze)!.qty);
    expect(tables(B)).toBe(tables(A.d));
    // and it stays so after opening again (the left-out mark isn't stored)
    const B2 = await Door.open({ backend: (B as any).o.backend, device: "mac-bbbbbbbbbb", now, real: true });
    expect(tables(B2)).toBe(tables(A.d));
  }, T);
  it("a part left out by an older version (stored mark) is taken back once its own file holds it", async () => {
    const { A, B, f } = await twoMacs();
    await A.inv.move(A.P(A.anna), A.gauze, A.bag, 2);
    await A.d.sync(); await B.sync();
    const last = A.d.messages().filter(c => (c as any).save && c.device === "mac-aaaaaaaaaa").pop() as any;
    const be = (B as any).o.backend as MemoryBackend;
    await be.setMeta({ foreignIds: [last.messageId] });   // what round 6 stored after a part-way read
    const B2 = await Door.open({ backend: be, device: "mac-bbbbbbbbbb", now, real: true, transport: f.transport("mac-bbbbbbbbbb") });
    expect(tables(B2)).not.toBe(tables(A.d));
    await B2.sync();
    expect(be.meta.foreignIds).toEqual([]);
    expect(tables(B2)).toBe(tables(A.d));
    expect(B2.refused()).toEqual([]);
  }, T);
});

describe("B301 one old-program boundary on every Mac", () => {
  it("review2 B1: the older version opened again on A after B joined, its work carried over: both Macs judge the old line the same", async () => {
    const { A, B } = await twoMacs();
    await A.d.sync(); await B.sync();
    const tDown = now();
    const old = { messageId: "old-prof-1", at: tDown, by: A.danny, app: "MD", recordType: "person", recordId: A.danny, op: "set", data: { profession: "Nurse" }, device: "this-computer" };
    const tMerge = now();
    const backend = (A.d as any).o.backend, t = (A.d as any).o.transport;
    await A.d.setTransport(null);
    await backend.commitWithMeta([old], { toOutbox: false, waiting: ["old-prof-1"] }, {});
    const A2 = await Door.open({ backend, device: "mac-aaaaaaaaaa", now, real: true, legacyBefore: tMerge });
    await A2.setTransport(t);
    for (let k = 0; k < 3; k++) { await A2.sync(); await B.sync(); }
    expect(A2.get("person", A.danny)!.profession).toBe(B.get("person", A.danny)!.profession);
    expect(tables(A2)).toBe(tables(B));
    expect(A2.refused().some(r => r.messageId === "old-prof-1")).toBe(B.refused().some(r => r.messageId === "old-prof-1"));
  }, T);
  it("a Mac that started the new version before another carried its old month over: the old month is kept on both", async () => {
    const j = v143();
    const f = folder();
    // Mac B: a new installation that already wrote its own changes (dated before the old month's carry-over on A)
    const lastOld = Math.max(...j.messages.map((c: any) => c.at));
    // B's first own change is dated before an old line that only the old program's rules allow (Management setting her own profession)
    const self = j.messages.find((c: any) => c.recordType === "person" && c.op === "set" && c.data.profession === "Nurse" && c.recordId === c.by);
    let tb = self.at - 60_000; const early = () => (tb += 10);
    const bB = new MemoryBackend(); for (const c of j.messages) bB.changes.set(c.messageId, structuredClone(c));
    const B = await Door.open({ backend: bB, device: "mac-bbbbbbbbbb", now: early, real: true, transport: f.transport("mac-bbbbbbbbbb") });
    await new Accounts(B).setUp({ personId: j.ids.mara }, "mara-pass-123", "mara-pass-123");
    await B.sync();
    tb = Date.UTC(2026, 11, 1);   // B's clock right again (after every other change here)
    // Mac A: carried the old month over afterwards
    const bA = new MemoryBackend(); for (const c of j.messages) bA.changes.set(c.messageId, structuredClone(c));
    const A = await Door.open({ backend: bA, device: "mac-aaaaaaaaaa", now, real: true, transport: f.transport("mac-aaaaaaaaaa"), legacyBefore: lastOld + 1 });
    await new Accounts(A).setUp({ personId: j.ids.mara }, "mara-pass-456", "mara-pass-456");
    for (let k = 0; k < 3; k++) { await A.sync(); await B.sync(); }
    const old = new Set(j.messages.map((c: any) => c.messageId));
    expect(A.refused().filter(r => old.has(r.messageId))).toEqual([]);
    expect(B.refused().filter(r => old.has(r.messageId))).toEqual([]);
    expect(tables(A)).toBe(tables(B));
  }, T);
});

describe("B320 a stored boundary is never raised by a later carry time", () => {
  it("opened again with a later carry mark: the boundary stays, an old-form line dated after it keeps today's rules", async () => {
    const j = v143();
    const b = new MemoryBackend(); for (const c of j.messages) b.changes.set(c.messageId, c);
    let t = Date.UTC(2026, 10, 29);
    const d = await Door.open({ backend: b, device: "mac-0123456789", real: true, now: () => (t += 1000), legacyBefore: Date.UTC(2026, 10, 28) });
    expect(b.meta.legacyBefore).toBe(Date.UTC(2026, 10, 28));
    const mara = d.get("person", j.ids.mara)!;
    await d.apply({ recordType: "event", op: "create", data: { what: "signed in", personId: mara.id }, by: mara.id });
    const self = j.messages.find((c: any) => c.recordType === "person" && c.op === "set" && c.data.profession === "Nurse" && c.recordId === c.by);
    b.changes.set("forged-today", { ...self, messageId: "forged-today", at: t + 5000 });
    t += 60_000;
    const d2 = await Door.open({ backend: b, device: "mac-0123456789", real: true, now: () => (t += 1000), legacyBefore: t + 120_000 });   // carry mark written again later
    expect(b.meta.legacyBefore).toBe(Date.UTC(2026, 10, 28));
    expect(d2.refused().map(r => r.messageId)).toEqual(["forged-today"]);
  });
});

describe("B302 refused lines never shape the old-program runs", () => {
  const forgedRun = (j: any, n: number) => {
    const run = j.changes.filter((c: any) => c.recordType === "cdline" && c.op === "create")[0];
    const by = run.by, last = Math.max(...j.changes.filter((c: any) => c.by === by).map((c: any) => c.at));
    return Array.from({ length: n }, (_, i) => ({ messageId: "forged-run-" + i, at: last + 1 + i, by, app: "MD", recordType: "event", recordId: "fr-" + i, op: "create", data: { what: "x" }, device: run.device }));
  };
  it("review2 C1: 47 refused forged notes after the real old action: nothing real refused", () => {
    const j = v143real();
    const r = fold([...j.changes, ...forgedRun(j, 47)], undefined, { rules: true });
    expect(r.refused.filter(x => !String(x.change.messageId).startsWith("forged-")).map(x => x.why)).toEqual([]);
    expect(r.refused.length).toBe(47);
  });
  it("review2 C2: the same through the shared folder", async () => {
    const j = v143real();
    const b = new MemoryBackend(); for (const c of j.changes) b.changes.set(c.messageId, c);
    const fo = folder();
    const d = await Door.open({ backend: b, device: "mac-0123456789", real: true, now: () => Date.UTC(2026, 10, 29), transport: fo.transport("mac-0123456789") });
    await d.sync();
    fo.forge(forgedRun(j, 47));
    await d.sync();
    expect(d.refused().filter(x => !x.messageId.startsWith("forged-"))).toEqual([]);
  }, T);
  it("a run longer than 50 parts still lets a part wait for its later neighbours", () => {
    const j = v143real();
    const base = fold(j.changes, undefined, { rules: true });
    expect(base.refused).toEqual([]);
    // 60 rule-abiding old-form notes by the same person right before her real action make the run long
    const run = j.changes.filter((c: any) => c.recordType === "cdline" && c.op === "create")[0];
    const first = Math.min(...j.changes.filter((c: any) => c.by === run.by && Math.abs(c.at - run.at) < 50).map((c: any) => c.at));
    const pad = Array.from({ length: 60 }, (_, i) => ({ messageId: "pad-" + i, at: first - 60 + i, by: run.by, app: "MD", recordType: "event", recordId: "pad-" + i, op: "create", data: { what: "own password chosen", personId: run.by }, device: run.device }));
    const r = fold([...j.changes, ...pad], undefined, { rules: true });
    expect(r.refused.map(x => x.why)).toEqual([]);
  });
});

describe("B303 relayed sign-in notes and restore answers when their own Mac's file isn't in the folder", () => {
  it("review2 D1: folder moved by B, Mac C joins, A not sharing there: C gets the wrong-password alert", async () => {
    const { A, B } = await twoMacs();
    const r = await A.acc.signIn(A.danny, "not-the-password");
    expect(r.ok).toBe(false);
    await A.d.sync(); await B.sync();
    expect(B.records("event").filter(e => e.what === "wrong password").length).toBe(1);
    const f2 = folder();
    await B.setTransport(f2.transport("mac-bbbbbbbbbb"), { all: true });
    const C = await Door.open({ backend: new MemoryBackend(), transport: f2.transport("mac-cccccccccc"), device: "mac-cccccccccc", now, real: true });
    await C.sync(); await C.sync();
    expect(C.records("event").filter(e => e.what === "wrong password").length).toBe(1);
    expect(C.refused()).toEqual([]);
    expect(tables(C)).toBe(tables(B));
  }, T);
  it("review2 D2: a relayed 'accepted a restore' is taken, so C ends with the same stock as A and B", async () => {
    const { A, B } = await twoMacs();
    const snapshot = B.messages().map(c => JSON.parse(JSON.stringify(c)));
    await A.inv.adjust(A.P(A.anna), A.gauze, "dispense", 5);
    await A.d.sync(); await B.sync();
    await B.rollBackTo(snapshot, 2, A.drL, {}, [A.drL]);
    await B.sync(); await A.d.sync();
    const w = A.d.waitingRestores(); expect(w.length).toBe(1);
    await A.inv.adjust(A.P(A.anna), A.gauze, "dispense", 3);
    await A.d.acceptRestore(A.P(A.danny), w[0].save);
    for (let k = 0; k < 2; k++) { await A.d.sync(); await B.sync(); }
    const f2 = folder();
    await B.setTransport(f2.transport("mac-bbbbbbbbbb"), { all: true });
    const C = await Door.open({ backend: new MemoryBackend(), transport: f2.transport("mac-cccccccccc"), device: "mac-cccccccccc", now, real: true });
    await C.sync(); await C.sync();
    expect(A.d.get("line", A.gauze)!.qty).toBe(B.get("line", A.gauze)!.qty);
    expect(C.get("line", A.gauze)!.qty).toBe(B.get("line", A.gauze)!.qty);
    expect(tables(C)).toBe(tables(B));
  }, T);
  it("while the named Mac's file IS in the folder, a copy elsewhere is still ignored", async () => {
    const { A, B, f } = await twoMacs();
    await A.acc.signIn(A.danny, "not-the-password");
    await A.d.sync(); await B.sync();
    const note = A.d.messages().find(c => c.by === "system" && c.data?.what === "wrong password")!;
    f.files.set("mac-ffffffffff.changes", JSON.stringify({ ...note, messageId: "mac-aaaaaaaaaa~copy1", recordId: "ev-copy1" }) + "\n");
    await B.sync();
    expect(B.refused().some(r => r.messageId === "mac-aaaaaaaaaa~copy1")).toBe(true);
  }, T);
});

describe("B305 a restore never brings back a refused or forged change, nor a restore this Mac refused", () => {
  it("chaos3 repro 1: forged +50, a forged item and a forged setting stay out after Management restores a backup", async () => {
    const { A, B, f } = await twoMacs();
    const vic = (await A.acc.addPerson(A.P(A.danny), { name: "Vic Viewer", job: "Clerk", level: "View" })).id;
    await A.d.sync(); await B.sync();
    const qty0 = Number(A.d.get("line", A.gauze)!.qty);
    const ff = "mac-ffffffffff", base = { app: "MD", device: ff, seen: {}, format: 1 };
    f.forge([
      { ...base, messageId: ff + "~f1", at: now(), by: vic, recordType: "line", recordId: A.gauze, op: "delta", data: { field: "qty", by: 50, kind: "restock" } },
      { ...base, messageId: ff + "~f2", at: now(), by: vic, recordType: "item", recordId: "ghost-item-1", op: "create", data: { itemNo: "I-0999", name: "Ghost swab", categoryId: null, unit: "", controlled: false } },
      { ...base, messageId: ff + "~f3", at: now(), by: "nobody", recordType: "settings", recordId: "base", op: "set", data: { baseName: "Hacked" } },
    ]);
    await A.d.sync(); await B.sync();
    const bs = new BackupStore(A.d, new MemoryFiles());
    const text = bs.exportFile(A.P(A.danny)).text;
    const t = A.d.transport(); await A.d.setTransport(null);
    await bs.restore(A.P(A.danny), text, true);
    await A.d.setTransport(t, { all: true }); await B.sync(); await A.d.sync();
    expect(Number(A.d.get("line", A.gauze)!.qty)).toBe(qty0);
    expect(A.d.get("item", "ghost-item-1")).toBeUndefined();
    expect(A.d.get("settings", "base")?.baseName).not.toBe("Hacked");
    expect(tables(A.d)).toBe(tables(B));
  }, T);
  it("chaos3 repro 6: a restore refused here doesn't come back through this Mac's own later restore", async () => {
    const { A, B, PB } = await twoMacs();
    await A.d.sync(); await B.sync();
    const bsB = new BackupStore(B, new MemoryFiles());
    const oldB = bsB.exportFile(PB(A.drL)).text;
    await A.inv.adjust(A.P(A.anna), A.gauze, "dispense", 10);
    await A.d.sync(); await B.sync();
    const tB = B.transport(); await B.setTransport(null);
    await bsB.restore(PB(A.drL), oldB, true);
    await B.setTransport(tB, { all: true }); await A.d.sync();
    const h = A.d.waitingRestores()[0]; expect(h).toBeTruthy();
    await A.d.refuseRestore(A.P(A.danny), h.save);
    await A.inv.adjust(A.P(A.anna), A.gauze, "dispense", 5);
    const bsA = new BackupStore(A.d, new MemoryFiles());
    const txt = bsA.exportFile(A.P(A.danny)).text;
    await A.inv.adjust(A.P(A.anna), A.gauze, "dispense", 1);
    const tA = A.d.transport(); await A.d.setTransport(null);
    await bsA.restore(A.P(A.danny), txt, true);
    await A.d.setTransport(tA, { all: true });
    expect(Number(A.d.get("line", A.gauze)!.qty)).toBe(25);
  }, T);
  it("the preview copy sees the data as this Mac does (a held restore stays held there)", async () => {
    const { A, B, PB } = await twoMacs();
    const bsB = new BackupStore(B, new MemoryFiles());
    const oldB = bsB.exportFile(PB(A.drL)).text;
    await A.inv.adjust(A.P(A.anna), A.gauze, "dispense", 10);
    await A.d.sync(); await B.sync();
    const tB = B.transport(); await B.setTransport(null);
    await bsB.restore(PB(A.drL), oldB, true);
    await B.setTransport(tB, { all: true }); await A.d.sync();
    expect(A.d.waitingRestores().length).toBe(1);
    const copy = await A.d.previewCopy();
    expect(copy.waitingRestores().length).toBe(1);
    expect(tables(copy)).toBe(tables(A.d));
  }, T);
});

describe("B306 my restore and another Mac's held restore: the order", () => {
  it("chaos3 repro 2: my restore made while B's waited here stays after I accept B's", async () => {
    const { A, B, PB, setB } = await twoMacs();
    await A.inv.addLine(A.P(A.anna), A.saline, A.bag, { qty: 3, required: "", lot: "S-9", expiry: "2028-01-01" });
    const lid = A.d.records("line").find(l => l.itemId === A.saline && l.locationId === A.bag)!.id;
    await A.d.sync(); await B.sync();
    const bsB = new BackupStore(B, new MemoryFiles());
    const oldB = bsB.exportFile(PB(A.drL)).text;
    await A.inv.deleteMistake(A.P(A.drL), "line", lid);
    await A.d.sync(); await B.sync();
    const tB = B.transport(); await B.setTransport(null);
    await bsB.restore(PB(A.drL), oldB, true);
    await B.setTransport(tB, { all: true }); await A.d.sync();
    await setB.add(PB(A.drL), "category", "Splints"); await B.sync(); await A.d.sync();
    expect(A.d.waitingRestores().length).toBe(1);
    const bsA = new BackupStore(A.d, new MemoryFiles());
    const txt = bsA.exportFile(A.P(A.danny)).text;
    const tA = A.d.transport(); await A.d.setTransport(null);
    await bsA.restore(A.P(A.danny), txt, true);
    await A.d.setTransport(tA, { all: true });
    await A.d.acceptRestore(A.P(A.danny), A.d.waitingRestores()[0].save);
    await A.d.sync(); await B.sync(); await A.d.sync();
    const ev = A.d.messages().find(c => c.device === "mac-aaaaaaaaaa" && c.recordType === "event" && c.data?.what === "restored a backup")!;
    expect(A.d.refused().filter(r => r.messageId === ev.messageId)).toEqual([]);
    expect(B.refused().filter(r => r.messageId === ev.messageId)).toEqual([]);
    expect(A.d.get("line", lid)).toBeTruthy();
    expect(tables(A.d)).toBe(tables(B));
  }, T);
  it("both restores make the same record again: B's counts at its time, mine at mine; neither is refused", async () => {
    const { A, B, PB } = await twoMacs();
    await A.inv.addLine(A.P(A.anna), A.saline, A.bag, { qty: 3, required: "", lot: "S-9", expiry: "2028-01-01" });
    const lid = A.d.records("line").find(l => l.itemId === A.saline && l.locationId === A.bag)!.id;
    await A.d.sync(); await B.sync();
    const oldB = new BackupStore(B, new MemoryFiles()).exportFile(PB(A.drL)).text;
    const bsA = new BackupStore(A.d, new MemoryFiles());
    const oldA = bsA.exportFile(A.P(A.danny)).text;
    await A.inv.deleteMistake(A.P(A.drL), "line", lid);
    await A.d.sync(); await B.sync();
    const tB = B.transport(); await B.setTransport(null);
    await new BackupStore(B, new MemoryFiles()).restore(PB(A.drL), oldB, true);
    await B.setTransport(tB, { all: true }); await A.d.sync();
    expect(A.d.waitingRestores().length).toBe(1);
    const tA = A.d.transport(); await A.d.setTransport(null);
    const res = await bsA.restore(A.P(A.danny), oldA, true);   // makes the line again here too
    expect(res.records).toBeGreaterThan(0);
    await A.d.setTransport(tA, { all: true });
    await A.d.acceptRestore(A.P(A.danny), A.d.waitingRestores()[0].save);
    for (let k = 0; k < 2; k++) { await A.d.sync(); await B.sync(); }
    for (const h of B.waitingRestores()) await B.acceptRestore(PB(A.drL), h.save);   // and B takes A's restore
    for (let k = 0; k < 2; k++) { await A.d.sync(); await B.sync(); }
    const mine = A.d.messages().find(c => c.device === "mac-aaaaaaaaaa" && c.recordType === "event" && c.data?.what === "restored a backup")!;
    expect(A.d.refused()).toEqual([]);
    expect(B.refused().filter(r => r.messageId === mine.messageId)).toEqual([]);
    expect(A.d.log().some(e => (e as any).messageId === mine.messageId)).toBe(true);
    expect(A.d.get("line", lid)!.state).toBe("Active");
    expect(tables(A.d)).toBe(tables(B));
  }, T);
});

describe("B307 old-form notes get the allow-list too", () => {
  it("chaos3 repro 3: a View person's old-form alerts, Head note, lock-out note and 'restore' are refused; nothing offered", async () => {
    const V = v143();
    let t0 = Date.UTC(2026, 10, 28, 8, 0); const clk = () => (t0 += 1000);
    const files = new Map<string, string>();
    const io = (own: string) => ({ list: async () => [...files.keys()], read: async (n: string) => files.get(n) ?? "", append: async (t: string) => { files.set(own, (files.get(own) ?? "") + t); } });
    const be = new MemoryBackend(); for (const c of V.messages) be.changes.set(c.messageId, structuredClone(c));
    const A = await Door.open({ backend: be, device: "mac-aaaaaaaaaa", now: clk, real: true, legacyBefore: Date.UTC(2026, 10, 27, 9, 0) });
    await new Accounts(A).setUp({ personId: V.ids.mara }, "mara-pass-123", "mara-pass-123");
    await A.setTransport(new FolderTransport(io("mac-aaaaaaaaaa.changes"), "mac-aaaaaaaaaa.changes", clk), { all: true });
    const B = await Door.open({ backend: new MemoryBackend(), transport: new FolderTransport(io("mac-bbbbbbbbbb.changes"), "mac-bbbbbbbbbb.changes", clk), device: "mac-bbbbbbbbbb", now: clk, real: true });
    await B.sync(); await new Accounts(B).setUp({ personId: V.ids.mara }, "mara-pass-456", "mara-pass-456"); await B.sync(); await A.sync();
    const vic = V.ids.vic; expect(A.get("person", vic)!.level).toBe("View");
    const at = Date.UTC(2026, 10, 1, 3, 0);
    const id = (n: number) => `0b9d2c6e-1111-4aaa-8bbb-00000000000${n}`;
    const old = (n: number, what: string, personId?: string, extra: Record<string, unknown> = {}) => ({ messageId: id(n), at: at + n, by: vic, app: "MD", recordType: "event", recordId: `0b9d2c6e-2222-4aaa-8bbb-00000000000${n}`, op: "create", data: { what, ...(personId ? { personId } : {}), ...extra }, device: "this-computer" });
    files.set("mac-ffffffffff.changes", [old(1, "sign-in paused", V.ids.mara, { tries: 5 }), old(2, "wrong password", V.ids.mara), old(3, "PIN reset", V.ids.kai), old(4, "Head Doctor named without handover", V.ids.lea), old(5, "restored a backup", undefined, { records: 12 }), old(6, "nobody was left at Manage level", V.ids.mara)].map(x => JSON.stringify(x)).join("\n") + "\n");
    await A.sync(); await B.sync();
    for (const d of [A, B]) {
      const refused = new Set(d.refused().map(r => r.messageId));
      expect([1, 2, 3, 4, 5, 6].filter(n => !refused.has(id(n)))).toEqual([]);
      expect(d.waitingRestores()).toEqual([]);
    }
    const acc = new Accounts(A), reg = new RegisterStore(B);
    expect(acc.signInAlerts(V.ids.mara).length).toBe(0);
    expect(acc.wrongPasswordAlerts(V.ids.mara).length).toBe(0);
    expect(reg.pinNotice(V.ids.kai)).toBeFalsy();
    expect(reg.headNotices().length).toBe(0);
    // the old month itself (its own notes included) is still kept
    const oldIds = new Set(V.messages.map((c: any) => c.messageId));
    expect(A.refused().filter(r => oldIds.has(r.messageId))).toEqual([]);
  }, T);
});

describe("B308 a save is exactly its first `parts` lines in its own file", () => {
  it("chaos3 repro 4: an extra part appended to the maker's own file changes nothing, on either Mac", async () => {
    const { A, B, f } = await twoMacs();
    const bal0 = A.reg.balance(A.morphine);
    await A.reg.takeOut(A.P(A.drL), { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: A.anna, reason: "case 1", how: "self", doctor: A.drL, pin: PIN_L, myPin: PIN_L } as any);
    await A.d.sync(); await B.sync();
    const save = A.d.messages().find(c => c.recordType === "cdline" && c.op === "create" && c.data?.reason === "case 1")! as any;
    const file = "mac-aaaaaaaaaa.changes";
    f.files.set(file, f.files.get(file)! + JSON.stringify({ messageId: "mac-aaaaaaaaaa~x1", at: save.at, by: save.by, app: "MD", recordType: "event", recordId: "ev-x1", op: "create", data: { what: "signed in", personId: save.by }, device: "mac-aaaaaaaaaa", save: save.save, parts: save.parts, seen: save.seen, format: 1 }) + "\n");
    await A.d.sync(); await B.sync(); await A.d.sync();
    expect(A.reg.balance(A.morphine)).toBe(bal0 - 1);
    expect(new RegisterStore(B).balance(A.morphine)).toBe(bal0 - 1);
    for (const d of [A.d, B]) expect(d.refused().map(r => r.messageId)).toEqual(["mac-aaaaaaaaaa~x1"]);
    expect(tables(A.d)).toBe(tables(B));
  }, T);
});

describe("B309 no 'impossible' refusal of honest work after a lock-out race with a clock off by minutes", () => {
  for (const [skew, op] of [[8 * 60_000, "Work"], [8 * 60_000, "archive"], [-8 * 60_000, "Work"], [-8 * 60_000, "View"]] as const)
  for (const rot of [0, 1, 2])
  it(`chaos3 repro 8: skew ${skew / 60000} min, ${op}, rotation ${rot}: every remaining Manager's ordinary change is kept`, async () => {
    const A = await trialMac();
    await A.acc.setLevel(A.P(A.danny), A.anna, "Manage");
    const f = folder();
    await A.d.setTransport(f.transport("mac-aaaaaaaaaa"), { all: true });
    const skewed = () => now() + skew;
    const mk = async (dev: string, clk: () => number, who: string) => { const d = await Door.open({ backend: new MemoryBackend(), transport: new FolderTransport(f.io(dev + ".changes"), dev + ".changes", clk), device: dev, now: clk, real: true }); await d.sync(); await new Accounts(d).setUp({ personId: who }, "pass-" + dev, "pass-" + dev); await d.sync(); return d; };
    const B = await mk("mac-bbbbbbbbbb", skewed, A.drL), C = await mk("mac-cccccccccc", now, A.danny);
    const all = [A.d, B, C]; const sync = async () => { for (let k = 0; k < 3; k++) for (const d of all) await d.sync(); };
    await sync();
    const mgr = [A.danny, A.drL, A.anna];
    for (const d of all) await d.setTransport(null);
    for (let i = 0; i < 3; i++) {
      const d = all[i], actor = mgr[(i + rot) % 3], target = mgr[(i + rot + 1) % 3], acc = new Accounts(d);
      try { if (op === "archive") await acc.archive(d.get("person", actor)!, target); else await acc.setLevel(d.get("person", actor)!, target, op); } catch { /* the store may refuse one */ }
    }
    const devs = ["mac-aaaaaaaaaa", "mac-bbbbbbbbbb", "mac-cccccccccc"];
    for (const [i, d] of all.entries()) await d.setTransport(new FolderTransport(f.io(devs[i] + ".changes"), devs[i] + ".changes", i === 1 ? skewed : now));
    await sync();
    const errs: string[] = [];
    for (const d of all) {
      const mg = d.records("person").find(p => p.state === "Active" && p.level === "Manage");
      if (!mg) { errs.push("nobody at Manage"); continue; }
      try { await new SettingsStore(d).add(mg, "category", "Cat " + d.device()); } catch (e) { errs.push(`${d.device()}: ${String((e as Error).message)}`); }
      await sync();
    }
    expect(errs).toEqual([]);
    expect(tables(A.d)).toBe(tables(B)); expect(tables(B)).toBe(tables(C));
  }, T);
});

describe("no false positives: ordinary work on fully synced Macs is never refused", () => {
  it("three synced Macs: people, stock, register, settings, a restore and its acceptance: nothing refused, Macs identical", async () => {
    const { A, B, f, PB, setB } = await twoMacs();
    const C = await Door.open({ backend: new MemoryBackend(), transport: f.transport("mac-cccccccccc"), device: "mac-cccccccccc", now, real: true });
    await C.sync(); await new Accounts(C).setUp({ personId: A.danny }, "danny-pass-456", "danny-pass-456"); await C.sync();
    const all = [A.d, B, C]; const sync = async () => { for (let k = 0; k < 2; k++) for (const d of all) await d.sync(); };
    await sync();
    const vic = (await A.acc.addPerson(A.P(A.danny), { name: "Vic Example", job: "Clerk", level: "View" })).id; await sync();
    await setB.add(PB(A.danny), "category", "Splints"); await sync();
    await A.inv.adjust(A.P(A.anna), A.gauze, "dispense", 2); await sync();
    await A.inv.move(A.P(A.anna), A.gauze, A.bag, 1); await sync();
    await A.reg.takeOut(A.P(A.drL), { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: A.anna, reason: "case 2", how: "self", doctor: A.drL, pin: PIN_L, myPin: PIN_L } as any); await sync();
    await new Accounts(C).setLevel(C.get("person", A.danny)!, vic, "Work"); await sync();
    await A.acc.signIn(A.danny, "wrong-one"); await sync();
    const snapshot = new BackupStore(B, new MemoryFiles()).exportFile(PB(A.drL)).text;
    await A.inv.adjust(A.P(A.anna), A.gauze, "dispense", 1); await sync();
    const tB = B.transport(); await B.setTransport(null);
    await new BackupStore(B, new MemoryFiles()).restore(PB(A.drL), snapshot, true);
    await B.setTransport(tB, { all: true }); await sync();
    for (const d of [A.d, C]) for (const h of d.waitingRestores()) await d.acceptRestore(d.get("person", A.danny)!, h.save);
    await sync();
    await A.inv.adjust(A.P(A.anna), A.gauze, "dispense", 1); await sync();
    for (const d of all) expect(d.refused()).toEqual([]);
    expect(tables(A.d)).toBe(tables(B)); expect(tables(B)).toBe(tables(C));
  }, T);
});

describe("found while fixing B310: a change of this version without a save mark is a save of its own", () => {
  it("a restore with nothing to set back, saved 1 ms after another change of the same Manager, is kept (never 'holds more than a restore')", async () => {
    const A = await trialMac();
    const last = Math.max(...A.d.messages().map(c => c.at));
    const mk = (id: string, at: number, p: Record<string, unknown>) => ({ messageId: "mac-aaaaaaaaaa~" + id, at, by: A.danny, app: "MD", device: "mac-aaaaaaaaaa", seen: {}, format: 1, ...p }) as unknown as Change;
    const cat = mk("si1", last + 10, { recordType: "event", recordId: "ev-si", op: "create", data: { what: "signed in", personId: A.danny } });
    const ev = mk("ev1", last + 11, { recordType: "event", recordId: "ev-x", op: "create", data: { what: "restored a backup", records: 0 } });
    const r = fold([...A.d.messages(), cat, ev], undefined, { rules: true, legacyBefore: last });
    expect(r.refused.map(x => x.why)).toEqual([]);
  });
});

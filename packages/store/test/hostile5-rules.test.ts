// Hostile round 5, fixer "rules": B239, B241, B243–B247, B249, B260 (rules part), B262. Repros from scratchpad/hunt5/chaos
// (zz-hunt5-chaos-repro.test.ts, here with the fixed behaviour asserted) and hunt5/versions. Invented names only. Real PBKDF2.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { twoMacs, trialMac, folder, msg, now, clock, setClock, Door, MemoryBackend, Accounts, RegisterStore, InventoryStore, BackupStore, MemoryFiles, PIN_L, PIN_M } from "./hostile2Helpers";
import { fold, FolderTransport, checkBackup } from "../src";
import { FORMAT, NEWER_WHY, shapeProblem } from "../src/incoming";
import type { Change } from "@md/core";

const T = 120_000;
const refusedIds = (d: Door) => new Set(d.refused().map(r => r.messageId));
const newOwn = (d: Door, before: number) => d.messages().slice(before).filter(c => c.device === d.device()).map(c => c.messageId);
const append = (f: ReturnType<typeof folder>, file: string, lines: unknown[]) => f.files.set(file, (f.files.get(file) ?? "") + lines.map(l => JSON.stringify(l)).join("\n") + "\n");
const managers = (d: Door) => d.records("person").filter(p => p.state === "Active" && p.level === "Manage").map(p => p.id);

describe("B243 the lock-out repair works with real (computer-named) ids", () => {
  it("C1 Danny lowers himself on Mac A while Dr L. lowers herself on Mac B: the repair puts one of them back at Manage on both Macs, and a second Mac's repair is the very same", async () => {
    const { A, B, PB, accB } = await twoMacs();
    await A.acc.setLevel(A.P(A.danny), A.danny, "Work");
    await accB.setLevel(PB(A.drL), A.drL, "Work");
    await A.d.sync(); await B.sync(); await A.d.sync();
    // B292 (round 6): the rules make the repair themselves, the same on both Macs, as soon as they meet; repairLockout has nothing left to do
    const undone = managers(A.d)[0];
    for (const d of [A.d, B]) expect(managers(d)).toEqual([undone]);
    expect(A.d.messages().filter(c => c.recordType === "person" && c.op === "set").every(c => c.messageId.includes("~"))).toBe(true);   // real ids
    expect(await A.acc.repairLockout()).toBe(null);
    expect(await accB.repairLockout()).toBe(null);
    await A.d.sync(); await B.sync(); await A.d.sync();
    for (const d of [A.d, B]) {
      expect(managers(d)).toEqual([undone]);
      expect(d.refused().filter(r => /repair|names another computer/.test(r.why + r.messageId))).toEqual([]);
      expect(d.records("event").filter(e => e.what === "nobody was left at Manage level").length).toBe(1);
    }
  }, T);
  it("only the program writes under the repair's name", () => {
    expect(shapeProblem({ ...msg({ recordType: "person", recordId: "x", by: "someone", data: { level: "Manage" } }), messageId: "repair~x-0", device: "repair" })).toMatch(/repair's name/);
  });
});

describe("B244 a refused line takes part in nothing; every Mac reads every file the same way", () => {
  it("C2a one forged archive of Dr M. (by nobody, 1 minute ahead) no longer makes her real take-out refused", async () => {
    const { A, B, f, PB, regB } = await twoMacs();
    await regB.setPin(PB(A.drM), PIN_M, PIN_M);
    f.forge([{ ...msg({ recordType: "person", recordId: A.drM, op: "archive", by: "nobody-at-all", at: clock + 60_000 }), device: "mac-ffffffffff", messageId: "mac-ffffffffff~x1", seen: {} }]);
    await B.sync();
    const before = B.messages().length;
    await regB.takeOut(PB(A.drM), { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: A.anna, reason: "case 1", how: "self", myPin: PIN_M });
    const mine = newOwn(B, before);
    await A.d.sync(); await B.sync();
    for (const d of [A.d, B]) {
      expect(refusedIds(d).has("mac-ffffffffff~x1")).toBe(true);
      expect(mine.filter(id => refusedIds(d).has(id))).toEqual([]);
      expect(d.toCheckAfterLoss()).toEqual([]);
    }
  }, T);
  it("C2b a forged line claiming Mac B, put in Mac B's own file: both Macs read it the same way and end with the same stock", async () => {
    const { A, B, f, PB, invB } = await twoMacs();
    await A.inv.saveCounts(A.P(A.drM), { [A.gauze]: "36" });
    await invB.saveCounts(PB(A.anna), { [A.gauze]: "1" });
    append(f, "mac-bbbbbbbbbb.changes", [{ ...msg({ recordType: "person", recordId: A.drM, op: "archive", by: "nobody", at: clock + 5_000 }), device: "mac-bbbbbbbbbb", messageId: "mac-bbbbbbbbbb~forged-1", seen: {} }]);
    for (let i = 0; i < 3; i++) { await A.d.sync(); await B.sync(); }
    expect(A.d.get("line", A.gauze)!.qty).toBe(B.get("line", A.gauze)!.qty);
    expect(B.sameNameChanges()).toBeGreaterThan(0);
    for (const d of [A.d, B]) expect(refusedIds(d).has("mac-bbbbbbbbbb~forged-1")).toBe(true);
  }, T);
  it("a forged allowed-looking line in Mac B's file claiming B (by Danny): the same result on A and B, named on B", async () => {
    const { A, B, f } = await twoMacs();
    const cat = String(await A.set.add(A.P(A.danny), "category", "Forge target")); await A.d.sync(); await B.sync();
    append(f, "mac-bbbbbbbbbb.changes", [{ ...msg({ recordType: "category", recordId: cat, op: "set", by: A.danny, data: { name: "Renamed by a stranger" } }), device: "mac-bbbbbbbbbb", messageId: "mac-bbbbbbbbbb~forged-2", seen: {}, format: FORMAT }]);
    for (let i = 0; i < 2; i++) { await A.d.sync(); await B.sync(); }
    expect(A.d.get("category", cat)!.name).toBe(B.get("category", cat)!.name);
    expect(B.sameNameChanges()).toBeGreaterThan(0);
  }, T);
});

describe("B245 a restore never writes what the rules would refuse; a refused restore says so", () => {
  it("C3 a backup from before the Head Doctor decided an import row: the restore applies (without the row or the controlled drug) and nothing of it is refused", async () => {
    const A = await trialMac({ wait: true });
    const bs = new BackupStore(A.d, new MemoryFiles());
    const text = bs.exportFile(A.P(A.danny)).text;
    const w = A.reg.waitingImports()[0];
    await A.reg.confirmImport(A.P(A.drL), w.id, true, A.anna, PIN_L);
    await A.inv.adjust(A.P(A.anna), A.gauze, "dispense", 5);       // 40 -> 35
    const before = A.d.messages().length;
    await bs.restore(A.P(A.danny), text, true);
    const mine = newOwn(A.d, before);
    expect(mine.length).toBeGreaterThan(0);
    expect(mine.filter(id => refusedIds(A.d).has(id))).toEqual([]);
    expect(A.d.get("line", A.gauze)!.qty).toBe(40);                 // set back
    expect(A.d.records("event").some(e => e.what === "restored a backup")).toBe(true);
    expect(mine.map(id => A.d.messages().find(c => c.messageId === id)!).some(c => c.recordType === "importwait")).toBe(false);
  }, T);
  it("a controlled drug changed by the Head Doctor after the backup: Danny's restore leaves it as it is and sets the rest back", async () => {
    const A = await trialMac();
    const bs = new BackupStore(A.d, new MemoryFiles());
    const text = bs.exportFile(A.P(A.danny)).text;
    await A.d.apply({ recordType: "item", recordId: A.morphine, op: "set", data: { name: "Morphine 10 mg (example)" }, by: A.drL });
    await A.inv.adjust(A.P(A.anna), A.gauze, "dispense", 5);
    const before = A.d.messages().length;
    const c = checkBackup(text); if (!c.ok) throw new Error(c.why);
    await A.d.rollBackTo(c.messages, c.dataVersion, A.danny, { made: "test" }, [A.danny]);   // the door itself (backupStore also leaves them out)
    const mine = newOwn(A.d, before);
    expect(mine.filter(id => refusedIds(A.d).has(id))).toEqual([]);
    expect(A.d.get("item", A.morphine)!.name).toBe("Morphine 10 mg (example)");
    expect(A.d.get("line", A.gauze)!.qty).toBe(40);
  }, T);
  it("a save the rules would refuse is never stored when asked to be checked first (mustKeep): DoorError with the reason", async () => {
    const A = await trialMac();
    const n = A.d.messages().length;
    await expect(A.d.applyAll([{ recordType: "item", recordId: A.morphine, op: "set", data: { name: "Renamed" }, by: A.danny }, { recordType: "event", op: "create", data: { what: "x" }, by: A.danny }], { mustKeep: true }))
      .rejects.toThrow(/Refused: only the Head Doctor changes a controlled drug/);
    expect(A.d.messages().length).toBe(n);
  }, T);
});

describe("B246 a held restore accepted later: the accepting Mac's work made meanwhile is checked before it", () => {
  it("C4b the Head Doctor confirms a waiting import row on B while A's restore waits; after Accept her confirmation stays on every Mac, and the Macs agree", async () => {
    const { A, B, f, PB, regB } = await twoMacs();
    const bs = new BackupStore(A.d, new MemoryFiles());
    const text = bs.exportFile(A.P(A.danny)).text;
    const plan = { sheets: [{ name: "Sheet", target: { kind: "place", id: A.store }, rows: [{ key: "X#1", sheet: "Sheet", row: 2, item: "Pethidine (example)", itemId: null, unit: "amp", qty: 4, month: "May", lot: "P-1", expiry: "2027-07-01", required: null, waits: "suggested as controlled", blocking: false }] }], load: 0, waiting: 1, newItems: 0, newBags: [], skipped: 0 };
    await A.inv.loadImport(A.P(A.danny), plan as any, "late.xlsx", 0); await A.d.sync(); await B.sync();
    await A.d.setTransport(null); await bs.restore(A.P(A.drL), text, true); await A.d.setTransport(f.transport("mac-aaaaaaaaaa"), { all: true });
    await B.sync(); expect(B.waitingRestores().length).toBe(1);
    await regB.setPin(PB(A.drL), PIN_L, PIN_L);
    const before = B.messages().length;
    await regB.confirmImport(PB(A.drL), regB.waitingImports()[0].id, true, A.anna, PIN_L);
    const mine = newOwn(B, before);
    await B.acceptRestore(PB(A.drL), B.waitingRestores()[0].save);
    for (let i = 0; i < 2; i++) { await A.d.sync(); await B.sync(); }
    for (const d of [A.d, B]) expect(mine.filter(id => refusedIds(d).has(id))).toEqual([]);
    const reg = (d: Door) => { const r = new RegisterStore(d); const it = d.records("item").find(i => i.name === "Pethidine (example)")!; return [r.balance(it.id), r.onShelves(it.id)]; };
    expect(reg(A.d)).toEqual(reg(B));
    expect(reg(B)[0]).toBe(reg(B)[1]);
  }, T);
  it("C4a the Head Doctor marks Gauze controlled on B while A's restore waits; after Accept, register and shelves agree on both Macs", async () => {
    const { A, B, f, PB, regB } = await twoMacs();
    const bs = new BackupStore(A.d, new MemoryFiles());
    const text = bs.exportFile(A.P(A.danny)).text;
    await A.inv.adjust(A.P(A.anna), A.gauze, "dispense", 5); await A.d.sync(); await B.sync();
    await A.d.setTransport(null); await bs.restore(A.P(A.danny), text, true); await A.d.setTransport(f.transport("mac-aaaaaaaaaa"), { all: true });
    await B.sync();
    await regB.setPin(PB(A.drL), PIN_L, PIN_L);
    const gauzeItem = String(B.get("line", A.gauze)!.itemId);
    await regB.setControlled(PB(A.drL), gauzeItem, true, { witness: A.anna, myPin: PIN_L });
    await B.sync(); await A.d.sync();
    await B.acceptRestore(PB(A.drL), B.waitingRestores()[0].save);
    for (let i = 0; i < 2; i++) { await A.d.sync(); await B.sync(); }
    for (const d of [A.d, B]) { const r = new RegisterStore(d); expect(r.balance(gauzeItem)).toBe(r.onShelves(gauzeItem)); }
    expect(A.d.get("line", A.gauze)!.qty).toBe(B.get("line", A.gauze)!.qty);
  }, T);
  it("fold: work of the accepting Mac made while it held the restore is checked before the restore; work after the acceptance after it", () => {
    const at0 = Date.UTC(2026, 10, 1);
    const base: Change[] = [
      { ...msg({ recordType: "person", recordId: "m1", op: "create", by: "setup", at: at0, data: { name: "Mia Example", level: "Manage" } }) } as Change,
      { ...msg({ recordType: "category", recordId: "c1", op: "create", by: "m1", at: at0 + 1, data: { name: "One" } }) } as Change,
    ];
    const sv = "mac-aaaaaaaaaa~r1";
    const restore = [
      { ...msg({ recordType: "category", recordId: "c1", op: "set", by: "m1", at: at0 + 100, data: { name: "Backup name" } }), messageId: sv, device: "mac-aaaaaaaaaa", seen: {}, save: sv, parts: 2 },
      { ...msg({ recordType: "event", recordId: "e1", op: "create", by: "m1", at: at0 + 101, data: { what: "restored a backup", records: 1 } }), messageId: "mac-aaaaaaaaaa~r2", device: "mac-aaaaaaaaaa", seen: {}, save: sv, parts: 2 },
    ] as Change[];
    const bWork = { ...msg({ recordType: "category", recordId: "c1", op: "set", by: "m1", at: at0 + 200, data: { name: "Made on B while it waited" } }), messageId: "mac-bbbbbbbbbb~w1", device: "mac-bbbbbbbbbb", seen: { "mac-aaaaaaaaaa": at0 + 101 } } as Change;
    const accept = { ...msg({ recordType: "event", recordId: "e2", op: "create", by: "m1", at: at0 + 300, data: { what: "accepted a restore", save: sv } }), messageId: "mac-bbbbbbbbbb~a1", device: "mac-bbbbbbbbbb", seen: { "mac-aaaaaaaaaa": at0 + 101 } } as Change;
    const without = fold([...base, ...restore, bWork], undefined, { rules: true });
    expect(without.records.get("category")!.get("c1")!.name).toBe("Made on B while it waited");   // not accepted: time order
    const withAcc = fold([...base, ...restore, bWork, accept], undefined, { rules: true });
    expect(withAcc.records.get("category")!.get("c1")!.name).toBe("Backup name");                // accepted: the restore after B's held work
    expect(withAcc.refused).toEqual([]);
  });
});

describe("B247 a Mac whose clock is behind dates a new change after what it builds on", () => {
  it("C5 Dr L. refuses Anna's request on Mac B (5 min behind): kept on every Mac, the request is refused", async () => {
    const A = await trialMac();
    const f = folder();
    await A.d.setTransport(f.transport("mac-aaaaaaaaaa"), { all: true });
    setClock(clock + 3_600_000);
    const behind = () => now() - 5 * 60_000;
    const B = await Door.open({ backend: new MemoryBackend(), transport: new FolderTransport(f.io("mac-bbbbbbbbbb.changes"), "mac-bbbbbbbbbb.changes", behind), device: "mac-bbbbbbbbbb", now: behind, real: true });
    await B.sync(); await new Accounts(B).setUp({ personId: A.drL }, "drL-pass-123", "drL-pass-123"); await B.sync(); await A.d.sync();
    const regB = new RegisterStore(B); await regB.setPin(B.get("person", A.drL)!, PIN_L, PIN_L);
    const id = await A.reg.takeOut(A.P(A.anna), { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: A.drM, reason: "case 2", how: "request", doctor: A.drL });
    await A.d.sync(); await B.sync();
    const before = B.messages().length;
    await regB.decide(B.get("person", A.drL)!, id, "refuse", "not needed", PIN_L);
    const mine = newOwn(B, before);
    await B.sync(); await A.d.sync();
    for (const d of [A.d, B]) expect(mine.filter(x => refusedIds(d).has(x))).toEqual([]);
    expect(new RegisterStore(A.d).ledger(A.morphine).find(r => r.line.id === id)!.status).not.toBe("pending");
    const cd = B.messages().find(c => c.messageId === mine.find(x => B.messages().find(m => m.messageId === x)?.recordType === "cddecision"))!;
    expect(cd.at).toBeGreaterThan(B.get("cdline", id)!.createdAt as number);
  }, T);
  it("B270 (seed 1183) the Head Doctor unticks a drug on A; Mac B (5 min behind) counts that drug's line: the count is dated after the untick it rests on (the line's item) and kept everywhere", async () => {
    const A = await trialMac();
    const f = folder();
    await A.d.setTransport(f.transport("mac-aaaaaaaaaa"), { all: true });
    setClock(clock + 3_600_000);
    const behind = () => now() - 5 * 60_000;
    const B = await Door.open({ backend: new MemoryBackend(), transport: new FolderTransport(f.io("mac-bbbbbbbbbb.changes"), "mac-bbbbbbbbbb.changes", behind), device: "mac-bbbbbbbbbb", now: behind, real: true });
    await B.sync(); await new Accounts(B).setUp({ personId: A.drL }, "drL-pass-123", "drL-pass-123"); await B.sync(); await A.d.sync();
    await A.reg.setControlled(A.P(A.drL), A.morphine, false, { witness: A.anna, reason: "no longer", myPin: PIN_L });
    await A.d.sync(); await B.sync();
    expect(B.get("item", A.morphine)!.controlled).not.toBe(true);
    const before = B.messages().length;
    await new InventoryStore(B, { trial: true }).saveCounts(B.get("person", A.anna)!, { [A.mLine]: "4" });
    const mine = newOwn(B, before);
    await B.sync(); await A.d.sync();
    for (const d of [A.d, B]) { expect(mine.filter(x => refusedIds(d).has(x))).toEqual([]); expect(d.get("line", A.mLine)!.qty).toBe(4); }
    const count = B.messages().find(c => mine.includes(c.messageId) && c.recordType === "line")!;
    expect(count.at).toBeGreaterThan(Number(B.get("item", A.morphine)!.changedAt));
  }, T);
  it("a change that doesn't build on an arrived one dated 9.9 minutes ahead is still dated after it (B373, within 10 minutes; B121 kept beyond: final-b373)", async () => {
    const { A, B, f, invB, PB } = await twoMacs();
    const ahead = B.now() + 9.9 * 60e3;
    f.forge([msg({ recordType: "person", op: "archive", recordId: A.anna, by: A.danny, at: ahead })]);
    await B.sync();
    await invB.adjust(PB(A.drL), A.gauze, "dispense", 1);
    const mine = B.messages().filter(m => m.device === "mac-bbbbbbbbbb").sort((a, b) => b.at - a.at)[0];
    // B373 (final round 3, deliberate change): a new change comes after the newest change this Mac holds within 10 minutes ahead
    expect(mine.at).toBeGreaterThan(ahead);
    expect(mine.at - B.now()).toBeLessThan(10 * 60e3);
  }, T);
});

describe("B249 two 'checked' marks for the same kept work: one winner on every Mac", () => {
  it("C8 Danny on A and Dr L. on B: both Macs keep the same check record", async () => {
    const { A, B, PB, invB, regB } = await twoMacs();
    await A.acc.setLevel(A.P(A.danny), A.anna, "View");
    await invB.adjust(PB(A.anna), A.gauze, "dispense", 1);
    await A.d.sync(); await B.sync(); await A.d.sync();
    const key = A.reg.toCheckAfterLoss()[0].key;
    await A.reg.markChecked(A.P(A.danny), key);
    await regB.markChecked(PB(A.drL), key);
    for (let i = 0; i < 3; i++) { await A.d.sync(); await B.sync(); }
    expect(A.d.get("check", "chk-" + key)!.createdBy).toBe(B.get("check", "chk-" + key)!.createdBy);
    expect(A.d.toCheckAfterLoss()).toEqual([]); expect(B.toCheckAfterLoss()).toEqual([]);
  }, T);
});

describe("B262 a refusal names the real cause", () => {
  it("lowered to View: the reason says View level, not 'only doctors and nurses'", async () => {
    const { A, B, PB, invB } = await twoMacs();
    await A.acc.setLevel(A.P(A.danny), A.anna, "View");
    await A.d.sync(); await B.sync();
    setClock(clock + 5 * 86_400_000);                                // after the 3 days kept to check
    await B.apply({ recordType: "line", recordId: A.gauze, op: "delta", data: { field: "qty", by: -1, kind: "dispense" }, by: A.anna });   // straight through the door (an old copy of the program)
    await B.sync(); await A.d.sync();
    void invB; void PB;
    const why = A.d.refused().find(r => r.by === A.anna && r.recordType === "line")!.why;
    expect(why).toMatch(/View level/);
    expect(why).not.toMatch(/only doctors and nurses/);
  }, T);
});

describe("B260 removing the doctors' right from the Head Doctor is a handover", () => {
  it("another doctor's removal of the Head's right is refused by the rules; the Head's own is kept", () => {
    const at0 = Date.UTC(2026, 10, 1);
    const p = (id: string, data: Record<string, unknown>, at: number, by = "m1") => msg({ recordType: "person", recordId: id, op: "set", by, at, data }) as Change;
    const base: Change[] = [
      msg({ recordType: "person", recordId: "m1", op: "create", by: "setup", at: at0, data: { name: "Mia Example", level: "Manage" } }) as Change,
      msg({ recordType: "person", recordId: "d1", op: "create", by: "m1", at: at0 + 1, data: { name: "Dr H. Example", level: "Work" } }) as Change,
      msg({ recordType: "person", recordId: "d2", op: "create", by: "m1", at: at0 + 2, data: { name: "Dr S. Example", level: "Work" } }) as Change,
      p("d1", { profession: "Doctor" }, at0 + 3), p("d2", { profession: "Doctor" }, at0 + 4),
      p("d1", { medicalCode: "EX-1" }, at0 + 5, "d1"), p("d2", { medicalCode: "EX-2" }, at0 + 6, "d2"),
      p("d1", { cdRight: true }, at0 + 7), p("d2", { cdRight: true }, at0 + 8, "d1"), p("d1", { headDoctor: true, headAt: at0 + 9 }, at0 + 9),
    ];
    const bad = p("d1", { cdRight: false, headDoctor: false }, at0 + 20, "d2");
    const r1 = fold([...base, bad], undefined, { rules: true });
    expect(r1.refused.map(r => r.change.messageId)).toEqual([bad.messageId]);
    expect(r1.refused[0].why).toMatch(/Head Doctor's own right/);
    const own = p("d1", { cdRight: false, headDoctor: false }, at0 + 20, "d1");
    expect(fold([...base, own], undefined, { rules: true }).refused).toEqual([]);
  });
});

describe("B239 the old program's history keeps the rules it was made with", () => {
  const j = JSON.parse(readFileSync(new URL("./hostile5-v143.json", import.meta.url), "utf8"));
  it("a month made with 143d8e6 opens unchanged: people, the Head Doctor, stock and the register as before; nothing refused", async () => {
    const b = new MemoryBackend(); for (const c of j.messages) b.changes.set(c.messageId, c);
    const d = await Door.open({ backend: b, device: "mac-0123456789", real: true, now: () => Date.UTC(2026, 10, 29) });
    expect(d.refused()).toEqual([]);
    expect(d.records("person").map(p => ({ id: p.id, profession: p.profession, headDoctor: p.headDoctor })).sort((x, y) => x.id < y.id ? -1 : 1))
      .toEqual(j.before.people.map((p: any) => ({ id: p.id, profession: p.profession, headDoctor: p.headDoctor })).sort((x: any, y: any) => x.id < y.id ? -1 : 1));
    expect(d.records("line").map(l => [l.id, l.qty]).sort()).toEqual(j.before.lines.map((l: any) => [l.id, l.qty]).sort());
    expect(d.records("item").length).toBe(2);
    expect(d.records("cdline").length).toBe(j.before.cdlines);
    expect(new RegisterStore(d).balance(j.ids.morph)).toBe(j.before.balance);
  });
  it("the same old-format change made after this format began (or from another name than the old 'this-computer') is checked with today's rules", () => {
    const self = j.messages.find((c: any) => c.recordType === "person" && c.op === "set" && c.data.profession === "Nurse" && c.recordId === c.by);
    const late = { ...self, messageId: "late-old-1", at: Date.UTC(2026, 11, 5) };
    const marker = { ...msg({ recordType: "event", recordId: "e-new", op: "create", by: j.ids.mara, at: Date.UTC(2026, 11, 1), data: { what: "signed in", personId: j.ids.mara } }), messageId: "mac-0123456789~n1", device: "mac-0123456789", seen: {}, format: FORMAT };
    const r = fold([...j.messages.filter((c: any) => c !== self), marker, late], undefined, { rules: true });
    expect(r.refused.map(x => x.change.messageId)).toContain("late-old-1");
    const other = fold([...j.messages.filter((c: any) => c !== self), { ...self, device: "mac-ffffffffff" }], undefined, { rules: true });
    expect(other.refused.some(x => x.change.messageId === self.messageId && /own profession/.test(x.why))).toBe(true);
  });
});

describe("B241 every new line carries its format; a newer format waits and is named", () => {
  it("new changes carry the format; a newer line in B's file waits on A (not refused) and versionProblems names it; read after updating", async () => {
    const { A, B, f } = await twoMacs();
    await A.set.add(A.P(A.danny), "category", "Format check");
    expect((A.d.messages().slice(-1)[0] as any).format).toBe(FORMAT);
    const newer = { ...msg({ recordType: "patient", recordId: "p1", op: "create", by: A.drL, data: { x: 1 } }), messageId: "mac-bbbbbbbbbb~new1", device: "mac-bbbbbbbbbb", seen: {}, format: FORMAT + 1, extra: true };
    append(f, "mac-bbbbbbbbbb.changes", [newer]);
    await A.d.sync();
    expect(shapeProblem(newer)).toBe(NEWER_WHY);
    expect(refusedIds(A.d).has("mac-bbbbbbbbbb~new1")).toBe(false);
    expect(A.d.messages().some(c => c.messageId === "mac-bbbbbbbbbb~new1")).toBe(false);
    expect(A.d.versionProblems()).toEqual([expect.objectContaining({ kind: "newer", device: "mac-bbbbbbbbbb", count: 1 })]);
    expect(A.d.status().server).toBe("online");
  }, T);
  it("an older-format line from a computer that already writes the new format is listed as suspicious", async () => {
    const { A, B, f } = await twoMacs();
    append(f, "mac-bbbbbbbbbb.changes", [{ ...msg({ recordType: "event", recordId: "old-e", op: "create", by: A.drL, data: { what: "note" } }), messageId: "mac-bbbbbbbbbb~old1", device: "mac-bbbbbbbbbb", seen: {} }]);
    await A.d.sync();
    expect(A.d.versionProblems().some(v => v.kind === "older" && v.device === "mac-bbbbbbbbbb")).toBe(true);
  }, T);
});

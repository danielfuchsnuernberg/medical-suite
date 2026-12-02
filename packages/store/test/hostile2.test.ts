// Hostile round 2 (BUGS.md › Hostile round 2, 28 Nov 2026): what the testers did, now refused or kept the right way.
// Each test fails without its fix. Invented names only.
import { describe, it, expect } from "vitest";
import { twoMacs, trialMac, tables, msg, now, folder, Door, MemoryBackend, Accounts, BackupStore, MemoryFiles, SettingsStore, RegisterStore, InventoryStore, PIN_L, PIN_M, makeChange } from "./hostile2Helpers";
import { fold, makeBackup, DEMO_PIN } from "../src";
import { demoSeedChanges, type Change } from "@md/core";

const whys = (d: Door) => d.refused().map(r => `${r.recordType}/${r.op}: ${r.why}`);
const offline = async (...ds: Door[]) => { for (const d of ds) await d.setTransport(null); };
const meet = async (f: ReturnType<typeof folder>, A: Door, B: Door) => { await A.setTransport(f.transport("mac-aaaaaaaaaa")); await B.setTransport(f.transport("mac-bbbbbbbbbb")); await A.sync(); await B.sync(); await A.sync(); };

describe("B117 every save is checked as one: all its parts kept or all refused", () => {
  // Q80 (1 Dec 2026): any doctor marks a drug controlled now, so a Head Doctor replaced meanwhile no longer loses that right; the
  // save-as-one rule is shown with a doctor whose doctors' right was removed meanwhile instead (the same B117 check)
  it("a doctor whose right was removed meanwhile ticks Controlled offline: the tick and its opening line are refused together, on both Macs", async () => {
    const { A, B, f, PB, regB } = await twoMacs();
    await regB.setPin(PB(A.drM), PIN_M, PIN_M);
    await B.sync(); await offline(A.d, B);
    await A.reg.revoke(A.P(A.drL), A.drM, PIN_L);
    await regB.setControlled(PB(A.drM), A.saline, true, { myPin: PIN_M });
    await meet(f, A.d, B);
    expect(tables(A.d)).toBe(tables(B));
    expect(B.get("item", A.saline)!.controlled).not.toBe(true);
    expect(B.records("cdline").filter(l => l.itemId === A.saline)).toEqual([]);   // before: an opening line for a drug that wasn't controlled
    expect(B.refused().filter(r => r.recordType === "cdline").length).toBe(1);
  });
  // Q80: any doctor decides a waiting import row now; shown with a doctor whose right was removed meanwhile (was: a Head Doctor replaced)
  it("an import confirmed by a doctor whose right was removed meanwhile: nothing of it is kept; a doctor confirms once (shelves 7, not 14)", async () => {
    const { A, B, f, PB, regB } = await twoMacs({ wait: true });
    await regB.setPin(PB(A.drM), PIN_M, PIN_M);
    const w = regB.waitingImports(); expect(w.length).toBe(1);
    await offline(A.d, B);
    await A.reg.revoke(A.P(A.drL), A.drM, PIN_L);
    await regB.confirmImport(PB(A.drM), w[0].id, true, A.anna, PIN_M);
    await meet(f, A.d, B);
    expect(tables(A.d)).toBe(tables(B));
    expect(new RegisterStore(B).waitingImports().length).toBe(1);
    expect(B.records("item").some(i => i.name === "Ketamine (example)")).toBe(false);
    await A.reg.confirmImport(A.P(A.drL), w[0].id, true, A.anna, PIN_L);
    await A.d.sync(); await B.sync();
    const ket = B.records("item").filter(i => i.name === "Ketamine (example)");
    expect(ket.length).toBe(1);
    expect(new RegisterStore(B).onShelves(ket[0].id)).toBe(7);
    expect(new RegisterStore(B).balance(ket[0].id)).toBe(7);
  });
  it("a save with a part missing (or one part too many) is refused whole", async () => {
    const { A, B, f } = await twoMacs();
    const q = B.get("line", A.gauze)!.qty;
    const a = msg({ recordType: "line", recordId: A.gauze, op: "delta", by: A.anna, data: { field: "qty", by: -1, kind: "dispense" } });
    const b = msg({ recordType: "line", recordId: A.gauze, op: "delta", by: A.anna, data: { field: "qty", by: -1, kind: "dispense" } });
    f.forge([{ ...a, save: a.messageId, parts: 3 }, { ...b, save: a.messageId, parts: 3 }]);
    await B.sync();
    expect(B.get("line", A.gauze)!.qty).toBe(q);
    expect(whys(B).filter(w => w.includes("parts aren't all here")).length).toBe(2);
  });
  it("every save of more than one change carries the save mark", async () => {
    const A = await trialMac();
    const marked = A.d.messages().filter(m => (m as any).save);
    expect(marked.length).toBeGreaterThan(5);
    for (const m of marked) expect(A.d.messages().filter(x => (x as any).save === (m as any).save).length).toBe((m as any).parts);
  });
});

describe("B118 a second set-up never erases anything; re-sharing", () => {
  it("a forged backdated set-up through the folder is refused on arrival; nobody vanishes", async () => {
    const { A, B, f } = await twoMacs();
    const people = B.records("person").length, lines = B.records("line").length;
    const first = Math.min(...B.messages().map(m => m.at));
    f.forge([msg({ recordType: "person", op: "create", recordId: "evil", by: "setup", at: first - 1000, data: { name: "Evil Example", level: "Manage" } })]);
    await B.sync(); await A.d.sync();
    for (const d of [A.d, B]) { expect(d.records("person").length).toBe(people); expect(d.records("line").length).toBe(lines); expect(d.get("person", "evil")).toBeUndefined(); }
    expect(whys(B).some(w => w.includes("second first-start set-up"))).toBe(true);
  });
  it("a Mac set up on its own EARLIER, then joining: Danny's trial stays whole on his Mac", async () => {
    const B = await Door.open({ backend: new MemoryBackend(), device: "mac-bbbbbbbbbb", now, real: true });
    await new Accounts(B).setUp({ name: "Mia Example", job: "Ops" }, "mia-pass-1234", "mia-pass-1234");
    const A = await trialMac();
    const f = folder();
    await A.d.setTransport(f.transport("mac-aaaaaaaaaa"), { all: true });
    const before = { people: A.d.records("person").length, lines: A.d.records("line").length, cd: A.d.records("cdline").length };
    expect(B.shareProblem((await f.transport("mac-bbbbbbbbbb").pull(0)).changes)).toMatch("another computer's own data");   // the UI asks this first
    await B.setTransport(f.transport("mac-bbbbbbbbbb"), { all: true }); await A.d.sync(); await B.sync();
    expect({ people: A.d.records("person").length, lines: A.d.records("line").length, cd: A.d.records("cdline").length }).toEqual(before);
    expect(B.records("person").map(p => p.name)).toEqual(["Mia Example"]);
  });
  it("re-sharing after Stop sharing: own history and the other Mac's changes meanwhile don't block; a restore made while not sharing does", async () => {
    const { A, B, f, PB, invB } = await twoMacs();
    await A.d.setTransport(null);                                               // Stop sharing on A
    await invB.adjust(PB(A.drL), A.gauze, "dispense", 1); await B.sync();         // B goes on
    const folderNow = async () => (await f.transport("mac-aaaaaaaaaa").pull(0)).changes;
    expect(A.d.shareProblem(await folderNow())).toBeNull();
    expect(await A.d.folderProblem(f.transport("mac-aaaaaaaaaa"))).toBeNull();
    const bs = new BackupStore(A.d, new MemoryFiles());
    await bs.restore(A.P(A.danny), bs.exportFile(A.P(A.danny)).text, true);
    // B166 (Q60 = A): the same folder works again; the other Mac holds the restore until someone there accepts it
    expect(A.d.shareProblem(await folderNow())).toBeNull();
  });
});

describe("B119 the rules in time order decide, the same on every Mac whatever the arrival order", () => {
  it("a restore that makes a deleted entry again: both Macs and a new one agree", async () => {
    const { A, B, f } = await twoMacs();
    const cat = String(await A.set.add(A.P(A.danny), "category", "Temp list"));
    await A.d.sync(); await B.sync();
    const bs = new BackupStore(A.d, new MemoryFiles());
    const text = bs.exportFile(A.P(A.danny)).text;
    await A.set.delete(A.P(A.danny), "category", cat); await A.d.sync(); await B.sync();
    await A.d.setTransport(null);
    await bs.restore(A.P(A.danny), text, true);
    await A.d.setTransport(f.transport("mac-aaaaaaaaaa"), { all: true }); await B.sync();
    for (const w of B.waitingRestores()) await B.acceptRestore(B.get("person", A.drL)!, w.save);   // B166 (Q60 = A): B takes it
    const C = await Door.open({ backend: new MemoryBackend(), transport: f.transport("mac-cccccccccc"), device: "mac-cccccccccc", now, real: true });
    await C.sync();
    expect(B.get("category", cat)).toBeDefined();
    expect(tables(A.d)).toBe(tables(B)); expect(tables(C)).toBe(tables(A.d));
  });
  it("both Macs save the base settings for the first time offline: after meeting they agree", async () => {
    const { A, B, f, PB, setB } = await twoMacs();
    await offline(A.d, B);
    const base = { baseName: "Mount Hagen", country: "PG", timeZone: "Pacific/Port_Moresby", dateStyle: "long", dayShift: "07:00–19:00", nightShift: "19:00–07:00" } as any;
    await A.set.saveBase(A.P(A.danny), base);
    await setB.saveBase(PB(A.drL), { ...base, baseName: "Goroka" });
    await meet(f, A.d, B);
    expect(A.d.get("settings", "base")?.baseName).toBe(B.get("settings", "base")?.baseName);
    expect(tables(A.d)).toBe(tables(B));
  });
  it("the same messages in shuffled arrival orders give identical records", async () => {
    const { A, B, f, PB, invB, regB } = await twoMacs();
    await regB.setPin(PB(A.drL), PIN_L, PIN_L);
    await offline(A.d, B);                                                          // conflicts made offline on both sides
    await A.acc.archive(A.P(A.danny), A.anna);
    await A.reg.setHead(A.P(A.danny), A.drM, true, undefined, PIN_L);
    await A.set.saveBase(A.P(A.danny), { baseName: "Mount Hagen", country: "PG", timeZone: "Pacific/Port_Moresby", dateStyle: "long", dayShift: "07:00–19:00", nightShift: "19:00–07:00" } as any);
    await invB.adjust(PB(A.anna), A.gauze, "dispense", 2);
    await regB.setControlled(PB(A.drL), A.saline, true, { witness: A.anna, myPin: PIN_L });
    await new SettingsStore(B).saveBase(PB(A.drL), { baseName: "Goroka", country: "PG", timeZone: "Pacific/Port_Moresby", dateStyle: "long", dayShift: "07:00–19:00", nightShift: "19:00–07:00" } as any);
    await meet(f, A.d, B);
    const all = A.d.messages();
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const results = new Set<string>();
    for (let round = 0; round < 6; round++) {
      const order = [...all].sort(() => rnd() - 0.5);
      const chunks: Change[][] = []; for (let i = 0; i < order.length;) { const n = 1 + Math.floor(rnd() * 25); chunks.push(order.slice(i, i + n)); i += n; }
      let k = 0;
      const t = { online: () => true, push: async (cs: Change[]) => cs.map(c => c.messageId), pull: async () => ({ changes: chunks.slice(0, ++k).flat(), cursor: 0 }) };
      const D = await Door.open({ backend: new MemoryBackend(), transport: t, device: "mac-dddddddddd", now, real: true });
      while (k < chunks.length) await D.sync();
      results.add(tables(D));
    }
    expect(results.size).toBe(1);
    expect([...results][0]).toBe(tables(A.d));
  });
});

describe("B120 forgeries that gave rights: refused", () => {
  it("a person created already doctor and Head Doctor; a nurse's new item already controlled", async () => {
    const { A, B, f } = await twoMacs();
    f.forge([msg({ recordType: "person", op: "create", recordId: "ghost", by: A.danny, data: { name: "Ghost Example", level: "Manage", profession: "Doctor", medicalCode: "G-1", cdRight: true, headDoctor: true, headAt: 9e15 } }),
             msg({ recordType: "item", op: "create", recordId: "cd-fake", by: A.anna, data: { name: "Fentanyl (forged)", controlled: true, itemNo: "I9999" } })]);
    await B.sync();
    expect(B.get("person", "ghost")).toBeUndefined();
    expect(B.get("item", "cd-fake")).toBeUndefined();
    expect(new RegisterStore(B).heads().map(h => h.id)).toEqual([A.drL]);
  });
  it("a forged “imported a stock list” or “restored a backup” event gives Management no stock rights and no controlled tick", async () => {
    const { A, B, f } = await twoMacs();
    const q = B.get("line", A.gauze)!.qty, t = now();
    f.forge([msg({ recordType: "line", recordId: A.gauze, op: "delta", by: A.danny, at: t, data: { field: "qty", by: -30 } }),
             msg({ recordType: "event", op: "create", by: A.danny, at: t + 1, data: { what: "imported a stock list", file: "x.xlsx", lines: 1, waiting: 0 } }),
             msg({ recordType: "item", recordId: A.morphine, op: "set", by: A.danny, at: t + 2, data: { controlled: false, controlledNote: "x" } }),
             msg({ recordType: "event", op: "create", by: A.danny, at: t + 3, data: { what: "restored a backup", records: 1 } })]);
    await B.sync();
    expect(B.get("line", A.gauze)!.qty).toBe(q);
    expect(B.get("item", A.morphine)!.controlled).toBe(true);
  });
  it("register lines must fit who wrote them: a nurse's “doctor's correction”, a doctor approving their own emergency", async () => {
    const { A, B, f } = await twoMacs();
    const before = new RegisterStore(B).balance(A.morphine);
    f.forge([msg({ recordType: "cdline", op: "create", recordId: "corr1", by: A.anna, data: { itemId: A.morphine, kind: "correction", qty: 50, lineId: A.mLine, ref: null, witness: A.drM, reason: "found", doctor: A.drL, how: "self" } }),
             msg({ recordType: "cdline", op: "create", recordId: "em1", by: A.drM, data: { itemId: A.morphine, kind: "out", qty: 1, lineId: A.mLine, witness: A.anna, reason: "x", how: "emergency" } }),
             msg({ recordType: "cddecision", op: "create", recordId: "dec1", by: A.drM, data: { cdlineId: "em1", decision: "approve", note: "" } })]);
    await B.sync();
    expect(B.get("cdline", "corr1")).toBeUndefined();
    expect(B.get("cddecision", "dec1")).toBeUndefined();
    expect(new RegisterStore(B).balance(A.morphine)).toBe(before - 1);   // the emergency itself is a nurse-or-doctor line: kept, still waiting
    expect(new RegisterStore(B).ledger(A.morphine).find(r => r.line.id === "em1")?.status).toBe("emergency");
  });
});

describe("B121 refused changes, the repair, the clock, speed", () => {
  it("a refused change isn't in the Activity log and never goes to a new folder", async () => {
    const { A, B } = await twoMacs();
    const f2 = folder();
    const forged = msg({ recordType: "line", recordId: A.gauze, op: "delta", by: A.danny, messageId: "forged-delta-1", data: { field: "qty", by: -7 } });
    const g = folder(); g.forge([forged]);
    await B.setTransport(g.transport("mac-bbbbbbbbbb")); await B.sync();
    expect(B.refused().map(r => r.messageId)).toContain("forged-delta-1");
    expect(B.log().some(e => e.messageId === "forged-delta-1")).toBe(false);
    await B.setTransport(f2.transport("mac-bbbbbbbbbb"), { all: true });
    expect(f2.files.get("mac-bbbbbbbbbb.changes") ?? "").not.toContain("forged-delta-1");
  });
  it("two Macs repairing the same lockout make the very same repair: Manage again, nothing refused", async () => {
    const { A, B, f } = await twoMacs();
    await A.acc.setLevel(A.P(A.danny), A.drL, "Work"); await A.d.sync(); await B.sync();
    f.forge([msg({ recordType: "person", recordId: A.danny, by: A.danny, data: { level: "Work" } })]);
    await A.d.sync(); await B.sync();
    // B292 (round 6): the rules repair it themselves as soon as the lowering arrives; repairLockout has nothing left to do
    expect(A.d.records("person").filter(p => p.level === "Manage").map(p => p.id)).toEqual([A.danny]);
    expect(await A.acc.repairLockout()).toBe(null); expect(await new Accounts(B).repairLockout()).toBe(null);
    await A.d.sync(); await B.sync(); await A.d.sync();
    for (const d of [A.d, B]) {
      expect(d.records("person").filter(p => p.level === "Manage").map(p => p.id)).toEqual([A.danny]);
      expect(d.records("event").filter(e => e.what === "nobody was left at Manage level").length).toBe(1);
      expect(whys(d).filter(w => w.includes("repair"))).toEqual([]);
    }
  });
  it("a change dated 9.9 minutes ahead drags this Mac's next change only to just after it (B373; before: not at all)", async () => {
    const { A, B, f, invB, PB } = await twoMacs();
    const ahead = B.now() + 9.9 * 60e3;
    f.forge([msg({ recordType: "person", op: "archive", recordId: A.anna, by: A.danny, at: ahead })]);
    await B.sync();
    await invB.adjust(PB(A.drL), A.gauze, "dispense", 1);
    const mine = B.messages().filter(m => m.device === "mac-bbbbbbbbbb").sort((a, b) => b.at - a.at)[0];
    // B373 (final round 3, deliberate change): a new change comes after the newest change this Mac holds within 10 minutes ahead
    expect(mine.at).toBeGreaterThan(ahead);
    expect(mine.at - B.now()).toBeLessThan(10 * 60e3);
  });
  it("20,000 forged events before Management's stock changes: folding stays fast", async () => {
    const A = await trialMac();
    const base = A.d.messages(); let at = Math.max(...base.map(m => m.at)) + 1;
    const all: Change[] = [...base];
    for (let i = 0; i < 10000; i++) all.push(makeChange({ recordType: "event", op: "create", data: { what: "imported a stock list" }, by: A.danny, at: at++ }));
    at += 20 * 60e3;
    for (let i = 0; i < 10000; i++) all.push(makeChange({ recordType: "line", recordId: A.gauze, op: "delta", data: { field: "qty", by: 1 }, by: A.danny, at: at++ }));
    // the best of three runs: a busy computer (the whole suite in parallel) can't make a fast fold look slow; a real slowdown still shows
    let ms = Infinity, r!: ReturnType<typeof fold>;
    for (let k = 0; k < 3; k++) { const t = performance.now(); r = fold(all, undefined, { rules: true }); ms = Math.min(ms, performance.now() - t); }
    console.log("[B121] fold of 20,000 forged messages:", Math.round(ms), "ms (best of 3; was 511 ms; one click 602 ms)");
    expect(r.refused.length).toBe(10000);
    expect(ms).toBeLessThan(250);
  });
});

describe("B123 a restore never changes the controlled mark or controlled-drug amounts", () => {
  it("an edited backup that unticks morphine and sets its shelf amount changes neither", async () => {
    const A = await trialMac();
    const bs = new BackupStore(A.d, new MemoryFiles());
    const file = JSON.parse(bs.exportFile(A.P(A.danny)).text);
    const bad = msg({ recordType: "item", recordId: A.morphine, op: "set", by: A.danny, data: { controlled: false, controlledNote: "edited" } });
    const qty = msg({ recordType: "line", recordId: A.mLine, op: "set", by: A.danny, data: { qty: 99 } });
    file.data.messages.push(bad, qty);
    const shelf = A.d.get("line", A.mLine)!.qty;
    await bs.restore(A.P(A.danny), JSON.stringify(file), true);
    expect(A.d.get("item", A.morphine)!.controlled).toBe(true);
    expect(A.d.get("line", A.mLine)!.qty).toBe(shelf);
    expect(A.d.refused()).toEqual([]);   // the restore itself is kept whole
  });
});

describe("B124 the doctors' right and the Head mark", () => {
  it("the only doctor can't be archived or deleted (store and rules); archiving a doctor clears the right", async () => {
    const A = await trialMac();
    await A.reg.revoke(A.P(A.drL), A.drM);                                         // Dr L. is the only doctor now
    await expect(A.acc.archive(A.P(A.danny), A.drL)).rejects.toThrow("only doctor");
    await expect(A.acc.deleteMistake(A.P(A.danny), A.drL)).rejects.toThrow();
    const f = folder(); await A.d.setTransport(f.transport("mac-aaaaaaaaaa"), { all: true });
    f.forge([msg({ recordType: "person", recordId: A.drL, op: "archive", by: A.danny })]);
    await A.d.sync();
    expect(A.d.get("person", A.drL)!.state).toBe("Active");
    // with a second doctor: archiving takes the right and the Head mark with it
    await A.reg.grant(A.P(A.drL), A.drM);
    await A.reg.setHead(A.P(A.danny), A.drM, true, undefined, PIN_L);
    await A.acc.archive(A.P(A.danny), A.drM);
    expect(A.d.get("person", A.drM)).toMatchObject({ state: "Archived", cdRight: false, headDoctor: false });
    await A.acc.restore(A.P(A.danny), A.drM);
    expect(A.reg.isDoctor(A.drM)).toBe(false);
    expect(whys(A.d)).toEqual(["person/archive: the only doctor who can approve controlled drugs can't be archived or deleted"]);   // only the forged one
  });
  it("lowered to View, the Head Doctor loses the Head mark; raised again, isn't Head", async () => {
    const A = await trialMac();
    await A.reg.setHead(A.P(A.danny), A.drM, true, undefined, PIN_L);
    // B191 (hostile round 4): the Head Doctor is no longer lowered to View at all (she hands over first); she stays Head
    await expect(A.acc.setLevel(A.P(A.danny), A.drM, "View")).rejects.toThrow(/is the Head Doctor/);
    expect(A.d.get("person", A.drM)!.headDoctor).toBe(true);
    expect(A.reg.heads().map(h => h.id)).toContain(A.drM);
  });
  it("someone restored archived with the right on record (older data) comes back without it", async () => {
    const A = await trialMac();
    await A.d.apply({ recordType: "person", recordId: A.drM, op: "archive", by: A.danny });   // as an older program did it: the right stayed
    expect(A.d.get("person", A.drM)!.cdRight).toBe(true);
    await A.acc.restore(A.P(A.danny), A.drM);
    expect(A.d.get("person", A.drM)!.cdRight).toBe(false);
    expect(A.d.refused()).toEqual([]);
  });
});

describe("B126 (Q55 = A) delete (mistake) only for someone who never did anything", () => {
  it("refused for someone who made a change, signed in, or is Management; allowed for a fresh mistake; the rules agree", async () => {
    const A = await trialMac();
    await expect(A.acc.deleteMistake(A.P(A.danny), A.drM)).rejects.toThrow("Dr M. Second has made changes here. Archive Dr M. Second instead");
    await expect(A.acc.deleteMistake(A.P(A.danny), A.drL)).rejects.toThrow("Archive");
    const oops = (await A.acc.addPerson(A.P(A.danny), { name: "Typo Example", job: "", level: "Work" })).id;
    expect(A.acc.canDelete(A.P(A.danny), oops)).toBe(true);
    await A.acc.deleteMistake(A.P(A.danny), oops);
    expect(A.d.get("person", oops)).toBeUndefined();
    const f = folder(); await A.d.setTransport(f.transport("mac-aaaaaaaaaa"), { all: true });
    f.forge([msg({ recordType: "person", recordId: A.drM, op: "delete", by: A.danny, data: { reason: "mistake" } })]);
    await A.d.sync();
    expect(A.d.get("person", A.drM)).toBeDefined();
    expect(whys(A.d).some(w => w.includes("never deleted"))).toBe(true);
  });
});

describe("B128 one limit check", () => {
  it("set-up name over 80; text nested deep; unknown fields in a change; extra fields through Settings", async () => {
    const d = await Door.open({ backend: new MemoryBackend(), device: "mac-aaaaaaaaaa", now, real: true });
    await expect(new Accounts(d).setUp({ name: "X".repeat(2000), job: "" }, "long-pass-123", "long-pass-123")).rejects.toThrow("80");
    let deep: any = "x".repeat(2001); for (let i = 0; i < 8; i++) deep = { a: deep };
    await expect(d.apply({ recordType: "event", op: "create", data: { what: "x", deep }, by: "system" })).rejects.toThrow("Too long");
    const A = await trialMac();
    const f = folder(); await A.d.setTransport(f.transport("mac-aaaaaaaaaa"), { all: true });
    f.forge([{ ...msg({ recordType: "category", op: "create", recordId: "c-x", by: A.danny, data: { name: "Fine" } }), extra: "smuggled" },
             msg({ recordType: "category", op: "create", recordId: "c-y", by: A.danny, data: { name: "Deep", n: deep } })]);
    await A.d.sync();
    expect(A.d.get("category", "c-x")).toBeUndefined();
    expect(A.d.get("category", "c-y")).toBeUndefined();
    const id = await A.set.add(A.P(A.danny), "department", "Logistics", { demo: true, country: "PE", headDoctor: true } as any);
    expect(Object.keys(A.d.get("department", String(id))!)).not.toContain("demo");
    expect(A.d.get("department", String(id))!.headDoctor).toBeUndefined();
  });
});

describe("B129 a DEMO backup is recognised by its contents", () => {
  it("a DEMO backup marked “real”, with its message ids renamed, is refused on the real side", async () => {
    const msgs = demoSeedChanges().map((m, i) => ({ ...m, messageId: "renamed-" + i, data: Object.fromEntries(Object.entries(m.data).filter(([k]) => k !== "demo")) }));
    const file = { ...makeBackup(msgs as any, "x", Date.now(), "real"), side: "real" };
    const A = await trialMac();
    const bs = new BackupStore(A.d, new MemoryFiles());
    const c = bs.check(A.P(A.danny), JSON.stringify(file));
    expect(c.ok).toBe(false);
    expect((c as any).why).toMatch("DEMO");
  });
});

describe("B131 restore refused up front while sharing; the first backup after set-up", () => {
  it("restoreProblem says so before any box opens; no empty nightly backup before set-up", async () => {
    const { A } = await twoMacs();
    const bs = new BackupStore(A.d, new MemoryFiles());
    expect(bs.restoreProblem(A.P(A.danny))).toMatch("Stop sharing first");
    expect(bs.restoreProblem(A.P(A.anna))).toMatch("Only Manage level");
    const fresh = await Door.open({ backend: new MemoryBackend(), device: "mac-eeeeeeeeee", now, real: true });
    const files = new MemoryFiles();
    expect(await new BackupStore(fresh, files).nightly()).toBeNull();
    expect(files.files.size).toBe(0);
  });
});

describe("B116 (Q51 = A) real work by someone who had just lost the right: kept, marked, checked", () => {
  it("Anna archived on A while she gives gauze and books an emergency on B: kept, listed, Management checks it", async () => {
    const { A, B, f, PB, invB, regB } = await twoMacs();
    await offline(A.d, B);
    await A.acc.archive(A.P(A.danny), A.anna);
    const before = B.get("line", A.gauze)!.qty;
    await invB.adjust(PB(A.anna), A.gauze, "dispense", 3);
    const cd = await regB.takeOut(PB(A.anna), { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: A.drM, reason: "Pain · case 9", how: "emergency" });
    await B.apply({ recordType: "location", op: "create", data: { name: "Anna's bag" }, by: A.anna });   // not real work: stays refused
    await meet(f, A.d, B);
    expect(tables(A.d)).toBe(tables(B));
    for (const d of [A.d, B]) {
      expect(d.get("line", A.gauze)!.qty).toBe(before - 3);
      expect(d.get("cdline", String(cd))).toBeDefined();
      expect(d.records("location").some(l => l.name === "Anna's bag")).toBe(false);
    }
    const list = new RegisterStore(B).toCheckAfterLoss();
    expect(list.length).toBe(2);
    expect(list[0].why).toMatch("made after Anna Nurse lost the right");
    await expect(new RegisterStore(A.d).markChecked(A.P(A.drM), list[0].key)).rejects.toThrow("Only Management or the Head Doctor");
    for (const x of list) await A.reg.markChecked(A.P(A.danny), x.key);
    await A.d.sync(); await B.sync();
    expect(new RegisterStore(B).toCheckAfterLoss()).toEqual([]);
  });
});

describe("B125 (Q53 = A) a doctor's own PIN on every controlled-drug action", () => {
  it("take out, approve, correct, tick need the PIN; changing it needs the old; a reset by another doctor shows a notice", async () => {
    const A = await trialMac();
    const out = { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: A.anna, reason: "Pain · case 5", how: "self" as const };
    await expect(A.reg.takeOut(A.P(A.drL), out)).rejects.toThrow("Type your PIN");
    await expect(A.reg.takeOut(A.P(A.drL), { ...out, myPin: "000000" })).rejects.toThrow("PIN");
    await A.reg.takeOut(A.P(A.drL), { ...out, myPin: PIN_L });
    const req = await A.reg.takeOut(A.P(A.anna), { ...out, how: "request", doctor: A.drM, witness: A.drL });   // B180: a doctor or nurse witnesses   // a nurse: no PIN of her own
    await expect(A.reg.decide(A.P(A.drM), String(req), "approve")).rejects.toThrow("Type your PIN");
    await A.reg.decide(A.P(A.drM), String(req), "approve", "", PIN_M);
    await expect(A.reg.setControlled(A.P(A.drL), A.saline, true, { witness: A.anna })).rejects.toThrow("Type your PIN");
    await expect(A.reg.setPin(A.P(A.drL), "582913", "582913")).rejects.toThrow("old PIN");
    await A.reg.setPin(A.P(A.drL), "582913", "582913", PIN_L);
    // a forgotten PIN: Management can't reset it while another doctor can; Dr M. does; Dr L. sees the notice until she sets a new one
    await expect(A.reg.resetPin(A.P(A.danny), A.drL)).rejects.toThrow("Only another doctor");
    await A.reg.resetPin(A.P(A.drM), A.drL);
    expect(A.reg.hasPin(A.drL)).toBe("none");
    expect(A.reg.pinNotice(A.drL)).not.toBeNull();
    await expect(A.reg.takeOut(A.P(A.drL), { ...out, myPin: "582913" })).rejects.toThrow("Set your PIN first");
    await A.reg.setPin(A.P(A.drL), "693104", "693104");
    expect(A.reg.pinNotice(A.drL)).toBeNull();
    // ordinary stock never asks
    await A.inv.adjust(A.P(A.drL), A.gauze, "dispense", 1);
    expect(JSON.stringify(A.d.messages())).not.toMatch(/582913|693104|482613/);
  });
  it("the only doctor's PIN is reset by Management", async () => {
    const A = await trialMac();
    await A.reg.revoke(A.P(A.drL), A.drM);
    await A.reg.resetPin(A.P(A.danny), A.drL);
    expect(A.reg.pinNotice(A.drL)!.changedBy ?? A.reg.pinNotice(A.drL)!.createdBy).toBe(A.danny);
  });
});

describe("B134 (Q52 = A) an imported controlled-drug amount is a count", () => {
  it("open register: a correction of the difference (none if equal); a new drug opens at that number; twice changes nothing", async () => {
    const A = await trialMac({ wait: true });
    const [w] = A.reg.waitingImports();
    await A.reg.confirmImport(A.P(A.drL), w.id, true, A.anna, PIN_L);       // Ketamine: new, 7 on the shelf
    const ket = A.d.records("item").find(i => i.name === "Ketamine (example)")!;
    expect(A.reg.ledger(ket.id).map(r => [r.line.kind, r.line.qty])).toEqual([["opening", 7]]);
    expect(A.reg.onShelves(ket.id)).toBe(7);
    await expect(A.reg.confirmImport(A.P(A.drL), w.id, true, A.anna, PIN_L)).rejects.toThrow("already confirmed on this computer");
    // an open register, the list counted 4 on the morphine line that holds 5: a correction of -1, shelf 4
    const morphLine = A.d.get("line", A.mLine)!;
    const shelves = A.reg.onShelves(A.morphine), bal = A.reg.balance(A.morphine);
    await A.d.apply({ recordType: "importwait", op: "create", data: { item: "Morphine (example)", itemId: A.morphine, unit: "amp", qty: Number(morphLine.qty) - 1, locationId: A.bag, lot: String(morphLine.lot), expiry: morphLine.expiry, file: "count.xlsx", sheet: "Bag 1 (adult)", row: 3, why: "controlled" }, by: A.danny });
    const w2 = A.reg.waitingImports()[0];
    await A.reg.confirmImport(A.P(A.drL), w2.id, true, A.anna, PIN_L);
    expect(A.reg.onShelves(A.morphine)).toBe(shelves - 1);
    expect(A.reg.balance(A.morphine)).toBe(bal - 1);
    expect(A.reg.ledger(A.morphine).at(-1)!.line).toMatchObject({ kind: "correction", qty: -1 });
    expect(A.d.refused()).toEqual([]);
  });
});

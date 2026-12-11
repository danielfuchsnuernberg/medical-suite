// Hostile round 4, fixer "rules": B190–B209, B235 (rules engine, arrivals, door). Repros from scratchpad/hunt4. Invented names only.
import { describe, it, expect } from "vitest";
import { twoMacs, trialMac, folder, msg, now, setClock, clock, tables, Door, MemoryBackend, Accounts, RegisterStore, InventoryStore, BackupStore, MemoryFiles, PIN_L, nurse2 } from "./hostile2Helpers";
import { fold } from "../src";
import { MAX_REFUSALS, trimRefusals } from "../src/door";
import { noteCountKey, MAX_REFUSED_STORED } from "../src/incoming";
import { headDoctors, type Change } from "@md/core";

const T = 120_000;
const DAY = 86_400_000;
const heads = (r: ReturnType<typeof fold>) => headDoctors([...r.records.get("person")!.values()] as any).map((p: any) => p.id);
const refusedIn = (r: ReturnType<typeof fold>, m: { messageId: string }) => r.refused.some(x => x.change.messageId === m.messageId);
const backendOf = (d: Door) => (d as any).o.backend as MemoryBackend;
const append = (f: ReturnType<typeof folder>, file: string, lines: unknown[]) => f.files.set(file, (f.files.get(file) ?? "") + lines.map(l => JSON.stringify(l)).join("\n") + "\n");

describe("B190 only the Head Doctor hands the Head mark over", () => {
  it("a doctor who isn't Head, or a Work nurse, 'handing over' a mark she never had: refused (fold and through the folder)", async () => {
    const A = await trialMac();
    const h1 = [{ ...msg({ recordType: "person", recordId: A.drM, op: "set", data: { headDoctor: false }, by: A.drM }), save: "hj1", parts: 2 },
      { ...msg({ recordType: "person", recordId: A.drM, op: "set", data: { headDoctor: true, headAt: now() }, by: A.drM }), save: "hj1", parts: 2 }];
    expect(heads(fold([...A.d.messages(), ...h1] as Change[], undefined, { rules: true }))).toEqual([A.drL]);
    const h2 = [{ ...msg({ recordType: "person", recordId: A.anna, op: "set", data: { headDoctor: false }, by: A.anna }), save: "hj2", parts: 2 },
      { ...msg({ recordType: "person", recordId: A.drM, op: "set", data: { headDoctor: true, headAt: now() }, by: A.anna }), save: "hj2", parts: 2 }];
    expect(heads(fold([...A.d.messages(), ...h2] as Change[], undefined, { rules: true }))).toEqual([A.drL]);
  }, T);
  it("H3 the forged save in Mac B's file is refused on A; a real handover with the Head's PIN still works", async () => {
    const { A, f } = await twoMacs();
    const save = "mac-bbbbbbbbbb~hj3";
    append(f, "mac-bbbbbbbbbb.changes", [{ ...msg({ recordType: "person", recordId: A.anna, op: "set", data: { headDoctor: false }, by: A.anna, device: "mac-bbbbbbbbbb" }), messageId: save, save, parts: 2 },
      { ...msg({ recordType: "person", recordId: A.drM, op: "set", data: { headDoctor: true, headAt: now() }, by: A.anna, device: "mac-bbbbbbbbbb" }), messageId: "mac-bbbbbbbbbb~hj3b", save, parts: 2 }]);
    await A.d.sync();
    expect(A.reg.heads().map(p => p.id)).toEqual([A.drL]);
    await A.reg.setHead(A.P(A.danny), A.drM, true, undefined, PIN_L);
    expect(A.reg.heads().map(p => p.id)).toEqual([A.drM]);
  }, T);
  it("(B191 rules part) the Head Doctor who may approve is never lowered to View by Management", async () => {
    const A = await trialMac();
    const m = msg({ recordType: "person", recordId: A.drL, op: "set", data: { level: "View" }, by: A.danny });
    expect(refusedIn(fold([...A.d.messages(), m] as Change[], undefined, { rules: true }), m)).toBe(true);
  }, T);
});

async function restoreOnA() {
  const env = await twoMacs();
  const { A, B, f } = env;
  const cat = String(await A.set.add(A.P(A.danny), "category", "Temp list"));
  await A.d.sync(); await B.sync();
  const bs = new BackupStore(A.d, new MemoryFiles());
  const text = bs.exportFile(A.P(A.danny)).text;
  await A.set.delete(A.P(A.danny), "category", cat); await A.d.sync(); await B.sync();
  await A.d.setTransport(null);
  await bs.restore(A.P(A.danny), text, true);
  await A.d.setTransport(f.transport("mac-aaaaaaaaaa"), { all: true }); await B.sync();
  return { ...env, cat };
}

describe("B192 only this Mac's own kept answers release a held restore", () => {
  it("R1/R2 a forged accept claiming Mac B (old id; by a Work nurse or nobody) is refused as not made here; the restore stays held", async () => {
    for (const by of ["anna", "nobody-at-all"]) {
      const { A, B, f, cat } = await restoreOnA();
      const w = B.waitingRestores(); expect(w.length).toBe(1);
      f.forge([msg({ recordType: "event", recordId: "ev-forge", op: "create", data: { what: "accepted a restore", save: w[0].save }, by: by === "anna" ? A.anna : by, device: "mac-bbbbbbbbbb", messageId: "forged-accept-" + by })]);
      await B.sync();
      expect(B.waitingRestores().length).toBe(1);
      expect(B.get("category", cat)).toBeUndefined();
      // round 5 (B244): B reads it as A does (here it waits for B's own file, as a relayed copy); named as "same name", never taken as B's own
      expect(B.sameNameChanges()).toBeGreaterThan(0);
      expect(B.log().some(e => e.messageId === "forged-accept-" + by)).toBe(false);
    }
  }, T);
  it("R3 a forged accept never overrides B's refusal; an answer by a Work nurse on B itself is refused by the rules and releases nothing", async () => {
    const { A, B, f, cat } = await restoreOnA();
    const w = B.waitingRestores();
    await B.apply({ recordType: "event", op: "create", data: { what: "accepted a restore", save: w[0].save }, by: A.anna });   // straight through the door
    expect(B.get("category", cat)).toBeUndefined();
    expect(B.waitingRestores().length).toBe(1);
    await B.refuseRestore(B.get("person", A.drL)!, w[0].save);
    f.forge([msg({ recordType: "event", recordId: "ev-forge-3", op: "create", data: { what: "accepted a restore", save: w[0].save }, by: A.drL, device: "mac-bbbbbbbbbb", messageId: "mac-bbbbbbbbbb~forged3" })]);
    await B.sync();
    expect(B.get("category", cat)).toBeUndefined();
  }, T);
});

describe("B193 every restore made elsewhere is held", () => {
  it("R4 old-style ids, R5 dated before B's first own change: both held", async () => {
    for (const kind of ["old", "early"]) {
      const { A, B, f } = await twoMacs();
      const cat = String(await A.set.add(A.P(A.danny), "category", "Temp " + kind));
      await A.d.sync(); await B.sync();
      const firstB = Math.min(...B.messages().filter(c => c.device === "mac-bbbbbbbbbb").map(c => c.at));
      const at = kind === "early" ? firstB - 5 : now();
      const save = kind === "old" ? "old-style-save" : "mac-aaaaaaaaaa~bk5";
      const ids = kind === "old" ? ["rs-1", "rs-2"] : ["mac-aaaaaaaaaa~bk5", "mac-aaaaaaaaaa~bk5b"];
      append(f, "mac-aaaaaaaaaa.changes", [
        { ...msg({ recordType: "category", recordId: cat, op: "archive", data: { reason: "restore" }, by: A.danny, device: "mac-aaaaaaaaaa", at }), messageId: ids[0], save, parts: 2 },
        { ...msg({ recordType: "event", recordId: "rs-ev-" + kind, op: "create", data: { what: "restored a backup", records: 1 }, by: A.danny, device: "mac-aaaaaaaaaa", at: at + 1 }), messageId: ids[1], save, parts: 2 }]);
      await B.sync();
      expect(B.waitingRestores().length).toBe(1);
      expect(B.get("category", cat)!.state).toBe("Active");
    }
  }, T);
  it("R6 a save labelled 'imported a stock list' that sets a line's amount gives Management (not clinical) no stock right", async () => {
    const { A, B, f } = await twoMacs();
    const before = B.get("line", A.gauze)!.qty;
    const save = "mac-aaaaaaaaaa~im6";
    append(f, "mac-aaaaaaaaaa.changes", [
      { ...msg({ recordType: "line", recordId: A.gauze, op: "set", data: { qty: 0 }, by: A.danny, device: "mac-aaaaaaaaaa" }), messageId: save, save, parts: 2 },
      { ...msg({ recordType: "event", recordId: "im-ev6", op: "create", data: { what: "imported a stock list", file: "x.xlsx" }, by: A.danny, device: "mac-aaaaaaaaaa" }), messageId: "mac-aaaaaaaaaa~im6b", save, parts: 2 }]);
    await B.sync();
    expect(B.get("line", A.gauze)!.qty).toBe(before);
  }, T);
  it("D1 a copy of Mac B with the same name: its changes (a restore too) are refused on B and named; a new Mac joining takes a restore", async () => {
    const { A, B, f } = await twoMacs();
    const cat = String(await A.set.add(A.P(A.danny), "category", "Temp D1"));
    await A.d.sync(); await B.sync();
    const be = backendOf(B), be2 = new MemoryBackend();
    be2.changes = new Map(be.changes); be2.meta = JSON.parse(JSON.stringify(be.meta)); be2.outbox = new Set();
    const C = await Door.open({ backend: be2, transport: f.transport("mac-bbbbbbbbbb"), device: "mac-bbbbbbbbbb", now, real: true });
    await C.sync();
    const bs = new BackupStore(C, new MemoryFiles());
    const text = bs.exportFile(C.get("person", A.drL)!).text;
    await A.set.delete(A.P(A.danny), "category", cat); await A.d.sync(); await C.sync();
    await C.setTransport(null);
    await bs.restore(C.get("person", A.drL)!, text, true);
    await C.setTransport(f.transport("mac-bbbbbbbbbb")); await C.sync(); await B.sync(); await A.d.sync();
    expect(B.get("category", cat)).toBeUndefined();
    expect(B.sameNameChanges()).toBeGreaterThan(0);
    expect(B.waitingRestores().length).toBe(1);   // round 5 (B244): B reads the copy's changes as A does: its restore waits on B too
    expect(B.capWarnings().some(w => w.limit === "same name")).toBe(true);
    expect(A.d.waitingRestores().length).toBe(1);   // A holds it (made elsewhere)
    // a brand-new Mac joining the folder takes what is there, the restore too
    const N = await Door.open({ backend: new MemoryBackend(), transport: f.transport("mac-nnnnnnnnnn"), device: "mac-nnnnnnnnnn", now, real: true });
    await N.sync();
    expect(N.waitingRestores()).toEqual([]);
  }, T);
  it("a Mac whose data was put back from an older state takes its own later changes back from the folder (not refused as a copy)", async () => {
    const { A, B } = await twoMacs();
    const early = [...backendOf(B).changes.values()];
    // B293 (round 6): a note of a kind the program writes (made-up kinds are refused now)
    const later = await B.apply({ recordType: "event", op: "create", data: { what: "signed in", personId: A.drL }, by: A.drL });
    await B.sync();
    const be = backendOf(B); await be.replace(early);
    const B2 = await Door.open({ backend: be, transport: (B as any).o.transport, device: "mac-bbbbbbbbbb", now, real: true });
    await B2.sync();
    expect(B2.records("event").some(e => e.id === later.recordId)).toBe(true);
    expect(B2.sameNameChanges()).toBe(0);
  }, T);
});

describe("B194 a save's parts come only from its own computer's file", () => {
  it("R7/R8 one forged extra part (a restore note, or a plain note) can't cancel Danny's archive of Dr M on either Mac", async () => {
    for (const what of ["restored a backup", "note"]) {
      const { A, B, f } = await twoMacs();
      await A.acc.archive(A.P(A.danny), A.drM);
      const parts = A.d.messages().filter(c => c.recordId === A.drM && (c as any).save);
      const last = parts[parts.length - 1] as any;
      await A.d.sync(); await B.sync();
      f.forge([{ messageId: "mac-aaaaaaaaaa~extra", at: last.at, by: A.danny, app: "MD", recordType: "event", recordId: "ev-x", op: "create", data: { what, records: 0 }, device: "mac-aaaaaaaaaa", save: last.save, parts: last.parts }]);
      await A.d.sync(); await B.sync();
      expect(A.d.get("person", A.drM)!.state).toBe("Archived");
      expect(B.get("person", A.drM)!.state).toBe("Archived");
      expect(B.waitingRestores()).toEqual([]);
    }
  }, T);
});

describe("B195 no stack overflow with a big folder", () => {
  it("200,000 junk lines: sharing goes on and Mac B's next note arrives", async () => {
    const { A, B, f } = await twoMacs();
    const at = Math.max(...A.d.messages().map(c => c.at)) - 5;
    const lines: string[] = [];
    for (let i = 0; i < 200_000; i++) lines.push(`{"messageId":"z${i}","at":${at},"by":"x","recordType":"category","recordId":"c","op":"set","data":{}}`);
    f.files.set("mac-ffffffffff.changes", lines.join("\n") + "\n");
    await A.d.sync();
    expect(A.d.status().server).toBe("online");
    const ev = await B.apply({ recordType: "event", op: "create", data: { what: "signed in", personId: A.drL }, by: A.drL });   // B293 (round 6): a kind the program writes
    await B.sync(); await A.d.sync();
    expect(A.d.status().server).toBe("online");
    expect(A.d.messages().some(m => m.messageId === ev.messageId)).toBe(true);
  }, 300_000);
});

describe("B196, B197 limits count only what the rules keep; alerts, loadings and saves are never capped", () => {
  it("C1 60,000 junk notes claiming Mac B (refused by the rules) don't use B's allowance; B's real note arrives; refused ones are stored only up to their limit", async () => {
    const { A, B, f } = await twoMacs();
    const lastB = Math.max(...B.messages().filter(c => c.device === "mac-bbbbbbbbbb").map(c => c.at));
    const lines: unknown[] = [];
    for (let i = 0; i < 60_000; i++) lines.push({ messageId: "junk-" + i, at: lastB - 1, by: "nobody", app: "MD", recordType: "event", recordId: "j" + i, op: "create", data: { what: "x" }, device: "mac-bbbbbbbbbb" });
    f.forge(lines);
    await A.d.sync();
    expect(A.d.messages().filter(m => m.messageId.startsWith("junk-")).length).toBe(MAX_REFUSED_STORED);
    const ev = await B.apply({ recordType: "event", op: "create", data: { what: "signed in", personId: A.drL }, by: A.drL });   // B293 (round 6): a kind the program writes
    await B.sync(); await A.d.sync();
    expect(A.d.messages().some(m => m.messageId === ev.messageId)).toBe(true);
    expect(A.d.capWarnings().some(w => w.limit === "refused")).toBe(true);   // B197: Management is told
  }, 300_000);
  it("D1 20,000 sign-ins from Mac B, then a stock-list loading and a PIN-reset notice there: both reach A", async () => {
    const { A, B, f } = await twoMacs();
    const be = backendOf(B);
    const t0 = now();
    const evs: Change[] = [];
    for (let i = 0; i < 20_000; i++) evs.push({ messageId: `mac-bbbbbbbbbb~si${i}`, at: t0 + i, by: A.drL, app: "MD", recordType: "event", recordId: `si-${i}`, op: "create", data: { what: "signed in", personId: A.drL }, device: "mac-bbbbbbbbbb", seen: {} } as Change);
    await be.commit(evs, { toOutbox: true });
    const B2 = await Door.open({ backend: be, transport: f.transport("mac-bbbbbbbbbb"), device: "mac-bbbbbbbbbb", now, real: true });
    await B2.sync(); await A.d.sync();
    const inv = new InventoryStore(B2, { trial: true });
    const plan = { sheets: [{ name: "Bag 1 (adult)", target: { kind: "place", id: A.bag }, rows: [{ key: "x#2", sheet: "Bag 1 (adult)", row: 2, item: "Splint (example)", itemId: null, unit: "pc", qty: 2, month: "May", lot: "", expiry: null, required: 2, waits: null, blocking: false }] }], load: 1, waiting: 0, newItems: 1, newBags: [], skipped: 0 };
    await inv.loadImport(B2.get("person", A.drL)!, plan as any, "bags.xlsx", 0);
    await B2.apply({ recordType: "event", op: "create", data: { what: "PIN reset", personId: A.drM }, by: A.drL });
    await B2.sync(); await A.d.sync();
    expect(!!A.d.records("item").find(i => i.name === "Splint (example)")).toBe(true);
    expect(A.d.records("event").some(e => e.what === "PIN reset")).toBe(true);
    expect(A.d.refused().filter(r => /too many/.test(r.why))).toEqual([]);
  }, 300_000);
  it("what counts: a 'signed in' note once per person, day and computer; alerts and parts of a save never", () => {
    const base = { app: "MD", recordType: "event", recordId: "e", op: "create", by: "p1", device: "mac-x" } as any;
    const a = noteCountKey({ ...base, messageId: "1", at: 1000, data: { what: "signed in", personId: "p1" } });
    const b = noteCountKey({ ...base, messageId: "2", at: 5000, data: { what: "signed in", personId: "p1" } });
    const c = noteCountKey({ ...base, messageId: "3", at: 1000 + DAY, data: { what: "signed in", personId: "p1" } });
    expect(a).toBe(b); expect(c).not.toBe(a);
    for (const what of ["wrong password", "PIN reset", "Head Doctor named without handover", "imported a stock list", "restored a backup", "accepted a restore"]) expect(noteCountKey({ ...base, messageId: "4", at: 1, data: { what } })).toBeNull();
    expect(noteCountKey({ ...base, messageId: "5", at: 1, data: { what: "x" }, save: "s", parts: 2 })).toBeNull();
    expect(noteCountKey({ ...base, messageId: "6", at: 1, data: { what: "x" } })).toBe("6");
  });
});

describe("B198 the real-refusal list keeps the newest, and one source can't fill it", () => {
  it("C2 10,000 forged pairs, then a real forgery: it is named", async () => {
    const { A, f } = await twoMacs();
    const lines: unknown[] = [];
    const at = Math.max(...A.d.messages().map(c => c.at)) - 10;
    for (let i = 0; i < MAX_REFUSALS; i++) {
      lines.push({ messageId: "pair-" + i, at, by: "nobody", app: "MD", recordType: "event", recordId: "p" + i, op: "create", data: { what: "a" }, device: "mac-ffffffffff" });
      lines.push({ messageId: "pair-" + i, at, by: "nobody", app: "MD", recordType: "event", recordId: "p" + i, op: "create", data: { what: "b" }, device: "mac-ffffffffff" });
    }
    f.forge(lines);
    await A.d.sync();
    const own = A.d.messages().find(c => c.recordType === "location")!;
    f.files.set("mac-eeeeeeeeee.changes", JSON.stringify({ ...own, data: { ...own.data, name: "Forged store" } }) + "\n");
    await A.d.sync();
    expect(A.d.refused().some(r => r.messageId === own.messageId)).toBe(true);
    expect(A.d.refusalsMore).toBeGreaterThan(0);
    expect(A.d.refusals.some(r => r.messageId === "pair-0")).toBe(true);   // the oldest stay too
  }, T);
  it("trimRefusals keeps the oldest quarter and the newest of each source", () => {
    const list = Array.from({ length: 100 }, (_, i) => ({ messageId: "m" + i, by: "", recordType: "", op: "", at: i, why: "x", source: i < 90 ? "a" : "b" }));
    const t = trimRefusals(list, 40, 20);
    expect(t.list.map(r => r.messageId)).toContain("m0");
    expect(t.list.map(r => r.messageId)).toContain("m89");
    expect(t.list.map(r => r.messageId)).toContain("m99");
    expect(t.list.length).toBe(30);
  });
});

describe("B199 a controlled drug is changed only by the Head Doctor", () => {
  it("F1 a nurse's forged rename or archive of Morphine is refused; the Head Doctor's rename is kept; notSameDrug is the Head's", async () => {
    const A = await trialMac();
    const ren = msg({ recordType: "item", recordId: A.morphine, op: "set", data: { name: "Vitamin C (example)", unit: "tab" }, by: A.anna, device: "mac-ffffffffff" });
    const arch = msg({ recordType: "item", recordId: A.morphine, op: "archive", by: A.anna, device: "mac-ffffffffff" });
    const head = msg({ recordType: "item", recordId: A.morphine, op: "set", data: { name: "Morphine 10mg (example)" }, by: A.drL });
    const nsd = msg({ recordType: "item", recordId: A.saline, op: "set", data: { notSameDrug: [A.morphine] }, by: A.anna });
    for (const m of [ren, arch, nsd]) expect(refusedIn(fold([...A.d.messages(), m] as Change[], undefined, { rules: true }), m)).toBe(true);
    expect(refusedIn(fold([...A.d.messages(), head] as Change[], undefined, { rules: true }), head)).toBe(false);
  }, T);
});

describe("B200 a waiting controlled-drug row is decided only by the Head Doctor", () => {
  it("E1 Management (not a doctor) discards or rewrites it: refused", async () => {
    const A = await trialMac({ wait: true });
    const w = A.reg.waitingImports()[0];
    const drop = msg({ recordType: "importwait", recordId: w.id, op: "archive", data: { decided: "ordinary" }, by: A.danny });
    const rew = msg({ recordType: "importwait", recordId: w.id, op: "set", data: { why: null, item: "Vitamin C (example)", qty: 70 }, by: A.danny });
    for (const m of [drop, rew]) expect(refusedIn(fold([...A.d.messages(), m] as Change[], undefined, { rules: true }), m)).toBe(true);
  }, T);
});

describe("B201 the 72 hours run from the first loss still in force", () => {
  it("W1 lowered to View and back on day 10 doesn't restart the window for the doctors' right lost on day 0", async () => {
    const A = await trialMac();
    const base = Math.max(...A.d.messages().map(c => c.at)) + 1000;
    const lose = msg({ recordType: "person", recordId: A.drM, op: "set", data: { cdRight: false }, by: A.drL, at: base });
    const small = msg({ recordType: "person", recordId: A.drM, op: "set", data: { level: "View" }, by: A.danny, at: base + 10 * DAY });
    const back = msg({ recordType: "person", recordId: A.drM, op: "set", data: { level: "Work" }, by: A.danny, at: base + 10 * DAY + 1000 });
    const line = msg({ recordType: "cdline", recordId: "cd-w1", op: "create", data: { kind: "opening", itemId: A.morphine, lineId: A.mLine, qty: 0, witness: A.anna, doctor: A.drM, reason: "x" }, by: A.drM, at: base + 11 * DAY });
    const r = fold([...A.d.messages(), lose, small, back, line] as Change[], undefined, { rules: true });
    // Q68 = A (changed deliberately, 30 Nov 2026): a register line is kept however late, marked with the days since the FIRST loss (day 0)
    expect(refusedIn(r, line)).toBe(false);
    expect(r.toCheck.find(x => x.messageIds.includes(line.messageId))!.daysLate).toBe(11);
    // within 3 days of the first loss: kept and listed
    const line2 = { ...line, messageId: "cd-w1b", recordId: "cd-w1b", at: base + 2 * DAY };
    const r2 = fold([...A.d.messages(), lose, line2] as Change[], undefined, { rules: true });
    expect(r2.toCheck.some(x => x.messageIds.includes("cd-w1b"))).toBe(true);
  }, T);
});

describe("B202 every change carries a seen mark", () => {
  it("S1 the archiving Mac had never changed people: the clock-back Mac's change is still moved after the archive and refused", async () => {
    const { A, B, f, accB } = await twoMacs();
    const mo = (await A.acc.addPerson(A.P(A.danny), { name: "Mo Manager", job: "Ops", level: "Manage" })).id;
    await A.d.sync(); await B.sync();
    await A.d.setTransport(null); await B.setTransport(null);
    for (let i = 0; i < 7220; i++) now();
    await accB.archive(B.get("person", A.drL)!, mo);
    const archAt = Math.max(...B.messages().filter(c => c.recordType === "person" && c.op === "archive").map(c => c.at));
    const real = now();
    setClock(archAt - 3600e3);
    await A.acc.setLevel(A.P(mo), A.anna, "Manage");
    const ch = A.d.messages().filter(c => c.recordType === "person" && c.recordId === A.anna).pop() as any;
    setClock(real);
    expect(ch.seen).toBeDefined();
    await A.d.setTransport(f.transport("mac-aaaaaaaaaa")); await B.setTransport(f.transport("mac-bbbbbbbbbb")); await A.d.sync(); await B.sync(); await A.d.sync();
    expect(B.get("person", A.anna)!.level).toBe("Work");
    expect(A.d.get("person", A.anna)!.level).toBe("Work");
  }, T);
});

describe("B203 a back-dated archive can't cancel work its Mac never saw", () => {
  it("E1 a burglar Mac (clock 8 days back) archives Dr M: her counts made since stay; the set-up's arrival time is known", async () => {
    const { A, B, f } = await twoMacs();
    for (let d = 1; d <= 13; d++) { setClock(clock + DAY); await A.inv.saveCounts(A.P(A.drM), { [A.gauze]: 40 - d }); }
    await A.d.sync(); await B.sync();
    setClock(clock + DAY);
    const C = await Door.open({ backend: new MemoryBackend(), transport: f.transport("mac-cccccccccc"), device: "mac-cccccccccc", now: () => now() - 8 * DAY, real: true });
    await C.sync();
    const acc = new Accounts(C);
    await acc.setUp({ personId: A.danny }, "burglar-pass-1", "burglar-pass-1");
    await acc.archive(C.get("person", A.danny)!, A.drM);
    await C.sync(); await A.d.sync(); await B.sync();
    expect(A.d.get("person", A.drM)!.state).toBe("Archived");
    expect(A.d.get("line", A.gauze)!.qty).toBe(27);   // her last count (day 13)
    expect(A.d.refused().filter(r => r.by === A.drM)).toEqual([]);
    const ev = A.d.messages().find(e => e.recordType === "event" && e.device === "mac-cccccccccc" && e.data.what === "this computer set up")!;
    expect(A.d.now() - ev.at).toBeGreaterThan(7 * DAY);
    expect(A.d.now() - A.d.arrivedAt(ev.messageId)!).toBeLessThan(DAY);
  }, T);
});

describe("B204 places", () => {
  it("F2 a place with lines can't be deleted; a place's kind never changes", async () => {
    const A = await trialMac();
    const del = msg({ recordType: "location", recordId: A.bag, op: "delete", data: {}, by: A.danny });
    const kind = msg({ recordType: "location", recordId: A.store, op: "set", data: { kind: "bag" }, by: A.danny });
    for (const m of [del, kind]) expect(refusedIn(fold([...A.d.messages(), m] as Change[], undefined, { rules: true }), m)).toBe(true);
  }, T);
});

describe("B205 a new Mac isn't stuck behind an empty or stale file", () => {
  it("P3 Mac B's changes only in A's file, B's own file empty: the new Mac takes them; behind a stale file they come after a day", async () => {
    const { A, B } = await twoMacs();
    await B.apply({ recordType: "event", op: "create", data: { what: "signed in", personId: A.drL }, by: A.drL });   // B293 (round 6): a kind the program writes
    await B.sync(); await A.d.sync();
    const f2 = folder();
    await A.d.setTransport(f2.transport("mac-aaaaaaaaaa"), { all: true });
    const bInA = (f2.files.get("mac-aaaaaaaaaa.changes") ?? "").split("\n").filter(l => l.includes('"device":"mac-bbbbbbbbbb"'));
    f2.files.set("mac-bbbbbbbbbb.changes", "");
    const C = await Door.open({ backend: new MemoryBackend(), transport: f2.transport("mac-cccccccccc"), device: "mac-cccccccccc", now, real: true });
    await C.sync();
    expect(C.messages().filter(m => m.device === "mac-bbbbbbbbbb").length).toBe(bInA.length);
    // a stale own file (only B's first change): the rest waits, then is taken after a day
    f2.files.set("mac-bbbbbbbbbb.changes", bInA[0] + "\n");
    const D = await Door.open({ backend: new MemoryBackend(), transport: f2.transport("mac-dddddddddd"), device: "mac-dddddddddd", now, real: true });
    await D.sync();
    const first = D.messages().filter(m => m.device === "mac-bbbbbbbbbb").length;
    expect(first).toBeLessThan(bInA.length);
    setClock(clock + DAY + 1000);
    await D.sync();
    expect(D.messages().filter(m => m.device === "mac-bbbbbbbbbb").length).toBe(bInA.length);
  }, T);
});

describe("B206 settings and countries take only their own fields", () => {
  it("F3b unknown setting fields and a junk country code are refused", async () => {
    const A = await trialMac();
    const ms = [msg({ recordType: "settings", recordId: "base", op: "set", data: { minPin: 1 }, by: A.danny }),
      msg({ recordType: "country", recordId: "c-x", op: "create", data: { code: "XX", name: "X", timeZone: "Pacific/Port_Moresby", extra: 1 }, by: A.danny })];
    for (const m of ms) expect(refusedIn(fold([...A.d.messages(), m] as Change[], undefined, { rules: true }), m)).toBe(true);
    const ok = msg({ recordType: "country", recordId: "c-y", op: "create", data: { code: "XY", name: "Y", timeZone: "Pacific/Port_Moresby" }, by: A.danny });
    const bad = msg({ recordType: "country", recordId: "c-y", op: "set", data: { code: "lower and long" }, by: A.danny });
    const r = fold([...A.d.messages(), ok, bad] as Change[], undefined, { rules: true });
    expect(refusedIn(r, ok)).toBe(false); expect(refusedIn(r, bad)).toBe(true);
  }, T);
});

describe("B208 a register line whose witness lost the right at the same time is kept and listed", () => {
  for (const how of ["View", "Other", "archived"]) it(`the witness ${how} on Mac B while Mac A books a take-out with her`, async () => {
    const { A, B, f, PB, accB } = await twoMacs();
    const bo = await nurse2(A); await A.d.sync(); await B.sync();
    await A.d.setTransport(null); await B.setTransport(null);
    if (how === "View") await accB.setLevel(PB(A.danny), A.anna, "View");
    else if (how === "Other") await accB.setProfession(PB(A.danny), A.anna, "Other");
    else await accB.archive(PB(A.danny), A.anna);
    const q = Number(A.d.get("line", A.mLine)!.qty);
    const id = await A.reg.takeOut(A.P(bo), { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: A.anna, reason: "case 77", how: "pin", doctor: A.drL, pin: PIN_L });
    await A.d.setTransport(f.transport("mac-aaaaaaaaaa")); await B.setTransport(f.transport("mac-bbbbbbbbbb"));
    await A.d.sync(); await B.sync(); await A.d.sync();
    expect(A.d.get("cdline", String(id))).toBeDefined();
    expect(Number(A.d.get("line", A.mLine)!.qty)).toBe(q - 1);
    expect(A.d.toCheckAfterLoss().some(x => x.recordTypes.includes("cdline") && /witness/.test(x.why))).toBe(true);
    expect(tables(A.d)).toBe(tables(B));
  }, T);
});

describe("B209 nobody named in the data is deleted", () => {
  it("a nurse booked an emergency on Mac B while Mac A deletes her as a mistake: she is archived, never deleted", async () => {
    const { A, B, PB, accB, f } = await twoMacs();
    const v = (await A.acc.addPerson(A.P(A.danny), { name: "Wyn Example", job: "Nurse", level: "Work" })).id;
    await A.acc.setProfession(A.P(A.danny), v, "Nurse");
    await A.d.sync(); await B.sync();
    const code = await accB.giveOneTime(PB(A.drL), v);
    await A.d.setTransport(null); await B.setTransport(null);
    await accB.signIn(v, code); await accB.setOwnPassword(v, code, "wyn-pass-1234", "wyn-pass-1234");
    const regB = new RegisterStore(B);
    const id = await regB.takeOut(PB(v), { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: A.anna, reason: "case 90", how: "emergency" });
    await A.acc.deleteMistake(A.P(A.danny), v);
    expect(A.d.get("person", v)).toBeUndefined();
    await A.d.setTransport(f.transport("mac-aaaaaaaaaa")); await B.setTransport(f.transport("mac-bbbbbbbbbb"));
    await A.d.sync(); await B.sync(); await A.d.sync();
    expect(A.d.get("person", v)!.state).toBe("Archived");
    expect(B.get("person", v)!.state).toBe("Archived");
    expect(A.d.get("cdline", String(id))).toBeDefined();
    expect(tables(A.d)).toBe(tables(B));
  }, T);
});

describe("B235 a recovery-screen restore of another computer's backup sets nothing back elsewhere", () => {
  it("Mac A's data replaced by Mac B's backup (as DataLost does): B is unchanged, nothing waits, both end the same", async () => {
    const { A, B, f } = await twoMacs();
    const bs = new BackupStore(B, new MemoryFiles());
    const old = JSON.parse(bs.exportFile(B.get("person", A.drL)!).text);
    const cat = String(await A.set.add(A.P(A.danny), "category", "Made after the backup"));
    await A.d.sync(); await B.sync();
    const before = tables(B);
    const be = backendOf(A.d);
    await A.d.setTransport(null);
    await be.replace(old.data.messages, { toOutbox: true });
    const A2 = await Door.open({ backend: be, transport: f.transport("mac-aaaaaaaaaa"), device: "mac-aaaaaaaaaa", now, real: true });
    await A2.sync(); await B.sync(); await A2.sync();
    expect(tables(B)).toBe(before);
    expect(B.get("category", cat)).toBeDefined();
    expect(B.waitingRestores()).toEqual([]);
    expect(tables(A2)).toBe(tables(B));
    expect(A2.sameNameChanges()).toBe(0);
  }, T);
});

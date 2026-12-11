// Hostile round 3, the rules (B149–B158, B163, B166, B168, B170, B176–B180): what arrives from another computer is checked the same
// way on every Mac, and nothing that arrives can stop a Mac. Invented names only.
import { describe, it, expect } from "vitest";
import { twoMacs, trialMac, folder, msg, now, Door, MemoryBackend, Accounts, SettingsStore, RegisterStore, BackupStore, MemoryFiles, PIN_L, PIN_M, tables, nurse2 } from "./hostile2Helpers";
import { fold } from "../src";
import { shapeProblem, sortArrivals, MAX_EVENTS_PER_COMPUTER } from "../src/incoming";
import { mayApprove, type Change } from "@md/core";

const backendOf = (d: Door) => (d as any).o.backend as MemoryBackend;
const POISON = { toString: 0, valueOf: 0 };
const offline = async (...ds: Door[]) => { for (const d of ds) await d.setTransport(null); };
const meet = async (f: ReturnType<typeof folder>, A: Door, B: Door) => { await A.setTransport(f.transport("mac-aaaaaaaaaa")); await B.setTransport(f.transport("mac-bbbbbbbbbb")); await A.sync(); await B.sync(); await A.sync(); };
const refusedIds = (d: Door) => new Set(d.refused().map(r => r.messageId));
const keptBy = (d: Door, m: { messageId: string }) => !refusedIds(d).has(m.messageId) && d.messages().some(x => x.messageId === m.messageId);
const bal = (d: Door, item: string) => new RegisterStore(d).balance(item);

describe("B149 only plain data; nothing that arrives can stop a Mac", () => {
  it("an object with its own toString in an event: refused at arrival; the Mac stays online and opens again", async () => {
    const { A, f } = await twoMacs();
    f.forge([msg({ recordType: "event", op: "create", data: { what: POISON }, by: A.danny, device: "mac-ffffffffff" })]);
    await A.d.sync();
    expect(A.d.status().server).toBe("online");
    expect(A.d.refused().some(r => /isn't allowed/.test(r.why))).toBe(true);
    await expect(Door.open({ backend: backendOf(A.d), device: "mac-aaaaaaaaaa", now, real: true })).resolves.toBeTruthy();
  });
  it("the same object as a delta's amount: the shape check refuses it and never throws; sharing goes on", async () => {
    const { A, f } = await twoMacs();
    f.forge([msg({ recordType: "line", recordId: A.gauze, op: "delta", data: { field: "qty", by: POISON }, by: A.anna, device: "mac-ffffffffff" })]);
    await A.d.sync();
    expect(A.d.status().server).toBe("online");
    expect(() => shapeProblem(new Proxy({}, { get() { throw new Error("boom"); }, ownKeys() { throw new Error("boom"); } }))).not.toThrow();
  });
  it("a poisoned message already stored (from before this fix) is set aside and never stops opening", async () => {
    const A = await trialMac();
    const be = backendOf(A.d);
    const bad = msg({ recordType: "location", op: "create", data: { name: POISON, kind: "bag" }, by: A.danny }) as Change;
    be.changes.set(bad.messageId, bad);
    const d = await Door.open({ backend: be, device: "mac-aaaaaaaaaa", now, real: true });
    expect(d.setAside.some(c => c.messageId === bad.messageId)).toBe(true);
    expect(() => d.log()).not.toThrow();
  });
  it("fuzz: 3,000 random hostile messages never make sorting, folding, opening or syncing throw", async () => {
    const { A, f } = await twoMacs();
    let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const pick = <T,>(xs: T[]) => xs[Math.floor(rnd() * xs.length)];
    const ids = [A.danny, A.drL, A.anna, A.drM, "system", "setup", "nobody"];
    const recs = [A.gauze, A.mLine, A.morphine, A.danny, A.drL, "base", "x"];
    const vals = () => pick<unknown>([POISON, { valueOf: 1 }, { constructor: 1 }, [POISON], null, 1e308, -1, "2027-02-31", "Mars/Base", true, "x".repeat(3000), { a: { b: { c: 1 } } }, 0.5, "", [], {}]);
    const lines: unknown[] = [];
    for (let i = 0; i < 3000; i++) {
      const data: Record<string, unknown> = {};
      for (let k = 0; k < 3; k++) data[pick(["field", "by", "qty", "what", "name", "level", "cdline", "expiry", "timeZone", "state", "itemId", "locationId", "controlled", "cdRight", "save", "witness", "kind"])] = rnd() < 0.5 ? vals() : pick(["qty", "state", "level", 5, "Manage", A.morphine]);
      const m: any = { messageId: "fz-" + i, at: now(), by: pick(ids), app: "MD", recordType: pick(["line", "item", "person", "event", "settings", "cdline", "check", "importwait", "nope"]), recordId: pick(recs), op: pick(["create", "set", "delta", "count", "archive", "restore", "delete", "boom"]), data, device: "mac-ffffffffff" };
      if (rnd() < 0.1) { m.save = pick(["s1", "s2"]); m.parts = pick([2, 3]); }
      if (rnd() < 0.05) m.seen = pick([{ "mac-aaaaaaaaaa": 1 }, POISON, { x: "y" }]);
      if (rnd() < 0.03) m.data = vals();
      lines.push(m);
    }
    expect(() => sortArrivals(lines, { now: now(), known: () => undefined })).not.toThrow();
    expect(() => fold(lines as Change[], undefined, { rules: true })).not.toThrow();
    expect(() => fold(lines as Change[])).not.toThrow();
    f.forge(lines);
    await A.d.sync();
    expect(A.d.status().server).toBe("online");
    expect(() => A.d.log()).not.toThrow();
    // stored ones too: everything put straight into the store, then opened
    const be = backendOf(A.d); for (const l of lines as any[]) be.changes.set(String(l.messageId), l);
    const d = await Door.open({ backend: be, device: "mac-aaaaaaaaaa", now, real: true });
    expect(() => d.log()).not.toThrow();
    expect(d.get("item", A.morphine)!.controlled).toBe(true);
  }, 60000);
});

describe("B150 a change by an amount only for amounts", () => {
  it("delta on controlled, state, medicalCode, cdRight, level, itemId: all refused", async () => {
    const { A, f } = await twoMacs();
    const ms = [
      msg({ recordType: "item", recordId: A.morphine, op: "delta", data: { field: "controlled", by: -1 }, by: A.anna, device: "mac-ffffffffff" }),
      msg({ recordType: "person", recordId: A.drL, op: "delta", data: { field: "state", by: 1 }, by: A.danny, device: "mac-ffffffffff" }),
      msg({ recordType: "person", recordId: A.anna, op: "delta", data: { field: "medicalCode", by: 1 }, by: A.danny, device: "mac-ffffffffff" }),
      msg({ recordType: "person", recordId: A.danny, op: "delta", data: { field: "cdRight", by: 1 }, by: A.danny, device: "mac-ffffffffff" }),
      msg({ recordType: "person", recordId: A.danny, op: "delta", data: { field: "level", by: 0 }, by: A.danny, device: "mac-ffffffffff" }),
      msg({ recordType: "line", recordId: A.gauze, op: "delta", data: { field: "itemId", by: 0 }, by: A.anna, device: "mac-ffffffffff" }),
    ];
    f.forge(ms); await A.d.sync();
    for (const m of ms) expect(keptBy(A.d, m)).toBe(false);
    expect(A.d.get("item", A.morphine)!.controlled).toBe(true);
    expect(A.d.get("person", A.drL)!.state).toBe("Active");
    expect(A.d.get("person", A.danny)!.level).toBe("Manage");
  });
});

describe("B151 controlled stock changes only through the register", () => {
  it("a delta naming an old register line, a set moving or archiving a controlled line with stock: refused; a real take-out still works", async () => {
    const { A, B, f } = await twoMacs();
    const q0 = Number(A.d.get("line", A.mLine)!.qty);
    const old = A.d.records("cdline")[0];
    const ms = [
      msg({ recordType: "line", recordId: A.mLine, op: "delta", data: { field: "qty", by: 50, cdline: old.id }, by: A.anna, device: "mac-ffffffffff" }),
      msg({ recordType: "line", recordId: A.mLine, op: "delta", data: { field: "qty", by: -Number(old.qty), cdline: old.id }, by: A.anna, device: "mac-ffffffffff" }),
      msg({ recordType: "line", recordId: A.mLine, op: "set", data: { locationId: A.store }, by: A.anna, device: "mac-ffffffffff" }),
      msg({ recordType: "line", recordId: A.mLine, op: "set", data: { state: "Archived" }, by: A.anna, device: "mac-ffffffffff" }),
      msg({ recordType: "line", recordId: A.mLine, op: "archive", by: A.anna, device: "mac-ffffffffff" }),
    ];
    f.forge(ms); await A.d.sync();
    for (const m of ms) expect(keptBy(A.d, m)).toBe(false);
    const l = A.d.get("line", A.mLine)!;
    expect([l.qty, l.locationId, l.state]).toEqual([q0, A.bag, "Active"]);
    // the register's own saves pass, on both Macs
    await A.reg.takeOut(A.P(A.drL), { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: A.anna, reason: "Pain · case 1", how: "self", myPin: PIN_L });
    await A.reg.receive(A.P(A.anna), { itemId: A.morphine, locationId: A.store, qty: 3, witness: A.drL, reason: "Delivery (example)" });
    const storeLine = A.d.records("line").find(x => x.itemId === A.morphine && x.locationId === A.store)!;
    await A.reg.move(A.P(A.anna), { itemId: A.morphine, lineId: storeLine.id, toLocationId: A.bag, qty: 3, witness: A.drL });
    await A.d.sync(); await B.sync();
    expect(A.d.refused().filter(r => r.device === "mac-aaaaaaaaaa")).toEqual([]);
    expect(B.refused().filter(r => r.device === "mac-aaaaaaaaaa")).toEqual([]);
    expect(new RegisterStore(B).onShelves(A.morphine)).toBe(q0 - 1 + 3);
    expect(bal(B, A.morphine)).toBe(q0 - 1 + 3);
  });
  it("a request approved twice takes the drug off once", async () => {
    const { A, B, f, PB } = await twoMacs();
    const id = await A.reg.takeOut(A.P(A.anna), { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: A.drL, reason: "patient", how: "request", doctor: A.drM });
    await A.reg.decide(A.P(A.drM), id, "approve", "", PIN_M);
    const q = Number(A.d.get("line", A.mLine)!.qty);
    const save = "dup-save";
    f.forge([
      { ...msg({ recordType: "cddecision", op: "create", data: { cdlineId: id, decision: "approve", note: "" }, by: A.drM, device: "mac-ffffffffff" }), save, parts: 2 },
      { ...msg({ recordType: "line", recordId: A.mLine, op: "delta", data: { field: "qty", by: -1, cdline: id }, by: A.drM, device: "mac-ffffffffff" }), save, parts: 2 },
    ]);
    await A.d.sync();
    expect(Number(A.d.get("line", A.mLine)!.qty)).toBe(q);
    void B; void PB;
  });
});

describe("B152 the rules refuse what the stores refuse about the only doctor", () => {
  it("profession away from Doctor, or level View, for the only doctor: refused by the rules", async () => {
    const A = await trialMac();
    await A.reg.revoke(A.P(A.drL), A.drM, PIN_L).catch(() => A.reg.revoke(A.P(A.drL), A.drM));
    expect(A.reg.doctors().map(p => p.id)).toEqual([A.drL]);
    for (const data of [{ profession: "Nurse" }, { level: "View" }]) {
      const m = msg({ recordType: "person", recordId: A.drL, op: "set", by: A.danny, data });
      const r = fold([...A.d.messages(), m] as Change[], undefined, { rules: true });
      expect(r.refused.some(x => x.change.messageId === m.messageId)).toBe(true);
      expect(mayApprove(r.records.get("person")!.get(A.drL))).toBe(true);
    }
  });
});

describe("B153 a forged part can't break a real save", () => {
  it("a forged part with the save's id (another computer or person, any part count) is refused alone", async () => {
    const { A, B, f } = await twoMacs();
    const id = await A.reg.takeOut(A.P(A.drL), { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: A.anna, reason: "Pain · case 1", how: "self", myPin: PIN_L });
    await A.d.sync(); await B.sync();
    const part = A.d.messages().find(m => m.recordType === "cdline" && m.recordId === id) as any;
    f.forge([
      { ...msg({ recordType: "event", op: "create", data: { what: "note" }, by: A.anna, device: "mac-ffffffffff", at: part.at + 5 }), save: part.save, parts: 3 },
      { ...msg({ recordType: "event", op: "create", data: { what: "x" }, by: "nobody", device: "mac-aaaaaaaaaa", at: part.at }), save: part.save, parts: 2 },
    ]);
    await A.d.sync(); await B.sync();
    expect(A.d.get("cdline", id)).toBeTruthy();
    expect(B.get("cdline", id)).toBeTruthy();
  });
});

describe("B154 a forged copy in a file that sorts first never wins", () => {
  it("Mac A books; a forged copy with another reason in mac-0000000000.changes; Mac B keeps A's real one, like A", async () => {
    const { A, B, f } = await twoMacs();
    await offline(B);
    const id = await A.reg.takeOut(A.P(A.drL), { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: A.anna, reason: "Real reason · case 1", how: "self", myPin: PIN_L });
    await A.d.sync();
    const real = A.d.messages().filter(m => m.recordId === id || (m as any).save === (A.d.messages().find(x => x.recordId === id) as any).save);
    expect(real[0].messageId.startsWith("mac-aaaaaaaaaa~")).toBe(true);
    const forged = real.map(m => m.recordType === "cdline" ? { ...m, data: { ...m.data, reason: "Forged reason · case 99" } } : m);
    f.files.set("mac-0000000000.changes", forged.map(m => JSON.stringify(m)).join("\n") + "\n");
    // a forged copy claiming its own computer is refused outright (the id names Mac A)
    f.files.set("mac-0000000000.changes", f.files.get("mac-0000000000.changes") + JSON.stringify({ ...forged[0], device: "mac-0000000000" }) + "\n");
    await B.setTransport(f.transport("mac-bbbbbbbbbb")); await B.sync(); await A.d.sync();
    expect(B.get("cdline", id)!.reason).toBe("Real reason · case 1");
    expect(tables(A.d)).toBe(tables(B));
  });
  it("the forged copy is read before the real one reaches the folder: it waits, then the real one wins", async () => {
    const { A, B, f } = await twoMacs();
    await offline(A.d);
    const id = await A.reg.takeOut(A.P(A.drL), { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: A.anna, reason: "Real reason · case 2", how: "self", myPin: PIN_L });
    const save = (A.d.messages().find(x => x.recordId === id) as any).save;
    const real = A.d.messages().filter(m => (m as any).save === save);
    f.files.set("mac-0000000000.changes", real.map(m => JSON.stringify(m.recordType === "cdline" ? { ...m, data: { ...m.data, reason: "Forged" } } : m)).join("\n") + "\n");
    await B.sync();
    expect(B.get("cdline", id)).toBeUndefined();
    await A.d.setTransport(f.transport("mac-aaaaaaaaaa")); await B.sync();
    expect(B.get("cdline", id)!.reason).toBe("Real reason · case 2");
  });
});

describe("B155 a Mac with its clock set back can't act before an archive it never saw", () => {
  async function scenario(skewMs: number) {
    const { A, B, f } = await twoMacs();
    const mo = (await A.acc.addPerson(A.P(A.danny), { name: "Mo Manager", job: "Ops", level: "Manage" })).id;
    await A.acc.setProfession(A.P(A.danny), mo, "Nurse");
    await A.d.sync();
    let skew = 0; const clockC = () => now() - skew;
    const C = await Door.open({ backend: new MemoryBackend(), transport: f.transport("mac-cccccccccc"), device: "mac-cccccccccc", now: clockC, real: true });
    await C.sync(); const accC = new Accounts(C); await accC.setUp({ personId: mo }, "mo-pass-12345", "mo-pass-12345"); await C.sync(); await A.d.sync(); await B.sync();
    await C.setTransport(null);
    for (let i = 0; i < 20; i++) now();
    await A.acc.archive(A.P(A.danny), mo); await A.d.sync(); await B.sync();
    for (let i = 0; i < 3600; i++) now();
    skew = skewMs;
    const P = (id: string) => C.get("person", id)!;
    await accC.setLevel(P(mo), A.anna, "Manage");
    await new SettingsStore(C).add(P(mo), "department", "Mo's dept");
    await accC.archive(P(mo), A.danny);
    await C.setTransport(f.transport("mac-cccccccccc")); await C.sync(); await A.d.sync(); await B.sync();
    return { A, B, C, mo };
  }
  // Q71 = A (changed deliberately, 30 Nov 2026): Danny and Mo archived each other while the Macs were apart, so neither archive counts
  // (whatever the clocks say): both stay active, Mo's other work stands (she was never archived), and every Manage person is asked to decide
  it("C2: clock 2 hours back: Mo and Danny archived each other: neither counts, both stay, Management decides; every Mac agrees", async () => {
    const { A, B, mo } = await scenario(2 * 3600e3);
    expect(A.d.get("person", A.danny)!.state).toBe("Active");
    expect(A.d.get("person", mo)!.state).toBe("Active");
    expect(A.d.mutualArchives().map(m => [m.a, m.b].sort())).toEqual([[A.danny, mo].sort()]);
    expect(tables(A.d)).toBe(tables(B));
  }, 60000);
  it("C3 control: the right clock: Mo and Danny archive each other on two Macs apart; every Mac agrees", async () => {
    // Hostile round 4 (B202): every change now carries a seen mark, so B155 also applies to Danny's archive of Mo here: neither Mac
    // had the other's archive, and the one dated earlier is checked after the one dated later (the same rule that stops C2's
    // clock set back). Before B202 Danny's change carried no mark by chance and was never moved. Question for Danny in the report.
    // Q71 = A (changed deliberately): neither archive counts; both stay active; Home asks Management to decide
    const { A, B, mo } = await scenario(0);
    expect(A.d.get("person", A.danny)!.state).toBe("Active");
    expect(A.d.get("person", mo)!.state).toBe("Active");
    expect(A.d.mutualArchives()[0].text).toBe("Danny Example and Mo Manager archived each other while the computers were apart: decide".replace("Danny Example", String(A.d.get("person", A.danny)!.name)));
    expect(tables(A.d)).toBe(tables(B));
  }, 60000);
  it("work in the real world by her on that Mac is kept and listed to check", async () => {
    const { A, B, f } = await twoMacs();
    const nia = (await A.acc.addPerson(A.P(A.danny), { name: "Nia Example", job: "Nurse", level: "Manage" })).id;
    await A.acc.setProfession(A.P(A.danny), nia, "Nurse"); await A.d.sync();
    let skew = 0;
    const C = await Door.open({ backend: new MemoryBackend(), transport: f.transport("mac-cccccccccc"), device: "mac-cccccccccc", now: () => now() - skew, real: true });
    await C.sync(); await new Accounts(C).setUp({ personId: nia }, "nia-pass-12345", "nia-pass-12345"); await C.sync(); await A.d.sync();
    await C.setTransport(null);
    for (let i = 0; i < 20; i++) now();
    await A.acc.archive(A.P(A.danny), nia); await A.d.sync();
    skew = 3600e3;
    const { InventoryStore } = await import("../src");
    await new InventoryStore(C).adjust(C.get("person", nia)!, A.gauze, "dispense", 2);
    await C.setTransport(f.transport("mac-cccccccccc")); await C.sync(); await A.d.sync(); await B.sync();
    expect(A.d.toCheckAfterLoss().some(x => x.by === nia)).toBe(true);
  }, 60000);
});

describe("B156, B157 values checked in the rules", () => {
  it("a time zone that doesn't exist, a date that isn't one, amounts out of range: refused", async () => {
    const { A, f } = await twoMacs();
    const g0 = Number(A.d.get("line", A.gauze)!.qty);
    const ms = [
      msg({ recordType: "settings", recordId: "base", op: "create", data: { baseName: "X", country: "PG", timeZone: "Mars/Base", dateStyle: "long", dayShift: "07:00–19:00", nightShift: "19:00–07:00" }, by: A.danny, device: "mac-ffffffffff" }),
      msg({ recordType: "line", recordId: A.gauze, op: "set", data: { expiry: "2027-02-31" }, by: A.anna, device: "mac-ffffffffff" }),
      msg({ recordType: "line", recordId: A.gauze, op: "count", data: { qty: -40, basedOn: null }, by: A.anna, device: "mac-ffffffffff" }),
      msg({ recordType: "line", recordId: A.gauze, op: "count", data: { qty: 0.5, basedOn: null }, by: A.anna, device: "mac-ffffffffff" }),
      msg({ recordType: "line", recordId: A.gauze, op: "delta", data: { field: "qty", by: 1e308 }, by: A.anna, device: "mac-ffffffffff" }),
      msg({ recordType: "line", recordId: A.gauze, op: "delta", data: { field: "qty", by: "1e308" }, by: A.anna, device: "mac-ffffffffff" }),
      msg({ recordType: "line", recordId: A.gauze, op: "delta", data: { field: "qty", by: 1_000_000 }, by: A.anna, device: "mac-ffffffffff" }),
    ];
    f.forge(ms); await A.d.sync();
    for (const m of ms) expect(keptBy(A.d, m)).toBe(false);
    expect(A.d.get("settings", "base")).toBeUndefined();
    expect(A.d.get("line", A.gauze)!.expiry).toBe("2027-05-01");
    expect(Number(A.d.get("line", A.gauze)!.qty)).toBe(g0);
    // the real screens' values still pass
    await A.set.saveBase(A.P(A.danny), { baseName: "Mount Hagen", country: "PG", timeZone: "Pacific/Port_Moresby", dateStyle: "long", dayShift: "07:00–19:00", nightShift: "19:00–07:00" } as any);
    expect(A.d.get("settings", "base")!.timeZone).toBe("Pacific/Port_Moresby");
    expect(A.d.refused().filter(r => r.recordType === "settings" && r.device === "mac-aaaaaaaaaa")).toEqual([]);
  });
});

describe("B158, B170 limits; the refusal list keeps the evidence", () => {
  it("1,000 junk lines don't push out a forgery; the list stays readable after Stop sharing and after reopening", async () => {
    const { A, f } = await twoMacs();
    const real = A.d.messages().find(m => m.recordType === "person" && m.op === "create")!;
    f.forge([{ ...real, data: { ...real.data, name: "Forged" } }]);
    await A.d.sync();
    f.forge(Array.from({ length: 1000 }, (_, i) => ({ messageId: "flood-" + i, recordType: "x", recordId: "y", op: "nope", at: 1, by: "z" })));
    await A.d.sync(); await A.d.sync();
    const has = (d: Door) => d.refused().some(r => r.messageId === real.messageId);
    expect(has(A.d)).toBe(true);
    expect(A.d.refused().length).toBeLessThan(260);
    expect(A.d.refused().some(r => /800 more lines/.test(r.why))).toBe(true);
    await A.d.setTransport(null);
    expect(has(A.d)).toBe(true);
    const d2 = await Door.open({ backend: backendOf(A.d), device: "mac-aaaaaaaaaa", now, real: true });
    expect(has(d2)).toBe(true);
  });
  it("events from one other computer stop at the limit; the rest are counted, not kept", async () => {
    const { A, f } = await twoMacs();
    const base = now();
    const lines: string[] = [];
    for (let i = 0; i < MAX_EVENTS_PER_COMPUTER + 50; i++) lines.push(JSON.stringify({ messageId: "ev-" + i, at: base + i, by: A.danny, app: "MD", recordType: "event", recordId: "ev-" + i, op: "create", data: { what: "one-time password given", personId: A.anna }, device: "mac-ffffffffff" }));   // B293 (round 6): a kind the program writes
    f.files.set("mac-ffffffffff.changes", lines.join("\n") + "\n");
    await A.d.sync();
    expect(A.d.messages().filter(m => m.device === "mac-ffffffffff").length).toBe(MAX_EVENTS_PER_COMPUTER);
    expect(A.d.status().server).toBe("online");
  }, 60000);
});

describe("B163 an approval made while archived on the other Mac is kept and listed, with its stock change", () => {
  it("W2b", async () => {
    const { A, B, f, PB } = await twoMacs();
    const regB = new RegisterStore(B);
    await regB.setPin(PB(A.drM), PIN_M, PIN_M);
    const id = await regB.takeOut(PB(A.anna), { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: A.drL, reason: "patient", how: "request", doctor: A.drM });
    await B.sync(); await A.d.sync();
    const b0 = bal(A.d, A.morphine);
    await offline(A.d, B);
    await A.acc.archive(A.P(A.danny), A.drM).catch(async () => { await A.reg.revoke(A.P(A.drL), A.drM, PIN_L); await A.acc.archive(A.P(A.danny), A.drM); });
    await regB.decide(PB(A.drM), id, "approve", "", PIN_M);
    await meet(f, A.d, B);
    expect(bal(A.d, A.morphine)).toBe(b0 - 1);
    expect(bal(B, A.morphine)).toBe(b0 - 1);
    expect(A.d.toCheckAfterLoss().some(x => x.recordTypes.includes("cddecision"))).toBe(true);
    expect(tables(A.d)).toBe(tables(B));
  });
});

describe("B168 notes in the log are create-only", () => {
  it("a set or delete of a 'sign-in paused' or 'PIN reset' note is refused", async () => {
    const { A, f } = await twoMacs();
    await A.reg.resetPin(A.P(A.drM), A.drL); await A.d.sync();
    const ev = A.d.records("event").find(e => e.what === "PIN reset")!;
    const ms = [msg({ recordType: "event", recordId: ev.id, op: "set", data: { what: "nothing" }, by: A.danny, device: "mac-ffffffffff" }),
      msg({ recordType: "event", recordId: ev.id, op: "delete", data: {}, by: A.anna, device: "mac-ffffffffff" })];
    f.forge(ms); await A.d.sync();
    expect(A.d.get("event", ev.id)!.what).toBe("PIN reset");
    for (const m of ms) expect(keptBy(A.d, m)).toBe(false);
  });
});

describe("B176 nobody marks their own kept work as checked", () => {
  it("a Manage-level nurse's own check mark is refused; another Manage person's is kept", async () => {
    const { A, B, f, PB } = await twoMacs();
    const nia = (await A.acc.addPerson(A.P(A.danny), { name: "Nia Example", job: "Nurse", level: "Manage" })).id;
    await A.acc.setProfession(A.P(A.danny), nia, "Nurse"); await A.d.sync(); await B.sync();
    await offline(A.d, B);
    await A.acc.setProfession(A.P(A.danny), nia, "Other");
    const { InventoryStore } = await import("../src");
    await new InventoryStore(B).adjust(PB(nia), A.gauze, "dispense", 1);
    await meet(f, A.d, B);
    const x = A.d.toCheckAfterLoss().find(k => k.by === nia)!;
    expect(x).toBeTruthy();
    f.forge([msg({ recordType: "check", recordId: "chk-" + x.key, op: "create", data: { save: x.key }, by: nia, device: "mac-ffffffffff" })]);
    await A.d.sync();
    expect(A.d.toCheckAfterLoss().some(k => k.key === x.key)).toBe(true);
    f.forge([msg({ recordType: "check", recordId: "chk-" + x.key, op: "create", data: { save: x.key }, by: A.danny, device: "mac-ffffffffff" })]);
    await A.d.sync();
    expect(A.d.toCheckAfterLoss().some(k => k.key === x.key)).toBe(false);
  });
});

describe("B177 (Q66 = A) kept-and-listed only within 3 days of the loss", () => {
  // Q68 = A (changed deliberately, 30 Nov 2026): a controlled-drug register line is kept and listed however late; the mark says how late
  it("a revoked doctor's self take-out 4 days later is kept and listed ('4 days'); one hour later is kept and listed", async () => {
    const A = await trialMac();
    const msgs = A.d.messages();
    const revokeAt = now();
    const revoke = msg({ recordType: "person", recordId: A.drM, op: "set", data: { cdRight: false }, by: A.drL, at: revokeAt, device: "mac-aaaaaaaaaa" });
    const take = (at: number, n: number) => { const cd = "cd-" + n, save = "sv-" + n;
      return [{ ...msg({ recordType: "cdline", recordId: cd, op: "create", data: { itemId: A.morphine, kind: "out", qty: 1, lineId: A.mLine, witness: A.anna, reason: "late", how: "self", doctor: A.drM }, by: A.drM, at, device: "mac-bbbbbbbbbb" }), save, parts: 2 },
        { ...msg({ recordType: "line", recordId: A.mLine, op: "delta", data: { field: "qty", by: -1, cdline: cd }, by: A.drM, at: at + 1, device: "mac-bbbbbbbbbb" }), save, parts: 2 }]; };
    const r = fold([...msgs, revoke, ...take(revokeAt + 3600e3, 1), ...take(revokeAt + 4 * 864e5, 2)] as Change[], undefined, { rules: true });
    expect(r.toCheck.some(x => x.key === "sv-1")).toBe(true);
    expect(r.records.get("cdline")!.has("cd-2")).toBe(true);
    const late = r.toCheck.find(x => x.key === "sv-2")!;
    expect(late.daysLate).toBe(4);
    expect(late.why).toMatch(/^made 4 days after .* lost the right/);
  });
});

describe("B178 the register's people and stock are never deleted (rules)", () => {
  it("a witness-only nurse, a controlled drug with a register, a line its register names: deletes refused", async () => {
    const A = await trialMac();
    const bea = (await A.acc.addPerson(A.P(A.danny), { name: "Bea Witness", job: "Nurse", level: "Work" })).id;
    await A.acc.setProfession(A.P(A.danny), bea, "Nurse");
    await A.reg.takeOut(A.P(await nurse2(A)), { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: bea, reason: "Pain · case 3", how: "pin", doctor: A.drL, pin: PIN_L });
    const ms = [msg({ recordType: "person", recordId: bea, op: "delete", data: { reason: "mistake" }, by: A.danny }),
      msg({ recordType: "item", recordId: A.morphine, op: "delete", data: { reason: "mistake" }, by: A.anna }),
      msg({ recordType: "line", recordId: A.mLine, op: "delete", data: { reason: "mistake" }, by: A.anna })];
    for (const m of ms) {
      const r = fold([...A.d.messages(), m] as Change[], undefined, { rules: true });
      expect(r.refused.some(x => x.change.messageId === m.messageId)).toBe(true);
    }
  });
});

describe("B179 (Q64 = A) the Head Doctor mark", () => {
  it("Management can't take the Head mark from a Head Doctor who still may approve; the Head hands it over", () => (async () => {
    const A = await trialMac();
    const m = msg({ recordType: "person", recordId: A.drM, op: "set", data: { headDoctor: true, headAt: now() }, by: A.danny });
    const r = fold([...A.d.messages(), m] as Change[], undefined, { rules: true });
    expect(r.refused.some(x => x.change.messageId === m.messageId)).toBe(true);
    const save = "hand-1";
    const h = [{ ...msg({ recordType: "person", recordId: A.drL, op: "set", data: { headDoctor: false }, by: A.drL }), save, parts: 2 },
      { ...msg({ recordType: "person", recordId: A.drM, op: "set", data: { headDoctor: true, headAt: now() }, by: A.drL }), save, parts: 2 }];
    const r2 = fold([...A.d.messages(), ...h] as Change[], undefined, { rules: true });
    expect(r2.refused.filter(x => x.change.recordType === "person")).toEqual([]);
    expect(r2.records.get("person")!.get(A.drM)!.headDoctor).toBe(true);
    // with the Head archived, Management names one
    const arch = msg({ recordType: "person", recordId: A.drL, op: "archive", by: A.danny });
    const r3 = fold([...A.d.messages(), msg({ recordType: "person", recordId: A.drM, op: "set", data: { cdRight: true }, by: A.drL }), arch, msg({ recordType: "person", recordId: A.drM, op: "set", data: { headDoctor: true, headAt: now() }, by: A.danny })] as Change[], undefined, { rules: true });
    expect(r3.records.get("person")!.get(A.drM)!.headDoctor).toBe(true);
  })());
});

describe("B180 (Q65 = A) a witness is a doctor or nurse at Work or Manage level (rules)", () => {
  it("a View-level nurse or someone whose profession is Other as witness: the register line is refused", async () => {
    const A = await trialMac();
    const v = (await A.acc.addPerson(A.P(A.danny), { name: "Vic Viewer", job: "Nurse", level: "View" })).id;
    await A.acc.setProfession(A.P(A.danny), v, "Nurse");
    const o = (await A.acc.addPerson(A.P(A.danny), { name: "Oli Other", job: "Driver", level: "Work" })).id;
    await A.acc.setProfession(A.P(A.danny), o, "Other");
    for (const w of [v, o]) {
      const cd = "cdw-" + w;
      const ms = [{ ...msg({ recordType: "cdline", recordId: cd, op: "create", data: { itemId: A.morphine, kind: "out", qty: 1, lineId: A.mLine, witness: w, reason: "x", how: "self", doctor: A.drL }, by: A.drL }), save: "w" + w, parts: 2 },
        { ...msg({ recordType: "line", recordId: A.mLine, op: "delta", data: { field: "qty", by: -1, cdline: cd }, by: A.drL }), save: "w" + w, parts: 2 }];
      const r = fold([...A.d.messages(), ...ms] as Change[], undefined, { rules: true });
      expect(r.records.get("cdline")!.has(cd)).toBe(false);
    }
  });
});

describe("B166 (Q60 = A) a restore from another Mac waits for this Mac's answer", () => {
  it("held on B until someone at Manage level there accepts it; a refusal is logged on both Macs; the same folder works again", async () => {
    const { A, B, f } = await twoMacs();
    const cat = String(await A.set.add(A.P(A.danny), "category", "Temp list"));
    await A.d.sync(); await B.sync();
    const bs = new BackupStore(A.d, new MemoryFiles());
    const text = bs.exportFile(A.P(A.danny)).text;
    await A.set.delete(A.P(A.danny), "category", cat); await A.d.sync(); await B.sync();
    await A.d.setTransport(null);
    await bs.restore(A.P(A.danny), text, true);
    expect(await A.d.folderProblem(f.transport("mac-aaaaaaaaaa"))).toBeNull();
    await A.d.setTransport(f.transport("mac-aaaaaaaaaa"), { all: true }); await B.sync();
    expect(A.d.get("category", cat)).toBeDefined();
    expect(B.get("category", cat)).toBeUndefined();
    const w = B.waitingRestores();
    expect(w.length).toBe(1);
    await expect(B.acceptRestore(B.get("person", A.anna)!, w[0].save)).rejects.toThrow(/Manage/);
    await B.acceptRestore(B.get("person", A.drL)!, w[0].save);
    expect(B.get("category", cat)).toBeDefined();
    expect(B.waitingRestores()).toEqual([]);
    await B.sync(); await A.d.sync();
    expect(tables(A.d)).toBe(tables(B));
  });
  it("refused: it never counts on B, and the refusal reaches A", async () => {
    const { A, B, f } = await twoMacs();
    const cat = String(await A.set.add(A.P(A.danny), "category", "Temp list"));
    await A.d.sync(); await B.sync();
    const bs = new BackupStore(A.d, new MemoryFiles());
    const text = bs.exportFile(A.P(A.danny)).text;
    await A.set.delete(A.P(A.danny), "category", cat); await A.d.sync(); await B.sync();
    await A.d.setTransport(null);
    await bs.restore(A.P(A.danny), text, true);
    await A.d.setTransport(f.transport("mac-aaaaaaaaaa"), { all: true }); await B.sync();
    await B.refuseRestore(B.get("person", A.drL)!, B.waitingRestores()[0].save);
    await B.sync(); await A.d.sync();
    expect(B.get("category", cat)).toBeUndefined();
    expect(B.waitingRestores()).toEqual([]);
    expect(A.d.records("event").some(e => e.what === "refused a restore")).toBe(true);
  });
});

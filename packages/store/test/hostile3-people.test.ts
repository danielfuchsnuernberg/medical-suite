// Hostile round 3, fixer "people": B161, B162, B164, B167, B169, B172, B174, B175, B176, B178 (people), B181.
// Repros from the attackers' files (hunt3/access, twomac, input), made into tests that fail without the fixes. Invented names only.
import { describe, it, expect } from "vitest";
import { trialMac, twoMacs, msg, now, setClock, clock, Door, MemoryBackend, Accounts, RegisterStore, BackupStore, MemoryFiles, PIN_L, nurse2 } from "./hostile2Helpers";
import { looksLikeDemo, checkBackup } from "../src/backup";
import { nightlyToPrune, KEEP } from "../src/backupStore";
import { DAMAGED_PASSWORD } from "../src/accounts";
import { demoSeedChanges, makeCredential } from "@md/core";

const T = 120000;
const tryIt = async (f: () => Promise<unknown>) => { try { return { ok: true as const, r: await f() }; } catch (e) { return { ok: false as const, why: String((e as Error).message) }; } };
const offline = async (...ds: Door[]) => { for (const d of ds) await d.setTransport(null); };

describe("B161 people's names: cleaned, no mixed alphabets", () => {
  it("zero-width and right-to-left characters are removed, so a second 'Danny Example' is refused as the same name", async () => {
    const A = await trialMac();
    const r1 = await tryIt(() => A.acc.addPerson(A.P(A.danny), { name: "Danny​ Example", job: "x", level: "Work" }));
    const r2 = await tryIt(() => A.acc.addPerson(A.P(A.danny), { name: "Danny Example‎", job: "x", level: "Work" }));
    expect(r1.ok).toBe(false); expect(r2.ok).toBe(false);
    const p = await A.acc.addPerson(A.P(A.danny), { name: "  Eva⁠‮  Example  ", job: "x", level: "Work" });
    expect(p.name).toBe("Eva Example");
  }, T);
  it("a name mixing Latin with Cyrillic or Greek lookalikes is refused with a plain reason (add and first set-up)", async () => {
    const A = await trialMac();
    for (const name of ["Dаnny Example", "Dr L. Examplе", "Αnna Nurse"]) {   // Cyrillic а, Cyrillic е, Greek Α
      const r = await tryIt(() => A.acc.addPerson(A.P(A.danny), { name, job: "x", level: "Work" }));
      expect(r.ok, name).toBe(false);
      expect((r as any).why).toMatch(/mixes .* letters that look alike/);
    }
    // all in one alphabet is fine
    expect((await A.acc.addPerson(A.P(A.danny), { name: "Иван Пример", job: "x", level: "Work" })).name).toBe("Иван Пример");
    const fresh = new Accounts(await Door.open({ backend: new MemoryBackend(), device: "mac-cccccccccc", now, real: true }));
    const s = await tryIt(() => fresh.setUp({ name: "Mаx Example", job: "Ops" }, "a-long-pass-1", "a-long-pass-1"));
    expect(s.ok).toBe(false);
  }, T);
});

describe("B162 DEMO backups recognised only by DEMO-only marks", () => {
  it("a real backup made after the base settings were saved is not taken for DEMO data, and restores", async () => {
    const A = await trialMac();
    await A.set.saveBase(A.P(A.danny), { baseName: "Example base", country: "PG", timeZone: "Pacific/Port_Moresby", dateStyle: "long", dayShift: "07:00–19:00", nightShift: "19:00–07:00" } as any);
    const bs = new BackupStore(A.d, new MemoryFiles());
    const text = bs.exportFile(A.P(A.danny)).text;
    expect(looksLikeDemo(JSON.parse(text).data.messages)).toBe(false);
    expect(bs.check(A.P(A.danny), text).ok).toBe(true);
    const r = await bs.restore(A.P(A.danny), text, true);
    expect(r.safety).toMatch(/before-restore/);
  }, T);
  it("a DEMO backup with every id renamed and the marks dropped is still recognised by the DEMO names (spaces, invisible letters)", async () => {
    const demoSide = await Door.open({ backend: new MemoryBackend(), device: "d", now, seed: demoSeedChanges });
    const bs = new BackupStore(demoSide, new MemoryFiles());
    const cara = demoSide.records("person").find(p => p.level === "Manage")!;
    const o = JSON.parse(bs.exportFile(cara).text);
    o.side = "real";
    const map = new Map<string, string>(); let n = 0;
    const re = (s: string) => { if (!map.has(s)) map.set(s, "x" + (n++).toString(36) + "-r"); return map.get(s)!; };
    const ids = new Set<string>(); for (const m of o.data.messages) { ids.add(m.recordId); ids.add(m.messageId); if (m.by !== "demo") ids.add(m.by); }
    let txt = JSON.stringify(o.data.messages);
    for (const id of ids) txt = txt.split(JSON.stringify(id)).join(JSON.stringify(re(id)));
    const msgs = JSON.parse(txt).map((m: any) => ({ ...m, by: m.by === "demo" ? "x0-r" : m.by, data: Object.fromEntries(Object.entries(m.data).filter(([k]) => k !== "demo")) }))
      .map((m: any) => m.recordType === "person" && m.op === "create" ? { ...m, data: { ...m.data, name: " " + m.data.name.replace(" ", " ​") } } : m);
    expect(looksLikeDemo(msgs)).toBe(true);
    expect(checkBackup(JSON.stringify({ ...o, data: { messages: msgs } }), undefined, { real: true }).ok).toBe(false);
    // renamed ids but the DEMO mark kept: recognised too
    const marked = JSON.parse(txt).map((m: any) => ({ ...m, by: m.by === "demo" ? "x0-r" : m.by }));
    expect(looksLikeDemo(marked)).toBe(true);
  }, T);
});

describe("B164 a restore never brings an archived person back", () => {
  it("an archived Manage person stays archived after restoring an older backup, and can't sign in", async () => {
    const A = await trialMac();
    const files = new MemoryFiles();
    const m = (await A.acc.addPerson(A.P(A.danny), { name: "Mo Manager", job: "Ops", level: "Manage" })).id;
    const code = await A.acc.giveOneTime(A.P(A.danny), m);
    await A.acc.signIn(m, code); await A.acc.setOwnPassword(m, code, "mo-pass-1234", "mo-pass-1234");
    const old = new BackupStore(A.d, files).exportFile(A.P(A.danny)).text;
    await A.acc.archive(A.P(A.danny), m);
    // someone added after the backup stays as they are (not archived by the restore)
    const nia = (await A.acc.addPerson(A.P(A.danny), { name: "Nia Later", job: "Nurse", level: "Work" })).id;
    await new BackupStore(A.d, files).restore(A.P(A.danny), old, true);
    expect(A.d.get("person", m)!.state).toBe("Archived");
    expect((await A.acc.signIn(m, "mo-pass-1234")).ok).toBe(false);
    expect(A.d.get("person", nia)!.state).toBe("Active");
    // they come back only by Restore person
    await A.acc.restore(A.P(A.danny), m);
    expect(A.d.get("person", m)!.state).toBe("Active");
  }, T);
  it("someone deleted (by mistake) since the backup comes back archived, never Active", async () => {
    const A = await trialMac();
    const files = new MemoryFiles();
    const zed = (await A.acc.addPerson(A.P(A.danny), { name: "Zed Mistake", job: "x", level: "Work" })).id;
    const old = new BackupStore(A.d, files).exportFile(A.P(A.danny)).text;
    await A.acc.deleteMistake(A.P(A.danny), zed);
    await new BackupStore(A.d, files).restore(A.P(A.danny), old, true);
    expect(A.d.get("person", zed)?.state).toBe("Archived");
  }, T);
});

describe("B167 every wrong password and PIN recorded; sign-ins and PIN changes logged", () => {
  it("4 wrong passwords then the right one: each wrong one and the sign-in are events; never what was typed", async () => {
    const A = await trialMac();
    for (let i = 0; i < 4; i++) await A.acc.signIn(A.danny, "SECRET-TYPED-" + i);
    expect(A.acc.signInTries(A.danny)).toBe(4);
    const ev = A.d.messages().filter(m => m.recordType === "event" && m.data.what === "wrong password" && m.data.personId === A.danny);
    expect(ev.length).toBe(4);
    expect((await A.acc.signIn(A.danny, "danny-pass-123")).ok).toBe(true);
    expect(A.d.records("event").some(e => e.what === "signed in" && e.personId === A.danny)).toBe(true);
    expect(JSON.stringify(A.d.messages())).not.toContain("SECRET-TYPED");
  }, T);
  it("the wrong-password list is shown to the person (DEMO side: no rules needed)", async () => {
    const d = await Door.open({ backend: new MemoryBackend(), device: "d", now, seed: demoSeedChanges });
    const acc = new Accounts(d);
    for (let i = 0; i < 3; i++) await acc.signIn("demo-p1", "nope" + i);
    expect(acc.wrongPasswordAlerts("demo-p1").length).toBe(3);
  }, T);
  it("12 wrong PINs, 4 between each right use: every one recorded and shown to the doctor; PIN changes logged", async () => {
    const A = await trialMac();
    const anna = A.P(A.anna);
    for (let round = 0; round < 3; round++) {
      for (let i = 0; i < 4; i++) await tryIt(() => A.reg.takeOut(anna, { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: A.drM, reason: "test", how: "pin", doctor: A.drL, pin: "00000" + i }));
      expect(A.reg.pinTries(A.drL)).toBe(4);
      await A.reg.takeOut(A.P(A.drL), { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: A.anna, reason: "patient", how: "self", myPin: PIN_L });
    }
    expect(A.reg.wrongPinAlerts(A.drL).length).toBe(12);
    expect(A.reg.wrongPinAlerts(A.drL)[0].createdBy).toBe(A.anna);
    const n0 = A.d.log().length;
    await A.reg.setPin(A.P(A.drL), "777111", "777111", PIN_L);
    expect(A.d.log().length).toBeGreaterThan(n0);
    expect(A.d.records("event").some(e => e.what === "PIN changed" && e.personId === A.drL)).toBe(true);
    expect(JSON.stringify(A.d.messages())).not.toContain("777111");
  }, T);
});

describe("B169 the PIN-reset notice, whatever the clocks", () => {
  it("a reset made on a Mac whose clock is 3 hours behind is still shown on the other Mac", async () => {
    const { A, B, f, PB, regB } = await twoMacs();
    await regB.setPin(PB(A.drL), PIN_L, PIN_L);
    await B.sync(); await A.d.sync();
    const be = new MemoryBackend(); await be.commit(A.d.messages() as any, { toOutbox: false });
    let ca = now() - 3 * 3600e3;
    const A2 = await Door.open({ backend: be, device: "mac-aaaaaaaaaa", now: () => (ca += 1000), real: true, transport: f.transport("mac-aaaaaaaaaa") });
    await new RegisterStore(A2).resetPin(A2.get("person", A.drM)!, A.drL);
    await A2.sync(); await B.sync();
    expect(regB.pinNotice(A.drL)).not.toBeNull();
  }, T);
  it("reset on A while her PIN on B still works: the notice shows on both Macs until she confirms with her PIN", async () => {
    const { A, B, PB, regB } = await twoMacs();
    await regB.setPin(PB(A.drL), PIN_L, PIN_L);
    await A.reg.resetPin(A.P(A.drM), A.drL);
    await A.d.sync(); await B.sync();
    expect(regB.pinNotice(A.drL)).not.toBeNull();
    expect(A.reg.pinNotice(A.drL)).not.toBeNull();
    // someone else can't clear it for her
    expect((await tryIt(() => regB.confirmPinNotice(PB(A.drM), PIN_L))).ok).toBe(true);   // Dr M has no open reset: nothing happens
    expect(regB.pinNotice(A.drL)).not.toBeNull();
    expect((await tryIt(() => regB.confirmPinNotice(PB(A.drL), "000999"))).ok).toBe(false);
    await regB.confirmPinNotice(PB(A.drL), PIN_L);
    await B.sync(); await A.d.sync();
    expect(regB.pinNotice(A.drL)).toBeNull();
    expect(A.reg.pinNotice(A.drL)).toBeNull();
  }, T);
});

describe("B172 nightly backups pruned by the order they were made", () => {
  it("a clock a year behind: the new backup is kept; a future-dated one doesn't stay for ever", async () => {
    const A = await trialMac();
    const files = new MemoryFiles();
    const bs = new BackupStore(A.d, files);
    const day = 864e5, t = Date.UTC(2026, 10, 1, 8), keep = clock;
    for (let i = 0; i < 31; i++) { setClock(t + i * day); await bs.nightly(); }
    expect((await files.list()).length).toBe(KEEP);
    setClock(Date.UTC(2025, 10, 28, 8));
    const made = await bs.nightly();
    expect((await files.list()).some(f => f.name === made)).toBe(true);
    expect((await files.list())[0].name).toBe(made);
    setClock(Date.UTC(2027, 10, 28, 8)); const fut = await bs.nightly();
    for (let i = 31; i < 31 + KEEP; i++) { setClock(t + i * day); await bs.nightly(); }
    expect((await files.list()).some(f => f.name === fut)).toBe(false);
    setClock(keep);
  }, T);
  it("nightlyToPrune never names the one just made", () => {
    const order = Array.from({ length: KEEP + 1 }, (_, i) => `medical-suite-backup-2026-01-${String(i + 1).padStart(2, "0")}.json`);
    expect(nightlyToPrune(order, order[0])).toEqual([order[1]]);
  });
});

describe("B174 the sign-in pause", () => {
  it("12 wrong passwords at the same moment: at most 5 checked, and the pause is on afterwards", async () => {
    const A = await trialMac();
    const rs = await Promise.all(Array.from({ length: 12 }, (_, i) => A.acc.signIn(A.danny, "wrong-guess-" + i)));
    const checked = rs.filter(r => !r.ok && !/paused on this computer for \d+ more/.test(r.why)).length;
    expect(checked).toBeLessThanOrEqual(5);
    expect(A.acc.signInLocked(A.danny)).toBeGreaterThan(0);
    expect((await A.acc.signIn(A.danny, "danny-pass-123")).ok).toBe(false);
  }, T);
  it("a 6th try running when the 5th sets the pause can't wipe it", async () => {
    const A = await trialMac();
    for (let i = 0; i < 4; i++) await A.acc.signIn(A.danny, "bad" + i);
    await Promise.all([A.acc.signIn(A.danny, "bad5"), A.acc.signIn(A.danny, "bad6")]);
    expect(A.acc.signInLocked(A.danny)).toBeGreaterThan(0);
    expect((await A.acc.signIn(A.danny, "danny-pass-123")).ok).toBe(false);
  }, T);
  it("a clock a year ahead when the pause starts: once the clock is right, the pause is never more than 15 minutes", async () => {
    const A = await trialMac();
    const real = clock;
    setClock(real + 365 * 864e5);
    for (let i = 0; i < 5; i++) await A.acc.signIn(A.danny, "bad" + i);
    setClock(real + 60e3);
    expect(A.acc.signInLocked(A.danny)).toBeLessThanOrEqual(15);
    // B212 (hostile round 4): a clock that went back never ends the pause: a full 15 minutes from now, then it is over
    expect((await A.acc.signIn(A.danny, "danny-pass-123")).ok).toBe(false);
    setClock(clock + 16 * 60e3);
    expect((await A.acc.signIn(A.danny, "danny-pass-123")).ok).toBe(true);
    // the PIN pause the same
    setClock(real + 365 * 864e5);
    for (let i = 0; i < 5; i++) await tryIt(() => A.reg.takeOut(A.P(A.anna), { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: A.drM, reason: "t", how: "pin", doctor: A.drL, pin: "00000" + i }));
    setClock(real + 120e3);
    expect(A.reg.pinLocked(A.drL)).toBeLessThanOrEqual(15);
  }, T);
  it("changing one's own password respects the pause and counts wrong tries", async () => {
    const A = await trialMac();
    for (let i = 0; i < 3; i++) await tryIt(() => A.acc.setOwnPassword(A.danny, "guess" + i, "new-pass-12345", "new-pass-12345"));
    expect(A.acc.signInTries(A.danny)).toBe(3);
    for (let i = 3; i < 5; i++) await tryIt(() => A.acc.setOwnPassword(A.danny, "guess" + i, "new-pass-12345", "new-pass-12345"));
    expect(A.acc.signInLocked(A.danny)).toBeGreaterThan(0);
    const good = await tryIt(() => A.acc.setOwnPassword(A.danny, "danny-pass-123", "taken-over-123", "taken-over-123"));
    expect(good.ok).toBe(false);
    expect((good as any).why).toMatch(/paused/);
  }, T);
  it("Management lifts a pause (recorded); a new one-time password lifts it too", async () => {
    const A = await trialMac();
    for (let i = 0; i < 5; i++) await A.acc.signIn(A.danny, "bad" + i);
    expect(A.acc.signInLocked(A.danny)).toBeGreaterThan(0);
    expect((await tryIt(() => A.acc.liftPause(A.P(A.anna), A.danny))).ok).toBe(false);
    await A.acc.liftPause(A.P(A.drL), A.danny);
    expect(A.acc.signInLocked(A.danny)).toBe(0);
    expect(A.d.records("event").some(e => e.what === "sign-in pause lifted" && e.personId === A.danny && e.createdBy === A.drL)).toBe(true);
    for (let i = 0; i < 5; i++) await A.acc.signIn(A.danny, "bad" + i);
    const code = await A.acc.giveOneTime(A.P(A.drL), A.danny);
    expect((await A.acc.signIn(A.danny, code)).ok).toBe(true);
  }, T);
});

describe("B175 'stay signed in' ends with a password reset, an archive or a restore", () => {
  it("a one-time password from Management ends it; archive + restore don't bring it back", async () => {
    const A = await trialMac();
    const code = await A.acc.giveOneTime(A.P(A.danny), A.anna);
    await A.acc.signIn(A.anna, code); await A.acc.setOwnPassword(A.anna, code, "anna-pass-123", "anna-pass-123");
    await A.acc.stay(A.anna);
    expect(A.acc.stayed()).toBe(A.anna);
    await A.acc.giveOneTime(A.P(A.danny), A.anna);
    expect(A.acc.stayed()).toBeNull();
    // signed in again with her own password (a fresh one), staying signed in; archived and restored on another computer
    const c2 = await A.acc.giveOneTime(A.P(A.danny), A.anna);
    await A.acc.setOwnPassword(A.anna, c2, "anna-pass-456", "anna-pass-456");
    await A.acc.stay(A.anna);
    expect(A.acc.stayed()).toBe(A.anna);
    await A.d.applyAll([{ recordType: "person", recordId: A.anna, op: "archive", by: A.danny }]);
    expect(A.acc.stayed()).toBeNull();
    await A.d.applyAll([{ recordType: "person", recordId: A.anna, op: "restore", by: A.danny }]);
    expect(A.acc.stayed()).toBeNull();
  }, T);
});

describe("B176 nobody marks their own kept work as checked", () => {
  it("a Manage-level nurse whose profession was taken away offline can't check her own kept work; Danny can", async () => {
    const { A, B, f, PB, invB } = await twoMacs();
    const nia = (await A.acc.addPerson(A.P(A.danny), { name: "Nia Manager", job: "Nurse", level: "Manage" })).id;
    await A.acc.setProfession(A.P(A.danny), nia, "Nurse");
    await A.d.sync(); await B.sync();
    await offline(A.d, B);
    await A.acc.setProfession(A.P(A.danny), nia, "Other");
    await invB.adjust(PB(nia), A.gauze, "dispense", 3);
    await A.d.setTransport(f.transport("mac-aaaaaaaaaa")); await B.setTransport(f.transport("mac-bbbbbbbbbb")); await A.d.sync(); await B.sync(); await A.d.sync();
    const mine = A.reg.toCheckAfterLoss().find(x => x.by === nia);
    expect(mine).toBeTruthy();
    const r = await tryIt(() => A.reg.markChecked(A.P(nia), mine!.key));
    expect(r.ok).toBe(false);
    await A.reg.markChecked(A.P(A.danny), mine!.key);
    expect(A.reg.toCheckAfterLoss().some(x => x.key === mine!.key)).toBe(false);
  }, T);
});

describe("B178 a person the register names is never deleted", () => {
  it("a nurse who only witnessed a morphine take-out can't be deleted", async () => {
    const A = await trialMac();
    const bea = (await A.acc.addPerson(A.P(A.danny), { name: "Bea Witness", job: "Nurse", level: "Work" })).id;
    await A.acc.setProfession(A.P(A.danny), bea, "Nurse");
    await A.reg.takeOut(A.P(await nurse2(A)), { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: bea, reason: "case", how: "pin", doctor: A.drL, pin: PIN_L });
    expect(A.acc.deleteProblem(A.P(A.danny), bea)).toMatch(/named in the controlled-drug register/);
    expect((await tryIt(() => A.acc.deleteMistake(A.P(A.danny), bea))).ok).toBe(false);
  }, T);
});

describe("B181 one-time passwords expire; a damaged check value gets a message", () => {
  it("a one-time password works for 72 hours; then sign-in says to ask for a new one", async () => {
    const A = await trialMac();
    const code = await A.acc.giveOneTime(A.P(A.danny), A.anna);
    const t0 = clock;
    setClock(t0 + 71 * 3600e3);
    expect((await A.acc.signIn(A.anna, code)).ok).toBe(true);
    setClock(t0 + 73 * 3600e3);
    const r = await A.acc.signIn(A.anna, code);
    expect(r.ok).toBe(false);
    expect((r as any).why).toMatch(/ask management for a new one/i);
    expect((await tryIt(() => A.acc.setOwnPassword(A.anna, code, "anna-pass-123", "anna-pass-123"))).ok).toBe(false);
  }, T);
  it("a damaged stored check value (rounds 0) gives the plain message, never a technical error", async () => {
    const A = await trialMac();
    const c = await makeCredential("own-old-pass", { mustChange: false, setBy: A.drM, at: clock, iterations: 1000 });
    await A.d.setLocal("cred:" + A.drM, { ...c, iterations: 0 });
    const r = await tryIt(() => A.acc.signIn(A.drM, "own-old-pass"));
    expect(r.ok).toBe(true);
    expect((r as any).r).toEqual({ ok: false, why: DAMAGED_PASSWORD });
  }, T);
});

describe("B184 (Q63 = A) PINs of 6 digits; older short PINs work until changed", () => {
  it("a new PIN of 4 digits is refused; an old 4-digit PIN still works and is flagged; changing it clears the flag", async () => {
    const A = await trialMac();
    expect((await tryIt(() => A.reg.setPin(A.P(A.drM), "4826", "4826", PIN_M))).ok).toBe(false);
    await A.d.setLocal("pin:" + A.drM, await makeCredential("4826", { mustChange: false, setBy: A.drM, at: clock }));   // set before the rule
    expect(A.reg.pinTooShort(A.drM)).toBe(false);   // not known until used
    await A.reg.takeOut(A.P(A.drM), { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: A.anna, reason: "p", how: "self", myPin: "4826" });
    expect(A.reg.pinTooShort(A.drM)).toBe(true);
    await A.reg.setPin(A.P(A.drM), "593017", "593017", "4826");
    expect(A.reg.pinTooShort(A.drM)).toBe(false);
  }, T);
  it("the DEMO PIN 1234 still works on the DEMO side and is never flagged", async () => {
    const d = await Door.open({ backend: new MemoryBackend(), device: "d", now, seed: demoSeedChanges });
    const reg = new RegisterStore(d);
    const ben = d.get("person", "demo-p2")!, anna = d.get("person", "demo-p1")!;
    const M = d.records("item").find(i => i.controlled === true)!.id;
    const line = d.records("line").find(l => l.itemId === M && Number(l.qty) > 0)!;
    await reg.takeOut(anna, { itemId: M, lineId: line.id, qty: 1, witness: "demo-p4", reason: "p", how: "pin", doctor: ben.id, pin: "1234" });
    expect(reg.pinTooShort(ben.id)).toBe(false);
  }, T);
});

describe("B179 (Q64 = A) changing the Head Doctor is a handover", () => {
  it("needs the current Head Doctor's PIN, is saved in her name and passes the rules", async () => {
    const A = await trialMac();
    const r = await tryIt(() => A.reg.setHead(A.P(A.danny), A.drM, true));
    expect(r.ok).toBe(false); expect((r as any).why).toMatch(/handover.*Dr L\. Example/);
    expect((await tryIt(() => A.reg.setHead(A.P(A.danny), A.drM, true, undefined, "000999"))).ok).toBe(false);
    await A.reg.setHead(A.P(A.danny), A.drM, true, undefined, PIN_L);
    expect(A.reg.heads().map(h => h.id)).toEqual([A.drM]);
    expect(A.d.refused()).toEqual([]);
  }, T);
  it("the Head archived: Management names the next one without a PIN, and every doctor is told", async () => {
    const A = await trialMac();
    const drN = (await A.acc.addPerson(A.P(A.danny), { name: "Dr N. Third", job: "Doctor", level: "Work" })).id;
    await A.acc.setProfession(A.P(A.danny), drN, "Doctor"); await A.acc.setMedicalCode(A.P(drN), "PNG-MED-0003"); await A.reg.grant(A.P(A.drL), drN);
    await A.reg.setHead(A.P(A.danny), A.drM, true, undefined, PIN_L);
    await A.acc.archive(A.P(A.danny), A.drM);
    await A.reg.setHead(A.P(A.danny), drN, true);
    expect(A.reg.heads().map(h => h.id)).toEqual([drN]);
    expect(A.reg.headNotices().length).toBe(1);
  }, T);
});

describe("B180 (Q65 = A) a witness is a doctor or nurse at Work or Manage level", () => {
  it("Management (a pilot) or a View-level nurse can't witness; the list holds only doctors and nurses at Work or Manage", async () => {
    const A = await trialMac();
    const bo = await nurse2(A);
    const out = { itemId: A.morphine, lineId: A.mLine, qty: 1, reason: "p", how: "pin" as const, doctor: A.drL, pin: PIN_L };
    const r1 = await tryIt(() => A.reg.takeOut(A.P(bo), { ...out, witness: A.danny }));
    expect((r1 as any).why).toMatch(/isn't entered as a doctor or nurse/);
    const vi = (await A.acc.addPerson(A.P(A.danny), { name: "Vi Viewer", job: "Nurse", level: "View" })).id;
    await A.acc.setProfession(A.P(A.danny), vi, "Nurse");
    expect((await tryIt(() => A.reg.takeOut(A.P(bo), { ...out, witness: vi })) as any).why).toMatch(/View level/);
    expect(A.reg.witnesses(A.P(A.drL)).map(p => p.id).sort()).toEqual([A.anna, bo, A.drM].sort());
  }, T);
});

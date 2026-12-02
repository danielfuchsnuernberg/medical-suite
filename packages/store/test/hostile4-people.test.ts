// Hostile round 4, fixer "people": B191, B207, B211, B212, B213, B215 (register part), B216, B221 (staff numbers), B222 (restore
// preview). Repros from scratchpad/hunt4/people, hunt4/life. Invented names only.
import { describe, it, expect } from "vitest";
import { trialMac, twoMacs, now, setClock, clock, folder, tables, Door, MemoryBackend, Accounts, InventoryStore, RegisterStore, BackupStore, MemoryFiles, PIN_L } from "./hostile2Helpers";
import { makeCredential } from "@md/core";
import { checkBackup, makeBackup } from "../src/backup";

const T = 180000, H = 3600e3;
const tryIt = async (f: () => Promise<unknown>) => { try { return { ok: true as const, r: await f() }; } catch (e) { return { ok: false as const, why: String((e as Error).message) }; } };

describe("B191 the Head Doctor mark never moves without her PIN and without a notice", () => {
  it("Management can't lower the Head Doctor to View (so can't name another without her PIN that way)", async () => {
    const A = await trialMac();
    expect(A.reg.isHead(A.drL)).toBe(true);
    expect((await tryIt(() => A.reg.setHead(A.P(A.danny), A.drM, true))).ok).toBe(false);
    const low = await tryIt(() => A.acc.setLevel(A.P(A.danny), A.drL, "View"));
    expect(low.ok).toBe(false);
    expect((low as any).why).toMatch(/is the Head Doctor\. The Head Doctor mark is handed over first/);
    expect((await tryIt(() => A.reg.setHead(A.P(A.danny), A.drM, true))).ok).toBe(false);
    expect(A.reg.heads().map(p => p.id)).toEqual([A.drL]);
    // after a handover with her PIN she can be lowered
    await A.reg.setHead(A.P(A.danny), A.drM, true, undefined, PIN_L);
    await A.acc.setLevel(A.P(A.danny), A.drL, "Work");
    expect(A.reg.headNotices().length).toBe(0);
  }, T);
  it("the Head archived, Management names the only other doctor: every doctor is told (however few doctors are left)", async () => {
    const A = await trialMac();
    await A.acc.archive(A.P(A.danny), A.drL);
    expect(A.reg.doctors().length).toBe(1);
    await A.reg.setHead(A.P(A.danny), A.drM, true);
    expect(A.reg.heads().map(p => p.id)).toEqual([A.drM]);
    expect(A.reg.headNotices().length).toBe(1);
    expect(A.reg.headNotices()[0].personId).toBe(A.drM);
  }, T);
});

describe("B207 set-up never comes back on a computer that was set up", () => {
  it("Mac B: its only password holder is archived on Mac A: no set-up, sign-in says so", async () => {
    const { A, B, accB } = await twoMacs();
    expect(accB.needsSetUp()).toBe(false);
    await A.acc.archive(A.P(A.danny), A.drL);
    await A.d.sync(); await B.sync();
    expect(accB.needsSetUp()).toBe(false);
    expect(accB.nobodyCanSignIn()).toBe(true);
    const r = await tryIt(() => accB.setUp({ personId: A.danny }, "evil-pass-123", "evil-pass-123"));
    expect(r.ok).toBe(false);
    expect((r as any).why).toMatch(/already set up/);
    expect((await accB.signIn(A.danny, "evil-pass-123")).ok).toBe(false);
  }, T);
  it("Mac A: its password holder archived by another Manager through the folder: no set-up", async () => {
    const A = await trialMac();
    const mo = (await A.acc.addPerson(A.P(A.danny), { name: "Mo Manager", job: "Ops", level: "Manage" })).id;
    await A.d.apply({ recordType: "person", recordId: A.danny, op: "archive", by: mo } as any);
    expect(A.d.get("person", A.danny)!.state).toBe("Archived");
    expect(A.acc.needsSetUp()).toBe(false);
  }, T);
  it("a new computer joining the folder keeps its own path: set up once, then never again", async () => {
    const { A, f } = await twoMacs();
    const C = await Door.open({ backend: new MemoryBackend(), transport: f.transport("mac-cccccccccc"), device: "mac-cccccccccc", now, real: true });
    await C.sync();
    const accC = new Accounts(C);
    expect(accC.needsSetUp()).toBe(true);
    await accC.setUp({ personId: A.danny }, "danny-c-pass-1", "danny-c-pass-1");
    expect(accC.needsSetUp()).toBe(false);
  }, T);
});

describe("B211 a sign-in never writes over a password given meanwhile", () => {
  it("old-rounds password signing in while Management gives a one-time password: the one-time password works", async () => {
    const A = await trialMac();
    const id = (await A.acc.addPerson(A.P(A.danny), { name: "Uma Old", job: "Nurse", level: "Work" })).id;
    await A.d.setLocal("cred:" + id, await makeCredential("old-pass-1234", { mustChange: false, setBy: id, at: now(), iterations: 100_000 }));
    const [sr, code] = await Promise.all([A.acc.signIn(id, "old-pass-1234"), A.acc.giveOneTime(A.P(A.danny), id)]);
    expect(A.d.local<any>("cred:" + id).mustChange).toBe(true);
    expect(sr.ok).toBe(false);
    expect((await A.acc.signIn(id, code as string)).ok).toBe(true);
    expect((await A.acc.signIn(id, "old-pass-1234")).ok).toBe(false);
  }, T);
});

describe("B212 the clock never revives a one-time password or ends a pause", () => {
  it("expired one-time password: setting the clock back doesn't make it work again", async () => {
    const A = await trialMac();
    const id = (await A.acc.addPerson(A.P(A.danny), { name: "Olu Late", job: "Nurse", level: "Work" })).id;
    const code = await A.acc.giveOneTime(A.P(A.danny), id);
    const given = clock;
    setClock(given + 80 * H);
    expect((await A.acc.signIn(id, code)).ok).toBe(false);
    setClock(given + 1 * H);
    const r = await A.acc.signIn(id, code);
    setClock(given + 100 * H);
    expect(r.ok).toBe(false);
    expect((r as any).why).toMatch(/run out/);
  }, T);
  it("a one-time password given while the clock was a year ahead has run out once the clock is right", async () => {
    const A = await trialMac();
    const id = (await A.acc.addPerson(A.P(A.danny), { name: "Pia Future", job: "Nurse", level: "Work" })).id;
    const real = clock;
    setClock(real + 365 * 24 * H);
    const code = await A.acc.giveOneTime(A.P(A.danny), id);
    setClock(real + 71 * 24 * H);
    const r = await A.acc.signIn(id, code);
    setClock(real + 400 * 24 * H);
    expect(r.ok).toBe(false);
    expect((r as any).why).toMatch(/run out/);
    // a new one given with the right clock works
    setClock(real + 72 * 24 * H);
    const code2 = await A.acc.giveOneTime(A.P(A.danny), id);
    expect((await A.acc.signIn(id, code2)).ok).toBe(true);
  }, T);
  it("sign-in pause: the clock set back 20 minutes doesn't end it", async () => {
    const A = await trialMac();
    const id = (await A.acc.addPerson(A.P(A.danny), { name: "Nia Nurse", job: "Nurse", level: "Work" })).id;
    const code = await A.acc.giveOneTime(A.P(A.danny), id);
    await A.acc.setOwnPassword(id, code, "nia-pass-1234", "nia-pass-1234");
    for (let i = 0; i < 5; i++) await A.acc.signIn(id, "wrong-" + i);
    const t0 = clock;
    setClock(t0 - 20 * 60e3);
    expect(A.acc.signInLocked(id)).toBeGreaterThan(0);
    const r = await A.acc.signIn(id, "nia-pass-1234");
    expect(r.ok).toBe(false);
    expect((r as any).why).toMatch(/paused/);
    setClock(clock + 16 * 60e3);
    expect((await A.acc.signIn(id, "nia-pass-1234")).ok).toBe(true);
    setClock(t0 + 60 * 60e3);
  }, T);
  it("PIN pause: the same with the clock set back", async () => {
    const A = await trialMac();
    for (let i = 0; i < 5; i++) await tryIt(() => A.reg.takeOut(A.P(A.anna), { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: A.drM, reason: "x", how: "pin", doctor: A.drL, pin: "11111" + i }));
    expect(A.reg.pinLocked(A.drL)).toBeGreaterThan(0);
    const t0 = clock; setClock(t0 - 20 * 60e3);
    expect(A.reg.pinLocked(A.drL)).toBeGreaterThan(0);
    const r = await tryIt(() => A.reg.takeOut(A.P(A.anna), { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: A.drM, reason: "x", how: "pin", doctor: A.drL, pin: PIN_L }));
    setClock(t0 + 60 * 60e3);
    expect(r.ok).toBe(false);
    expect((r as any).why).toMatch(/paused/);
  }, T);
});

describe("B213 change-password tries for someone with no password are refused, never counted", () => {
  it("five tries: no pause, no wrong-password alerts", async () => {
    const A = await trialMac();
    const id = (await A.acc.addPerson(A.P(A.danny), { name: "Quin None", job: "Nurse", level: "Work" })).id;
    for (let i = 0; i < 5; i++) {
      const r = await tryIt(() => A.acc.setOwnPassword(id, "x" + i, "new-pass-123", "new-pass-123"));
      expect((r as any).why).toMatch(/no password on this computer yet/);
    }
    expect(A.acc.signInLocked(id)).toBe(0);
    expect(A.acc.signInTries(id)).toBe(0);
    expect(A.acc.wrongPasswordAlerts(id).length).toBe(0);
  }, T);
});

describe("B215 marking a drug controlled finds the same drug written another way", () => {
  async function three() {
    const A = await trialMac();
    const a = await A.inv.addItem(A.P(A.drL), { name: "Ketamine 50mg/ml", locationId: A.store, qty: 10 });
    const b = await A.inv.addItem(A.P(A.drL), { name: "Ketamine 50 mg/ml", locationId: A.bag, qty: 2 });
    const c = await A.inv.addItem(A.P(A.drL), { name: "Ketamine 50mg/1ml", locationId: A.bag, qty: 1 });
    return { A, a, b, c };
  }
  it("sameDrug lists them; marking returns the open ones, listed until a doctor answers each (Q80: any doctor, no witness)", async () => {
    const { A, a, b, c } = await three();
    expect(A.reg.sameDrug(a).map(x => [x.item.id, x.how])).toEqual([[b, "same"], [c, "near"]]);
    const open = await A.reg.setControlled(A.P(A.drL), a, true, { witness: A.anna, myPin: PIN_L });
    expect((open as any[]).map(x => x.item.id)).toEqual([b, c]);
    expect(A.reg.sameDrugOpen().map(x => [x.drug.id, x.item.id])).toEqual([[a, b], [a, c]]);
    // Q80 (1 Dec 2026): answers need a doctor (any doctor, not only the Head Doctor) and her PIN; no witness
    expect((await tryIt(() => A.reg.decideSameDrug(A.P(A.anna), b, a, "controlled", ""))).ok).toBe(false);          // a nurse
    expect((await tryIt(() => A.reg.decideSameDrug(A.P(A.drM), b, a, "controlled", "000000"))).ok).toBe(false);     // a wrong PIN
    await A.reg.decideSameDrug(A.P(A.drM), b, a, "controlled", "482614");                                          // Dr M, not the Head Doctor
    expect(A.d.get("item", b)!.controlled).toBe(true);
    expect(A.reg.balance(b)).toBe(2);
    await A.reg.decideSameDrug(A.P(A.drL), c, a, "different", PIN_L);
    expect(A.d.get("item", c)!.controlled).toBe(false);
    expect(A.d.get("item", c)!.notSameDrug).toEqual([a]);
    expect(A.reg.sameDrugOpen()).toEqual([]);
    expect(A.d.refused()).toEqual([]);
  }, T);
  it("answers sent with the tick are saved in the same save", async () => {
    const { A, a, b, c } = await three();
    const open = await A.reg.setControlled(A.P(A.drL), a, true, { witness: A.anna, myPin: PIN_L, sameDrug: { [b]: "controlled", [c]: "different" } });
    expect(open).toEqual([]);
    expect([A.d.get("item", a)!.controlled, A.d.get("item", b)!.controlled, A.d.get("item", c)!.controlled]).toEqual([true, true, false]);
    expect(A.reg.balance(a) + A.reg.balance(b)).toBe(12);
    expect(A.reg.sameDrugOpen()).toEqual([]);
  }, T);
  it("an item with the drug's name that turns up after it was marked: a doctor answers it later (decideSameDrug)", async () => {
    const A = await trialMac();
    // B287 (round 6): made as one save, as addItem on a computer that hadn't seen the marking makes it (a later line with stock for a
    // waiting item is refused by the rules)
    const shadow = "item-shadow-0901";
    await A.d.applyAll([{ recordType: "item", recordId: shadow, op: "create", data: { itemNo: "I-0901", name: "Morphine  (example)", categoryId: null, unit: "amp", controlled: false }, by: A.drL },
      { recordType: "line", op: "create", data: { itemId: shadow, locationId: A.store, qty: 3, required: null, lot: "", expiry: null }, by: A.drL }]);
    expect(A.reg.sameDrugOpen().map(x => [x.drug.id, x.item.id, x.how])).toEqual([[A.morphine, shadow, "same"]]);
    expect((await tryIt(() => A.reg.decideSameDrug(A.P(A.anna), shadow, A.morphine, "controlled", ""))).ok).toBe(false);   // Q80: a nurse can't (was: a witness is needed)
    await A.reg.decideSameDrug(A.P(A.drL), shadow, A.morphine, "controlled", PIN_L);                                          // Q80: no witness
    expect(A.d.get("item", shadow)!.controlled).toBe(true);
    expect(A.reg.balance(shadow)).toBe(3);
    expect(A.reg.sameDrugOpen()).toEqual([]);
    expect((await tryIt(() => A.reg.decideSameDrug(A.P(A.drL), shadow, A.morphine, "different", PIN_L))).ok).toBe(false);   // already answered
  }, T);
  it("two Macs end identical after the answers", async () => {
    const { A, B } = await twoMacs();
    const a = await A.inv.addItem(A.P(A.drL), { name: "Ketamine 50mg/ml", locationId: A.store, qty: 10 });
    const b = await A.inv.addItem(A.P(A.drL), { name: "Ketamine 50 mg/ml", locationId: A.bag, qty: 2 });
    await A.reg.setControlled(A.P(A.drL), a, true, { witness: A.anna, myPin: PIN_L, sameDrug: { [b]: "controlled" } });
    await A.d.sync(); await B.sync(); await A.d.sync();
    expect(tables(A.d)).toBe(tables(B));
    expect(B.get("item", b)!.controlled).toBe(true);
    expect(B.refused()).toEqual([]);
  }, T);
});

describe("B216 one DEMO-like name never makes real backups DEMO backups", () => {
  it("the real side refuses DEMO names for new people", async () => {
    const A = await trialMac();
    const r = await tryIt(() => A.acc.addPerson(A.P(A.danny), { name: "Cara  Demo", job: "Test", level: "Work" }));
    expect(r.ok).toBe(false);
    expect((r as any).why).toMatch(/name of a DEMO person/);
    expect((await tryIt(() => A.acc.addPerson(A.P(A.danny), { name: "Cara Demonte", job: "Test", level: "Work" }))).ok).toBe(true);
  }, T);
  it("a real backup holding one DEMO name (older data, deleted again) is restorable, also on the recovery screen", async () => {
    const A = await trialMac();
    const files = new MemoryFiles(), bk = new BackupStore(A.d, files);
    const c = await A.d.apply({ recordType: "person", op: "create", data: { name: "Cara Demo", job: "Test", level: "Work", office: "Medics", staffNo: "S-099" }, by: A.danny });
    await A.d.apply({ recordType: "person", recordId: c.recordId, op: "delete", data: { reason: "mistake", name: "Cara Demo" }, by: A.danny });
    await bk.nightly();
    const name = (await files.list())[0].name;
    expect((await bk.readSaved(A.P(A.danny), name)).ok).toBe(true);
    expect(checkBackup(await files.read(name), undefined, { real: true }).ok).toBe(true);
  }, T);
});

describe("B221 the same staff number given on two Macs offline", () => {
  it("both kept; the later one is “taken” on both Macs; a new number fixes it; both Macs identical", async () => {
    const { A, B, f, PB, accB } = await twoMacs();
    await A.d.setTransport(null); await B.setTransport(null);
    const mia = (await A.acc.addPerson(A.P(A.danny), { name: "Mia Example", job: "Pilot", level: "View" })).id;
    const lou = (await accB.addPerson(PB(A.drL), { name: "Lou Example", job: "Nurse", level: "Work" })).id;
    await A.d.setTransport(f.transport("mac-aaaaaaaaaa")); await B.setTransport(f.transport("mac-bbbbbbbbbb"));
    for (let i = 0; i < 3; i++) { await A.d.sync(); await B.sync(); }
    expect(A.d.get("person", mia)!.staffNo).toBe(A.d.get("person", lou)!.staffNo);
    expect(tables(A.d)).toBe(tables(B));
    const later = Number(A.d.get("person", mia)!.createdAt) < Number(A.d.get("person", lou)!.createdAt) ? lou : mia;
    const first = later === lou ? mia : lou;
    for (const acc of [A.acc, accB]) { expect(acc.staffNoTaken(later)).toBe(true); expect(acc.staffNoTaken(first)).toBe(false); }
    const no = await A.acc.newStaffNo(A.P(A.danny), later);
    for (let i = 0; i < 3; i++) { await A.d.sync(); await B.sync(); }
    expect(B.get("person", later)!.staffNo).toBe(no);
    for (const acc of [A.acc, accB]) expect(acc.staffNoTaken(later)).toBe(false);
    expect(tables(A.d)).toBe(tables(B));
    expect((await tryIt(() => A.acc.newStaffNo(A.P(A.anna), first))).ok).toBe(false);
  }, T);
});

describe("B222 the restore preview shows what the restore really does", () => {
  it("people stay as now, a bag made since is archived, counts after = the real result", async () => {
    const A = await trialMac();
    const bk = new BackupStore(A.d, new MemoryFiles());
    const text = bk.exportFile(A.P(A.danny)).text;
    await A.acc.addPerson(A.P(A.danny), { name: "Pat Example", job: "Nurse", level: "Work" });
    const bag9 = await A.set.add(A.P(A.danny), "bag", "Bag 9");
    const before = bk.current();
    const pv = await bk.restorePreview(A.P(A.danny), text);
    expect(pv.ok).toBe(true);
    if (!pv.ok) return;
    expect(bk.current()).toEqual(before);                                          // nothing changed here
    expect(pv.changes).toContainEqual({ recordType: "location", recordId: bag9, name: "Bag 9", what: "archives" });
    expect(pv.changes.some(c => c.recordType === "person")).toBe(false);
    expect(pv.after.people).toBe(before.people);                                   // nobody goes
    expect(pv.after.messages).toBeGreaterThan(before.messages);                    // the log only grows
    const r = await bk.restore(A.P(A.danny), text, true);
    expect(r.records).toBe(pv.records);
    expect(bk.current()).toEqual(pv.after);
  }, T);
  it("a refused backup gives the same refusal, nothing else", async () => {
    const A = await trialMac();
    const bk = new BackupStore(A.d, new MemoryFiles());
    const pv = await bk.restorePreview(A.P(A.danny), JSON.stringify(makeBackup([], "x", Date.now(), "real")));
    expect(pv.ok).toBe(false);
  }, T);
});

void folder; void InventoryStore; void RegisterStore;

describe("B216 a disguised DEMO backup is still recognised (every DEMO name), one name never", () => {
  it("looksLikeDemo by names needs all of them", async () => {
    const { looksLikeDemo } = await import("../src/backup");
    const { demoPeople } = await import("@md/core");
    const m = (name: string, i: number) => ({ messageId: "m" + i, recordType: "person", recordId: "r" + i, op: "create", at: i, by: "x", data: { name } });
    expect(looksLikeDemo([m("Cara Demo", 1), m("Dr Ben Sample", 2)])).toBe(false);
    expect(looksLikeDemo(demoPeople.map((p, i) => m(p.name, i)))).toBe(true);
  });
});

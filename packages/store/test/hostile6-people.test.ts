// Hostile round 6, fixer "people": B277 (a secret changes only after its note), B283 (24-hour delete window and wrong clocks),
// B295 (the same stock list after a restore that held it), B296 (an archive landing during a password check), B282 (the date in
// "already loaded"). Invented names and DEMO-style data only.
import { describe, it, expect } from "vitest";
import { trialMac, twoMacs, folder, now, setClock, msg, PIN_L, PIN_M, Door, MemoryBackend, Accounts, InventoryStore, BackupStore, MemoryFiles, SettingsStore } from "./hostile2Helpers";
import { Refused } from "../src/accounts";
import { demoSeedChanges } from "@md/core";

const T = 120_000;
const DAY = 864e5;

/** Makes write number `k` (counted from now: commits and per-computer values) fail, as a full disk or a crash would. */
function failWrite(d: Door, k: number) {
  const b = (d as any).o.backend as MemoryBackend;
  const orig = { commit: b.commit.bind(b), setMeta: b.setMeta.bind(b) };
  let n = 0;
  const hit = () => ++n === k;
  b.commit = async (cs, o) => { if (hit()) throw new Error("disk full (test)"); return orig.commit(cs, o); };
  b.setMeta = async (e) => { if (hit()) throw new Error("disk full (test)"); return orig.setMeta(e); };
  return { writes: () => n, restore: () => { b.commit = orig.commit; b.setMeta = orig.setMeta; }, backend: b };
}
/** The data as this computer holds it after a restart (only what was really stored). */
const reopen = async (b: MemoryBackend) => Door.open({ backend: b, device: "mac-aaaaaaaaaa", now, real: true });

type Op = { name: string; secret: string; what: string; about: (A: Awaited<ReturnType<typeof trialMac>>) => string;
  run: (A: Awaited<ReturnType<typeof trialMac>>) => Promise<unknown> };
const OPS: Op[] = [
  { name: "resetPin", secret: "pin:", what: "PIN reset", about: A => A.drL, run: A => A.reg.resetPin(A.P(A.drM), A.drL) },
  { name: "setPin (change)", secret: "pin:", what: "PIN being set", about: A => A.drL,   // B325: the note before the PIN is "PIN being set" ("PIN changed" follows the PIN)
    run: A => A.reg.setPin(A.P(A.drL), "135792", "135792", PIN_L) },
  { name: "giveOneTime", secret: "cred:", what: "one-time password given", about: A => A.anna, run: A => A.acc.giveOneTime(A.P(A.danny), A.anna) },
  { name: "setOwnPassword", secret: "cred:", what: "own password chosen", about: A => A.danny, run: A => A.acc.setOwnPassword(A.danny, "danny-pass-123", "danny-new-pass-456", "danny-new-pass-456") },
];

describe("B277 a PIN or password changes only after its note is in the log", () => {
  for (const op of OPS) {
    it(`${op.name}: a failed write at every point never leaves a changed secret without its note, and never says "nothing was changed" after it changed`, async () => {
      // how many writes the action makes when nothing fails
      const probe = await trialMac();
      const p = failWrite(probe.d, -1);
      await op.run(probe);
      const total = p.writes();
      expect(total).toBeGreaterThan(1);
      let changedSilently = 0, changedButSaidNothing = 0, checked = 0;
      for (let k = 1; k <= total; k++) {
        const A = await trialMac();
        const who = op.about(A), key = op.secret + who;
        const before = JSON.stringify(A.d.local(key) ?? null);
        const evBefore = A.d.records("event").filter(e => e.what === op.what && e.personId === who).length;
        const f = failWrite(A.d, k);
        const err = await op.run(A).then(() => null, e => e as Error);
        f.restore();
        for (const d of [A.d, await reopen(f.backend)]) {   // as shown now, and after a restart
          const changed = JSON.stringify(d.local(key) ?? null) !== before;
          const noted = d.records("event").filter(e => e.what === op.what && e.personId === who).length > evBefore;
          if (changed && !noted) changedSilently++;
          checked++;
        }
        const changedNow = JSON.stringify(A.d.local(key) ?? null) !== before;
        if (err && changedNow && /nothing was (changed|saved)/i.test(err.message)) changedButSaidNothing++;
        if (err && !changedNow && A.d.records("event").filter(e => e.what === op.what && e.personId === who).length > evBefore)
          expect(err.message).toMatch(/was not|No one-time password was given/);   // said plainly: not changed, the note says it was tried
      }
      expect(checked).toBe(total * 2);
      expect(changedSilently).toBe(0);
      expect(changedButSaidNothing).toBe(0);
    }, T);
  }
  it("resetPin: the PIN can't be erased (disk full right after the note): the screen says the PIN was not reset and the note says it was tried", async () => {
    const A = await trialMac();
    const b = (A.d as any).o.backend as MemoryBackend;
    const orig = b.setMeta.bind(b);
    b.setMeta = async (e) => { if (Object.keys(e).includes("local:pin:" + A.drL)) throw new Error("disk full (test)"); return orig(e); };
    await expect(A.reg.resetPin(A.P(A.drM), A.drL)).rejects.toThrow(/The PIN was not reset: this computer couldn't store it\. Dr L\. Example's PIN still works; the activity log says a reset was tried/);
    b.setMeta = orig;
    expect(A.reg.hasPin(A.drL)).toBe("own");
    expect(A.d.records("event").some(e => e.what === "PIN reset" && e.personId === A.drL)).toBe(true);
    // her PIN still works
    await A.reg.setPin(A.P(A.drL), "246813", "246813", PIN_L);
    void PIN_M;
  }, T);
});

describe("B296 an archive landing during a password check", () => {
  /** Lets Mac A archive `who`, and Mac B read it, at the moment B stores its next change (inside the password check). */
  async function setup(skewDays: number) {
    const A = await trialMac();
    const f = folder();
    let skew = 0;
    await A.d.setTransport(f.transport("mac-aaaaaaaaaa"), { all: true });
    const B = await Door.open({ backend: new MemoryBackend(), transport: f.transport("mac-bbbbbbbbbb"), device: "mac-bbbbbbbbbb", now: () => now() + skew, real: true });
    await B.sync();
    const accB = new Accounts(B);
    await accB.setUp({ personId: A.drL }, "drL-pass-123", "drL-pass-123");
    await B.sync(); await A.d.sync();
    skew = skewDays * DAY;
    const orig = B.apply.bind(B);
    let armed = true;
    (B as any).apply = async (p: any, o: any) => {
      if (armed) { armed = false; await A.acc.archive(A.P(A.danny), A.anna); await A.d.sync(); await B.sync(); }
      return orig(p, o);
    };
    // Anna gets a password on B first (before the trap is armed for her)
    armed = false;
    const code = await accB.giveOneTime(B.get("person", A.drL)!, A.anna);
    await accB.setOwnPassword(A.anna, code, "anna-pass-1234", "anna-pass-1234");
    armed = true;
    return { A, B, accB };
  }
  for (const days of [0, 30]) {
    it(`sign-in (Mac B's clock ${days} days ahead): a plain refusal, never a thrown "Refused … Nothing was saved"`, async () => {
      const { A, accB } = await setup(days);
      const r = await accB.signIn(A.anna, "anna-pass-1234").catch(e => ({ thrown: String(e?.message) }));
      expect(r).toEqual({ ok: false, why: "Anna Nurse was archived on another computer. Ask Management." });
    }, T);
    it(`change my password (Mac B's clock ${days} days ahead): not changed, said plainly; never "nothing was saved" after it changed`, async () => {
      const { A, B, accB } = await setup(days);
      const before = JSON.stringify(B.local("cred:" + A.anna));
      const err = await accB.setOwnPassword(A.anna, "anna-pass-1234", "anna-pass-5678", "anna-pass-5678").then(() => null, e => e as Error);
      expect(err).toBeInstanceOf(Refused);
      expect(err!.message).toBe("Anna Nurse was archived on another computer. The password was not changed.");
      expect(JSON.stringify(B.local("cred:" + A.anna))).toBe(before);
    }, T);
  }
});

describe("B283 the 24-hour delete window and a clock that was wrong", () => {
  it("a person added while this Mac's clock was 30 days ahead: once the clock is right, never deletable for good (archive instead)", async () => {
    let real = Date.UTC(2026, 10, 1), skew = 0;
    const clock = () => (real += 1000) + skew;
    const d = await Door.open({ backend: new MemoryBackend(), device: "mac-aaaaaaaaaa", now: clock, real: true });
    const acc = new Accounts(d);
    const danny = (await acc.setUp({ name: "Danny Example", job: "Pilot", office: "Management" }, "danny-pass-123", "danny-pass-123")).id;
    skew = 30 * DAY;
    const cy = await acc.addPerson(d.get("person", danny)!, { name: "Cy Example", job: "Pilot", level: "Work" });
    expect(acc.deleteProblem(d.get("person", danny)!, cy.id)).toBeNull();   // a mistake just made, by the same (wrong) clock
    skew = 0;                                                              // clock put right
    expect(acc.deleteProblem(d.get("person", danny)!, cy.id)).toMatch(/dated later than now/);
    real += 10 * DAY;                                                      // 10 real days later
    expect(acc.deleteProblem(d.get("person", danny)!, cy.id)).toMatch(/Archive it instead/);
    await expect(acc.deleteMistake(d.get("person", danny)!, cy.id)).rejects.toBeInstanceOf(Refused);
  }, T);
  it("a person made on a Mac whose clock was 2 days behind counts from when it arrived here: deletable for 24 hours from then, not after", async () => {
    const A = await trialMac();
    const f = folder();
    let skew = 0;
    await A.d.setTransport(f.transport("mac-aaaaaaaaaa"), { all: true });
    const B = await Door.open({ backend: new MemoryBackend(), transport: f.transport("mac-bbbbbbbbbb"), device: "mac-bbbbbbbbbb", now: () => now() - skew, real: true });
    await B.sync();
    const accB = new Accounts(B);
    await accB.setUp({ personId: A.danny }, "danny-pass-xyz", "danny-pass-xyz");
    await B.sync(); await A.d.sync();
    setClock(A.d.now() + 3 * DAY);                                          // 3 days later; B's clock is 2 days behind
    skew = 2 * DAY;
    const cy = await accB.addPerson(B.get("person", A.danny)!, { name: "Cy Example", job: "Pilot", level: "Work" });
    await B.sync(); await A.d.sync();
    const age = A.d.now() - Number(A.d.get("person", cy.id)!.createdAt);
    expect(age).toBeGreaterThan(DAY);                                       // dated 2 days ago by B's clock...
    expect(A.acc.deleteProblem(A.P(A.danny), cy.id)).toBeNull();           // ...but it arrived here just now
    setClock(A.d.now() + DAY + 60_000);                                     // 24 hours after it arrived
    expect(A.acc.deleteProblem(A.P(A.danny), cy.id)).toMatch(/within 24 hours/);
  }, T);
  it("a list entry and a stock line made here a moment ago are still deletable (nothing else changed)", async () => {
    const A = await trialMac();
    const id = await A.set.add(A.P(A.danny), "category", "Splints");
    expect(A.set.canDelete(A.P(A.danny), "category", id)).toBe(true);
    const line: any = await A.inv.addLine(A.P(A.drL), A.saline, A.bag, { qty: 0, required: "", lot: "", expiry: "" });
    expect(A.inv.deleteProblem(A.P(A.drL), "line", typeof line === "string" ? line : line.id)).toBeNull();
  }, T);
});

describe("B295 the same stock list after a restore", () => {
  const plan = (store: string) => ({ sheets: [{ name: "Sheet", target: { kind: "place", id: store }, rows: [
    { key: "Y#0", sheet: "Sheet", row: 2, item: "Ketamine 50 mg (example)", itemId: null, unit: "amp", qty: 6, month: "May", lot: "K-1", expiry: "2027-07-01", required: null, waits: "suggested as controlled", blocking: false }] }],
    load: 1, waiting: 0, newItems: 0, newBags: [], skipped: 0 });
  const H = "0123456789abcdef";
  it("(chaos2 F1) restoring a backup that holds the load: the same file is still refused; the waiting row stays one", async () => {
    const A = await trialMac();
    await A.inv.loadImport(A.P(A.danny), plan(A.store) as any, "cd-list.xlsx", 0, { hash: H });
    const bs = new BackupStore(A.d, new MemoryFiles());
    const text = bs.exportFile(A.P(A.danny)).text;           // made AFTER the load: it holds it
    await bs.restore(A.P(A.danny), text, true);
    await expect(A.inv.loadImport(A.P(A.danny), plan(A.store) as any, "cd-list.xlsx", 0, { hash: H })).rejects.toThrow(/already loaded/);
    expect(A.d.records("importwait").filter(w => w.state === "Active").length).toBe(1);
  }, T);
  it("(fuzzer seeds 1375, 1430) a restore on a Mac that had not yet seen the load doesn't take it out: the same file is refused there once the load arrives", async () => {
    const { A, B, PB, f } = await twoMacs();
    const bsB = new BackupStore(B, new MemoryFiles());
    const text = bsB.exportFile(PB(A.drL)).text;               // B's backup, before the load
    await A.inv.loadImport(A.P(A.danny), plan(A.store) as any, "cd-list.xlsx", 0, { hash: H });
    await B.setTransport(null);                                 // B stops sharing to restore (B89)
    await bsB.restore(PB(A.drL), text, true);                  // B restores it, not having seen the load
    await B.setTransport(f.transport("mac-bbbbbbbbbb"), { all: true });
    await A.d.sync(); await B.sync(); await A.d.sync(); await B.sync();   // the load arrives at B afterwards
    expect(B.records("importwait").filter(w => w.state === "Active").length).toBe(1);
    await expect(new InventoryStore(B).loadImport(PB(A.drL), plan(A.store) as any, "cd-list.xlsx", 0, { hash: H })).rejects.toThrow(/already loaded/);
    expect(B.records("importwait").filter(w => w.state === "Active").length).toBe(1);
  }, T);
  it("(fuzzer seed 300070, no forgery) a restore of an older backup keeps the waiting row; once it is answered, the same list is still refused", async () => {
    const A = await trialMac();
    const bs = new BackupStore(A.d, new MemoryFiles());
    const text = bs.exportFile(A.P(A.danny)).text;           // made BEFORE the load
    await A.inv.loadImport(A.P(A.danny), plan(A.store) as any, "cd-list.xlsx", 0, { hash: H });
    await bs.restore(A.P(A.danny), text, true);               // the waiting row stays (a restore never sets those back)
    const w = A.d.records("importwait").filter(x => x.state === "Active");
    expect(w.length).toBe(1);
    await A.reg.confirmImport(A.P(A.drL), w[0].id, false, A.anna, PIN_L);   // answered: 6 amps on the shelf
    await expect(A.inv.loadImport(A.P(A.danny), plan(A.store) as any, "cd-list.xlsx", 0, { hash: H })).rejects.toThrow(/already loaded/);
    expect(A.d.records("importwait").length).toBe(1);
  }, T);
  it("restoring a backup made BEFORE the load: the file may be loaded again (the restore took it out)", async () => {
    const A = await trialMac();
    const bs = new BackupStore(A.d, new MemoryFiles());
    const text = bs.exportFile(A.P(A.danny)).text;           // made BEFORE the load
    const gauzePlan = { sheets: [{ name: "Sheet", target: { kind: "place", id: A.store }, rows: [
      { key: "Z#0", sheet: "Sheet", row: 2, item: "Bandage (example)", itemId: null, unit: "roll", qty: 9, month: "May", lot: "B-1", expiry: "2027-07-01", required: null, waits: null, blocking: false }] }],
      load: 1, waiting: 0, newItems: 1, newBags: [], skipped: 0 };
    await A.inv.loadImport(A.P(A.danny), gauzePlan as any, "list.xlsx", 0, { hash: H });
    await bs.restore(A.P(A.danny), text, true);
    expect(A.d.records("item").filter(i => i.name === "Bandage (example)" && i.state === "Active").length).toBe(0);
    await A.inv.loadImport(A.P(A.danny), gauzePlan as any, "list.xlsx", 0, { hash: H });
    expect(A.d.records("item").filter(i => i.name === "Bandage (example)" && i.state === "Active").length).toBe(1);
  }, T);
});

describe("B282 'already loaded on …' in the base's date and the country's style", () => {
  it("loaded at 01:00 on 29 November in Port Moresby (28 November in UTC): says 29 November 2026", async () => {
    setClock(Date.UTC(2026, 10, 28, 13, 0));                 // the shared test clock may have run ahead in an earlier test
    const A = await trialMac();
    await new SettingsStore(A.d).saveBase(A.P(A.danny), { baseName: "Example base", country: "PG", timeZone: "Pacific/Port_Moresby", dateStyle: "long", dayShift: "07:00–19:00", nightShift: "19:00–07:00" });
    setClock(Date.UTC(2026, 10, 28, 15, 0));                 // 01:00 on 29 Nov in Port Moresby
    const plan = { sheets: [{ name: "Sheet", target: { kind: "place", id: A.store }, rows: [
      { key: "Z#0", sheet: "Sheet", row: 2, item: "Bandage (example)", itemId: null, unit: "roll", qty: 9, month: "May", lot: "B-1", expiry: "2027-07-01", required: null, waits: null, blocking: false }] }],
      load: 1, waiting: 0, newItems: 1, newBags: [], skipped: 0 };
    await A.inv.loadImport(A.P(A.danny), plan as any, "list.xlsx", 0, { hash: "fedcba9876543210" });
    const err = await A.inv.loadImport(A.P(A.danny), plan as any, "list.xlsx", 0, { hash: "fedcba9876543210" }).then(() => null, e => e as Error);
    expect(err!.message).toMatch(/already loaded on 29 Nov 2026 at 01:00 by Danny Example/);
    expect(err!.message).not.toMatch(/2026-11-28/);
    InventoryStore.name;
  }, T);
});

describe("B298 S7 and B292 follow-up (accounts)", () => {
  it("S7: a refused (forged) archive of a person never ends their 'stay signed in'", async () => {
    const A = await trialMac();
    const f = folder();
    await A.d.setTransport(f.transport("mac-aaaaaaaaaa"), { all: true });
    await A.acc.stay(A.danny);
    expect(A.acc.stayed()).toBe(A.danny);
    // anyone who can write a file in the shared folder: an archive of Danny "by" Anna (Work level), which the rules refuse
    f.forge([msg({ recordType: "person", recordId: A.danny, op: "archive", by: A.anna, device: "mac-ffffffffff" })]);
    await A.d.sync();
    expect(A.d.refused().some(r => r.recordType === "person" && r.op === "archive")).toBe(true);
    expect(A.d.get("person", A.danny)!.state).toBe("Active");
    expect(A.acc.stayed()).toBe(A.danny);
    // a real (kept) archive still ends it
    await A.acc.stay(A.anna);
    await A.acc.archive(A.P(A.danny), A.anna);
    expect(A.acc.stayed()).toBe(null);
  }, T);
  it("B292: on the real side repairLockout has nothing to do (the rules repair it) and never throws; on the DEMO side it still repairs", async () => {
    const A = await trialMac();
    await A.acc.setLevel(A.P(A.danny), A.drL, "Work");
    expect(await A.acc.repairLockout()).toBe(null);                                  // someone is at Manage: nothing to do
    // DEMO side: a lock-out made directly (as two computers apart would) is repaired by repairLockout
    const d = await Door.open({ backend: new MemoryBackend(), seed: demoSeedChanges, now });
    const acc = new Accounts(d);
    const managers = d.records("person").filter(p => p.state === "Active" && p.level === "Manage");
    expect(managers.length).toBeGreaterThan(0);
    for (const p of managers) await d.apply({ recordType: "person", recordId: p.id, op: "set", data: { level: "Work" }, by: p.id });
    expect(d.records("person").some(p => p.state === "Active" && p.level === "Manage")).toBe(false);
    const back = await acc.repairLockout();
    expect(back).not.toBe(null);
    expect(d.get("person", back!)!.level).toBe("Manage");
    expect(d.records("event").some(e => e.what === "nobody was left at Manage level")).toBe(true);
  }, T);
});

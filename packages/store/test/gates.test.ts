// SECURITY.md gates 3 and 9: wrong passwords pause signing in (like the wrong-PIN pause, B46); failed sign-ins are recorded in
// that alert; no password, PIN or check value ever goes into a change, the Activity log or a backup. Invented names only.
import { describe, it, expect } from "vitest";
import { trialMac, setClock, clock, Door, MemoryBackend, Accounts, BackupStore, MemoryFiles, PIN_L, PIN_M } from "./hostile2Helpers";
import { RegisterStore, PASSWORD_TRIES, DEMO_PIN } from "../src";
import { demoSeedChanges, makeCredential, verifyPassword, PASSWORD_ITERATIONS } from "@md/core";

describe("gate 3: five wrong passwords pause signing in as that person for 15 minutes, on that computer", () => {
  it("real side: own password; the right one is refused while paused; the person is told, with the times", async () => {
    const A = await trialMac();
    for (let i = 1; i < PASSWORD_TRIES; i++) expect(await A.acc.signIn(A.danny, "wrong-" + i)).toEqual({ ok: false, why: "Wrong password." });
    const fifth = await A.acc.signIn(A.danny, "wrong-5");
    expect(fifth.ok).toBe(false); expect((fifth as any).why).toMatch("paused on this computer for 15 minutes");
    const paused = await A.acc.signIn(A.danny, "danny-pass-123");
    expect(paused.ok).toBe(false); expect((paused as any).why).toMatch(/Signing in as Danny Example is paused on this computer for 1[45] more minutes/);
    const alerts = A.acc.signInAlerts(A.danny);
    expect(alerts.length).toBe(1);
    expect(alerts[0]).toMatchObject({ what: "sign-in paused", personId: A.danny, tries: 5 });
    expect((alerts[0].failedAt as number[]).length).toBe(5);
    expect(A.d.refused()).toEqual([]);                                   // the alert passes the rules on the real side
    setClock(clock + 16 * 60 * 1000);
    expect(await A.acc.signIn(A.danny, "danny-pass-123")).toEqual({ ok: true, mustChange: false });
    expect(await A.acc.signIn(A.danny, "wrong-again")).toEqual({ ok: false, why: "Wrong password." });   // counting starts again
  });
  it("one-time passwords count too; a right password before the fifth resets the count", async () => {
    const A = await trialMac();
    const code = await A.acc.giveOneTime(A.P(A.danny), A.anna);
    for (let i = 0; i < 4; i++) await A.acc.signIn(A.anna, "AAA-AAA");
    expect((await A.acc.signIn(A.anna, code)).ok).toBe(true);
    for (let i = 0; i < 4; i++) await A.acc.signIn(A.anna, "AAA-AAA");
    expect(A.acc.signInLocked(A.anna)).toBe(0);
    await A.acc.signIn(A.anna, "AAA-AAA");
    expect(A.acc.signInLocked(A.anna)).toBe(15);
    expect((await A.acc.signIn(A.anna, code)).ok).toBe(false);
  });
  it("DEMO side too", async () => {
    const d = await Door.open({ backend: new MemoryBackend(), seed: demoSeedChanges, now: () => setClock(clock + 1000) ?? clock });
    const acc = new Accounts(d);
    for (let i = 0; i < 5; i++) await acc.signIn("demo-p1", "nope");
    expect(acc.signInLocked("demo-p1")).toBeGreaterThan(0);
    expect((await acc.signIn("demo-p1", "demo")).ok).toBe(false);
    expect(acc.signInAlerts("demo-p1").length).toBe(1);
    expect((await acc.signIn("demo-p3", "demo")).ok).toBe(true);            // only that person, nobody else
  });
});

describe("gate 3: PBKDF2 at 600,000 rounds; older check values still work and are made again", () => {
  it("an old password check value (210,000) signs in and is upgraded on this computer; a PIN too", async () => {
    const A = await trialMac();
    await A.d.setLocal("cred:" + A.danny, await makeCredential("danny-pass-123", { mustChange: false, setBy: A.danny, at: 1, iterations: 210_000 }));
    expect((await A.acc.signIn(A.danny, "danny-pass-123")).ok).toBe(true);
    const c = A.d.local<any>("cred:" + A.danny);
    expect(c.iterations).toBe(PASSWORD_ITERATIONS);
    expect(PASSWORD_ITERATIONS).toBe(600_000);
    expect(await verifyPassword(c, "danny-pass-123")).toBe(true);
    await A.d.setLocal("pin:" + A.drL, await makeCredential(PIN_L, { mustChange: false, setBy: A.drL, at: 1, iterations: 210_000 }));
    await A.reg.takeOut(A.P(A.drL), { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: A.anna, reason: "Pain · case 4", how: "self", myPin: PIN_L });
    expect(A.d.local<any>("pin:" + A.drL).iterations).toBe(600_000);
  });
});

describe("gate 9: no password, PIN or check value in a change, the Activity log or a backup", () => {
  it("after typical actions (set-up, passwords, one-time codes, PINs, wrong tries, a reset), nothing secret is anywhere that travels", async () => {
    const A = await trialMac();
    const code = await A.acc.giveOneTime(A.P(A.danny), A.anna);
    await A.acc.signIn(A.anna, code);
    await A.acc.setOwnPassword(A.anna, code, "anna-secret-77", "anna-secret-77");
    for (let i = 0; i < 5; i++) await A.acc.signIn(A.drM, "drm-wrong-" + i);
    await A.reg.setPin(A.P(A.drL), "915372", "915372", PIN_L);
    await A.reg.resetPin(A.P(A.drL), A.drM);
    await A.reg.takeOut(A.P(A.anna), { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: A.drM, reason: "Pain · case 6", how: "pin", doctor: A.drL, pin: "915372" });
    const backup = new BackupStore(A.d, new MemoryFiles()).exportFile(A.P(A.danny)).text;
    const travels = [JSON.stringify(A.d.messages()), JSON.stringify(A.d.log()), backup];
    const secrets = ["danny-pass-123", code, code.replace("-", ""), "anna-secret-77", "drm-wrong-", `"${PIN_L}"`, `"${PIN_M}"`, `"915372"`, `"${DEMO_PIN}"`];   // PINs as typed values (digits alone could be part of a time)
    for (const t of travels) {
      for (const s of secrets) expect(t.includes(s), `found ${s}`).toBe(false);
      expect(t).not.toMatch(/"(hash|salt|iterations|cred:[^"]*|pin:[^"]*)"\s*:/);
      expect(t).not.toMatch(/[0-9a-f]{32,}/);                         // nothing that looks like a check value
    }
    expect(new RegisterStore(A.d).pinAlerts(A.drL)).toEqual([]);
  });
});

// Hostile round 6, B280 (fixer "program", from attacker "time"'s repro): a second Mac with its clock set back 8 days hid the
// week-long alerts (wrong passwords, sign-in paused) from the person on every computer: App.jsx aged them by createdAt only.
// Now every notice is aged by one helper (apps/desktop/src/state/alertAge.js): from the later of its arrival and its own date.
import { describe, it, expect } from "vitest";
import { Door, MemoryBackend, FolderTransport, Accounts } from "../src";
// @ts-expect-error: plain JavaScript screen module (apps/desktop), no types
import { alertClock } from "../../../apps/desktop/src/state/alertAge.js";

const DAY = 864e5;
let real = Date.UTC(2026, 10, 1, 0, 0);              // real time, both Macs
let skewB = 0;                                       // Mac B's clock error
const nowA = () => (real += 1000);
const nowB = () => (real += 1000) + skewB;
function folder() {
  const files = new Map<string, string>();
  const io = (own: string) => ({
    list: async () => [...files.keys()],
    read: async (n: string) => { if (!files.has(n)) throw new Error("gone"); return files.get(n)!; },
    append: async (t: string) => { files.set(own, (files.get(own) ?? "") + t); },
  });
  return { tr: (dev: string, now: () => number) => new FolderTransport(io(dev + ".changes"), dev + ".changes", now) };
}
// what App.jsx shows: the alerts aged by the one helper
const appSignAlerts = (acc: Accounts, d: Door, me: string) => { const a = alertClock(d); return acc.signInAlerts(me).filter((e: any) => a.recent(e)); };
const appWrongPw = (acc: Accounts, d: Door, me: string) => { const a = alertClock(d); return acc.wrongPasswordAlerts(me).filter((e: any) => a.recent(e)); };

describe("B280 week-long alerts are never hidden by a clock set back on another Mac", () => {
  it("5 wrong passwords for Danny typed on Mac B (clock 8 days behind) show on Mac A for a week from their arrival", async () => {
    const f = folder();
    const A = await Door.open({ backend: new MemoryBackend(), device: "mac-aaaaaaaaaa", now: nowA, real: true });
    const accA = new Accounts(A);
    const danny = (await accA.setUp({ name: "Danny Example", job: "Pilot", office: "Management" }, "danny-pass-123", "danny-pass-123")).id;
    const bea = await accA.addPerson(A.get("person", danny)!, { name: "Bea Example", job: "Nurse", level: "Manage" });
    await A.setTransport(f.tr("mac-aaaaaaaaaa", nowA), { all: true });
    const beB = new MemoryBackend();
    let B = await Door.open({ backend: beB, transport: f.tr("mac-bbbbbbbbbb", nowB), device: "mac-bbbbbbbbbb", now: nowB, real: true });
    await B.sync();
    const accB0 = new Accounts(B); await accB0.setUp({ personId: bea.id }, "bea-pass-1234", "bea-pass-1234");
    const code = await accB0.giveOneTime(B.get("person", bea.id)!, danny);   // Danny gets a password on Mac B too
    await accB0.setOwnPassword(danny, code, "danny-b-pass-1", "danny-b-pass-1");
    await B.sync(); await A.sync();
    // ten days pass; Mac A goes on working
    real += 10 * DAY;
    await accA.addPerson(A.get("person", danny)!, { name: "Cy Example", job: "Pilot", level: "Work" });
    await A.sync();
    // someone at Mac B sets its clock back 8 days, restarts the program, and guesses Danny's password
    skewB = -8 * DAY;
    B = await Door.open({ backend: beB, transport: f.tr("mac-bbbbbbbbbb", nowB), device: "mac-bbbbbbbbbb", now: nowB, real: true });
    await B.sync();
    const accB = new Accounts(B);
    for (let i = 0; i < 6; i++) await accB.signIn(danny, "guess-" + i);
    await B.sync(); await A.sync();
    const evs = accA.wrongPasswordAlerts(danny), paused = accA.signInAlerts(danny);
    // they are dated 8 days back, but arrived just now
    expect(evs.length).toBeGreaterThan(0); expect(paused.length).toBe(1);
    expect(Math.min(...[...evs, ...paused].map(e => A.now() - Number(e.createdAt)))).toBeGreaterThan(7 * DAY);
    expect(appSignAlerts(accA, A, danny).length).toBe(1);
    expect(appWrongPw(accA, A, danny).length).toBe(evs.length);
    // a week after they arrived they are gone (as every notice)
    real += 7 * DAY + 60_000;
    expect(appSignAlerts(accA, A, danny).length + appWrongPw(accA, A, danny).length).toBe(0);
  });
});

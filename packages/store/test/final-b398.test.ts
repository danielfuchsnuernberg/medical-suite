// B398 (final normal-use round 6, 1 Dec 2026): Home's "To check" described an archived doctor's take-out only as "controlled-drug
// register, stock": no drug, no amount, no place. Now a register line says what it did: "took 1 Morphine (example) out of Bag 1
// (adult), lot M-1 (witness Anna Nurse)". And an archived Manager's "Lift pause" (pressed on the Mac that hadn't seen the archive)
// was kept but listed nowhere (B376 hides notes that record no work); lifting a sign-in pause gives someone access back, so it is
// listed now: "lifted Bob Nurse's sign-in pause". Invented names only.
import { it, expect, vi } from "vitest";
vi.mock("@md/core", async (orig) => {
  const m: any = await orig();
  const h = (s: string) => { let o = ""; const t = ("pw:" + s).padEnd(32, "\u0001"); for (let i = 0; i < 32; i++) o += (t.charCodeAt(i) & 0xff).toString(16).padStart(2, "0"); return o; };
  return { ...m,
    makeCredential: async (pw: string, o: any) => ({ salt: "00112233445566778899aabbccddeeff", hash: h(String(pw)), iterations: m.PASSWORD_ITERATIONS, mustChange: o.mustChange, setAt: o.at, setBy: o.setBy }),
    verifyPassword: async (c: any, pw: string) => c.hash === h(String(pw)) };
});
import { makeWorld, fullSync, snapshot, PIN } from "./hostile5-chaos3-lib";
import { toCheckList } from "../../../apps/desktop/src/state/lossChecks.js";
import { toCheckWords } from "../../../apps/desktop/src/state/words.js";

const MIN = 60_000;

it("B398 To check names the drug, the amount and the place of an archived doctor's take-out", async () => {
  const W = await makeWorld(39800, 2); const [A, B] = W.macs; const { danny, drL, anna } = W.people;
  const P = (i: number, id: string) => W.macs[i].d.get("person", id)!;
  await fullSync(W);
  A.t.off = true; B.t.off = true;
  await A.acc.archive(P(0, danny), drL); W.T.v += MIN;
  const morphine = B.d.records("item").find(i => i.name === "Morphine (example)")!.id;
  const line = B.d.records("line").find(l => l.itemId === morphine && Number(l.qty) > 0)!;
  await B.reg.takeOut(P(1, drL), { itemId: morphine, lineId: line.id, qty: 1, witness: anna, reason: "case 7", how: "self", myPin: PIN("drL") });
  A.t.off = false; B.t.off = false; await fullSync(W);
  expect(snapshot(B.d)).toBe(snapshot(A.d));
  for (const m of W.macs) {
    const list = toCheckList(m.d, m.d.toCheckAfterLoss()).filter(x => x.by === drL);
    const words = list.map(x => toCheckWords(m.d, x));
    expect(words).toEqual(["took 1 Morphine (example) out of Bag 1 (adult), lot M-1 (witness Anna Nurse)"]);
  }
}, 120_000);

it("B398 an archived Manager's lift of a sign-in pause is listed under To check, not lost", async () => {
  const W = await makeWorld(39801, 2); const [A, B] = W.macs; const { danny, drL, bob } = W.people;
  const P = (i: number, id: string) => W.macs[i].d.get("person", id)!;
  await B.acc.giveOneTime(P(1, drL), bob);
  await fullSync(W);
  A.t.off = true; B.t.off = true;
  await A.acc.archive(P(0, danny), drL); W.T.v += MIN;
  for (let k = 0; k < 8 && B.acc.signInLocked(bob) === 0; k++) await B.acc.signIn(bob, "not-his-" + k);
  expect(B.acc.signInLocked(bob)).toBeGreaterThan(0);
  await B.acc.liftPause(P(1, drL), bob);
  expect(B.acc.signInLocked(bob)).toBe(0);
  A.t.off = false; B.t.off = false; await fullSync(W);
  expect(snapshot(B.d)).toBe(snapshot(A.d));
  for (const m of W.macs) {
    const lift = m.d.messages().find(x => x.recordType === "event" && x.data?.what === "sign-in pause lifted" && x.by === drL)!;
    expect(lift).toBeTruthy();
    const refused = m.d.refused().some(r => r.messageId === lift.messageId);
    const listed = toCheckList(m.d, m.d.toCheckAfterLoss()).filter(x => x.by === drL && x.messageIds.includes(lift.messageId));
    // kept and listed to check (or refused and listed among the refused changes): never silently gone
    expect(refused || listed.length === 1).toBe(true);
    if (!refused) expect(listed.map(x => toCheckWords(m.d, x))).toEqual(["lifted Bob Nurse's sign-in pause"]);
  }
}, 120_000);

// B378 (final normal-use round 4, 30 Nov 2026): the Macs are apart; on Mac A Danny archives Dr L, on Mac B Dr L (Manage) archives Danny.
// After the sync both are refused on purpose (Q71 = A: archived each other) and Home shows "… archived each other: decide" and, on each
// Mac, a red "Saved on this computer, then refused … do it again" note. Management presses "Keep both as they are". Before: the red note
// stayed for a week on both Macs, inviting someone to archive again what Management had just decided to keep. Now the store marks such
// refusals settled (door.refused(): settled) once the pair is settled, and Home leaves settled ones out (App.jsx ownRefused). Both Macs.
// Invented names only.
import { it, expect, vi } from "vitest";
vi.mock("@md/core", async (orig) => {
  const m: any = await orig();
  const h = (s: string) => { let o = ""; const t = ("pw:" + s).padEnd(32, "\u0001"); for (let i = 0; i < 32; i++) o += (t.charCodeAt(i) & 0xff).toString(16).padStart(2, "0"); return o; };
  return { ...m,
    makeCredential: async (pw: string, o: any) => ({ salt: "00112233445566778899aabbccddeeff", hash: h(String(pw)), iterations: m.PASSWORD_ITERATIONS, mustChange: o.mustChange, setAt: o.at, setBy: o.setBy }),
    verifyPassword: async (c: any, pw: string) => c.hash === h(String(pw)) };
});
import { makeWorld, fullSync, snapshot, type World } from "./hostile5-chaos3-lib";
import { makeWorld, fullSync, snapshot, type World } from "./hostile5-chaos3-lib";
import { MUTUAL_WHY } from "../src/fold";

const MIN = 60_000;
const P = (W: World, i: number, id: string) => W.macs[i].d.get("person", id)!;
const own = (W: World, i: number) => W.macs[i].d.refused().filter(r => r.device === W.macs[i].d.device());

it("B378 two Managers archive each other while apart; after 'Keep both as they are' their refusals are settled on both Macs", async () => {
  const W = await makeWorld(37800, 2); const [A, B] = W.macs; const { danny, drL } = W.people;
  await A.acc.setLevel(P(W, 0, danny), drL, "Manage"); await fullSync(W);
  A.t.off = true; B.t.off = true;
  await A.acc.archive(P(W, 0, danny), drL); W.T.v += MIN;
  await B.acc.archive(P(W, 1, drL), danny);
  A.t.off = false; B.t.off = false; await fullSync(W);
  for (const [i, who] of [[0, danny], [1, drL]] as const) {
    const r = own(W, i).filter(x => x.recordType === "person");   // the archive and its save's other part (rights taken with it)
    expect(r.filter(x => x.op === "archive").map(x => x.by)).toEqual([who]);
    for (const x of r) { expect(x.by).toBe(who); expect(x.why).toContain(MUTUAL_WHY); expect(!!x.settled).toBe(false); }   // the note is there before it is decided
  }
  const [mu] = A.d.mutualArchives(); expect(mu).toBeTruthy();
  await A.d.settleMutual(P(W, 0, danny), mu.key);
  await fullSync(W);
  expect(snapshot(B.d)).toBe(snapshot(A.d));
  for (const m of W.macs) {
    expect(m.d.mutualArchives()).toEqual([]);
    expect(m.d.get("person", danny)?.state).toBe("Active"); expect(m.d.get("person", drL)?.state).toBe("Active");
    // still refused (both stay as they are), but settled: no "do it again" note
    const r = m.d.refused().filter(x => x.recordType === "person");
    expect(r.filter(x => x.op === "archive").length).toBe(2);
    for (const x of r) { expect(x.why).toContain(MUTUAL_WHY); expect(x.settled).toBe(true); }
  }
  for (const i of [0, 1]) expect(own(W, i).filter(x => !x.settled)).toEqual([]);
}, 120_000);

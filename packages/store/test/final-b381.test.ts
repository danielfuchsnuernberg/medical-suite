// B381 (final normal-use round 4, 30 Nov 2026): Danny set up Mac A and Mac C himself (the usual way: one person sets up every Mac); Dr L
// set up Mac B. Danny restores a backup on A and, on C, refuses it ("No, keep this computer apart"). Before: every computer was named
// only by its person, so both of Danny's were "Danny Example's computer" and the apart note read "Danny Example refused Danny Example's
// restore …"; a sign-in pause on C was shown on A as "on Danny Example's computer". Now the store names computers so they can be told
// apart (door.computerName, used by the screens' computerName for the pause notes and Settings › Sharing): "this computer", "Danny
// Example's other computer", or, seen from a third computer, "Danny Example's first / second computer"; the apart note names the
// computers when one person refused their own restore. Invented names only.
import { it, expect, vi } from "vitest";
vi.mock("@md/core", async (orig) => {
  const m: any = await orig();
  const h = (s: string) => { let o = ""; const t = ("pw:" + s).padEnd(32, "\u0001"); for (let i = 0; i < 32; i++) o += (t.charCodeAt(i) & 0xff).toString(16).padStart(2, "0"); return o; };
  return { ...m,
    makeCredential: async (pw: string, o: any) => ({ salt: "00112233445566778899aabbccddeeff", hash: h(String(pw)), iterations: m.PASSWORD_ITERATIONS, mustChange: o.mustChange, setAt: o.at, setBy: o.setBy }),
    verifyPassword: async (c: any, pw: string) => c.hash === h(String(pw)) };
});
import { makeWorld, fullSync, snapshot, type World } from "./hostile5-chaos3-lib";
import { makeWorld, fullSync, type World } from "./hostile5-chaos3-lib";
import { computerName } from "../../../apps/desktop/src/state/words.js";

const P = (W: World, i: number, id: string) => W.macs[i].d.get("person", id)!;

it("B381 one person set up two Macs: the computers are named apart on every Mac, and in the apart note", async () => {
  const W = await makeWorld(38100, 3); const [A, B, C] = W.macs; const { danny } = W.people;
  await fullSync(W);
  const [a, b, c] = W.macs.map(m => m.dev);
  expect([A.d.computerName(a), A.d.computerName(b), A.d.computerName(c)]).toEqual(["this computer", "Dr L. Example's computer", "Danny Example's other computer"]);
  expect([C.d.computerName(a), C.d.computerName(c)]).toEqual(["Danny Example's other computer", "this computer"]);
  expect([B.d.computerName(a), B.d.computerName(b), B.d.computerName(c)]).toEqual(["Danny Example's first computer", "this computer", "Danny Example's second computer"]);
  // the screens' words use it (pause notes "on …", Settings › Sharing "… restore on …")
  expect(computerName(A.d, c)).toBe("Danny Example's other computer");
  expect(computerName(A.d, a)).toBe("this computer");
  // Danny restores on A; on C he keeps C apart
  const text = A.bs.exportFile(P(W, 0, danny)).text;
  await A.set.add(P(W, 0, danny), "category", "After the backup (B381)");
  await fullSync(W);
  await A.d.setTransport(null); await A.bs.restore(P(W, 0, danny), text, true); await A.d.setTransport(A.t, { all: true });
  await fullSync(W);
  const [h] = C.d.waitingRestores(); expect(h).toBeTruthy();
  expect(computerName(C.d, String(h.device))).toBe("Danny Example's other computer");
  await C.d.refuseRestore(P(W, 2, danny), h.save);
  await fullSync(W);
  const day = "\\d{1,2} [A-Z][a-z]+ \\d{4}";
  expect(A.d.apartBecause()!.text).toMatch(new RegExp(`^Danny Example refused, on Danny Example's other computer, the restore of ${day} made on this computer — the computers are apart\\. Settled when it is taken over on Danny Example's other computer \\(Settings › Sharing\\) or today's backup is restored on this computer\\.$`));
  expect(C.d.apartBecause()!.text).toMatch(new RegExp(`^Danny Example refused, on this computer, the restore of ${day} made on Danny Example's other computer — the computers are apart\\.`));
  expect(B.d.apartBecause()!.text).toMatch(new RegExp(`^Danny Example refused, on Danny Example's second computer, the restore of ${day} made on Danny Example's first computer`));
  for (const m of W.macs) expect(m.d.apartBecause()!.text).not.toMatch(/Danny Example refused Danny Example's/);
}, 120_000);

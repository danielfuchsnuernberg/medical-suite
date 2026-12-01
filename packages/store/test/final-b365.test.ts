// B365 (final normal-use round 2, 30 Nov 2026): an archive or a lower level is dated after the newest work of that person this Mac has seen.
import { it, expect, vi } from "vitest";
vi.mock("@md/core", async (orig) => {
  const m: any = await orig();
  const h = (s: string) => { let o = ""; const t = ("pw:" + s).padEnd(32, "\u0001"); for (let i = 0; i < 32; i++) o += (t.charCodeAt(i) & 0xff).toString(16).padStart(2, "0"); return o; };
  return { ...m,
    makeCredential: async (pw: string, o: any) => ({ salt: "00112233445566778899aabbccddeeff", hash: h(String(pw)), iterations: m.PASSWORD_ITERATIONS, mustChange: o.mustChange, setAt: o.at, setBy: o.setBy }),
    verifyPassword: async (c: any, pw: string) => c.hash === h(String(pw)) };
});
import { makeWorld, fullSync } from "./hostile5-chaos3-lib";
// Mac B's clock a few minutes ahead (or Mac A's behind); Dr L works on B, both synced; then
// Danny archives Dr L on A (which has seen Dr L's work). Is Dr L's earlier work refused? Invented names only.
for (const [ahead, what, race] of [[5, "setting", false], [5, "setting", true], [5, "addItem", false], [2, "setting", false], [-10, "addItem", false], [-3, "addItem", false], [0, "setting", false], [3, "lower", false]] as const)
it(`B ${ahead} min ahead of A; ${what} by Dr L on B, synced, then A archives Dr L${race ? " (Dr L changes her password on B at the same time)" : ""}`, async () => {
  const W = await makeWorld(777, 2); const [A, B] = W.macs; const { danny, drL } = W.people;
  W.skew[1] = ahead * 60_000; await fullSync(W);
  const PL = B.d.get("person", drL)!;
  if (what === "setting" || what === "lower") await B.set.add(PL, "category", "Splints (Dr L)");
  else await B.inv.addItem(PL, { name: "Splint (Dr L)", locationId: B.d.records("location").find(l => l.state === "Active")!.id, qty: 3 });
  const mine = B.d.messages().slice(-1)[0].messageId;
  W.T.v += 60_000;   // one real minute later
  await fullSync(W);
  expect(A.d.messages().some(c => c.messageId === mine)).toBe(true);   // A has seen it
  if (race) { A.t.off = true; B.t.off = true; }
  if (what === "lower") await A.acc.setLevel(A.d.get("person", danny)!, drL, "Work"); else await A.acc.archive(A.d.get("person", danny)!, drL);
  if (race) { try { await B.acc.setOwnPassword(drL, W.pw[1][drL].pw, "new-pass-xyz-1", "new-pass-xyz-1"); } catch (e) { console.log("pw", String(e)); } A.t.off = false; B.t.off = false; }
  await fullSync(W);
  const out = W.macs.map(m => m.d.refused().filter(r => r.messageId === mine).map(r => r.why));
  console.log(`[repro] ahead ${ahead} ${what} race ${race}:`, JSON.stringify(out));
  expect(out).toEqual([[], []]);
}, 120_000);

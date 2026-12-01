// B383 (final normal-use round 4, 30 Nov 2026): each Mac's clock may be up to 10 minutes off the true time, so two honest Macs can be up
// to 20 minutes apart. Mac A's clock runs fast; Bob adds "Splint (E)" with 6 on A; the Macs sync; both clocks are corrected (each by at
// most 10 minutes, each Mac always within 10 minutes of the true time); a minute later Danny lowers Bob to View on Mac B. Before: B dated
// the lowering only after changes at most 10 minutes ahead of its own clock (B373), so it was dated BEFORE Bob's item that B had already
// shown, and the item and its 6 Splints were refused on both Macs ("made by Bob at View level"). Now the window is 20 minutes (FUTURE_MS:
// two clocks each up to 10 minutes off): the lowering is dated after the item, which stays. A pair 25 minutes apart is a clock badly
// wrong: B holds A's change aside (B84) and B's own change stays on B's clock (B121). Invented names only.
import { it, expect, vi } from "vitest";
vi.mock("@md/core", async (orig) => {
  const m: any = await orig();
  const h = (s: string) => { let o = ""; const t = ("pw:" + s).padEnd(32, "\u0001"); for (let i = 0; i < 32; i++) o += (t.charCodeAt(i) & 0xff).toString(16).padStart(2, "0"); return o; };
  return { ...m,
    makeCredential: async (pw: string, o: any) => ({ salt: "00112233445566778899aabbccddeeff", hash: h(String(pw)), iterations: m.PASSWORD_ITERATIONS, mustChange: o.mustChange, setAt: o.at, setBy: o.setBy }),
    verifyPassword: async (c: any, pw: string) => c.hash === h(String(pw)) };
});
import { makeWorld, fullSync, snapshot, type World } from "./hostile5-chaos3-lib";
import { FUTURE_MS } from "../src/incoming";

const MIN = 60_000;
const P = (W: World, i: number, id: string) => W.macs[i].d.get("person", id)!;

it("B383 the window is two clocks each up to 10 minutes off: 20 minutes", () => { expect(FUTURE_MS).toBe(20 * MIN); });

// [A before, B before, A after, B after] in minutes off the true time: the 5 combinations refused before
const CASES: [number, number, number, number][] = [[8, 0, 0, -8], [6, -2, -2, -8], [10, 5, 3, -5], [10, 0, 0, -9], [10, 0, 1, -9]];
for (const [a0, b0, a1, b1] of CASES)
it(`B383 A ${a0} -> ${a1} min, B ${b0} -> ${b1} min: Bob's item on A (synced) stays after Danny lowers Bob on B a minute after the corrections`, async () => {
  const W = await makeWorld(38300 + a0 * 7 + b0 * 5 + a1 * 3 + b1, 2); const [A, B] = W.macs; const { danny, bob } = W.people;
  W.skew[0] = a0 * MIN; W.skew[1] = b0 * MIN; await fullSync(W);
  const store = A.d.records("location").find(x => x.kind === "store")!.id;
  const id = String(await A.inv.addItem(P(W, 0, bob), { name: "Splint (E)", locationId: store, qty: 6 }));
  await fullSync(W);
  expect(B.d.get("item", id)?.state).toBe("Active");   // B shows it
  W.skew[0] = a1 * MIN; W.skew[1] = b1 * MIN; W.T.v += MIN;
  await B.acc.setLevel(P(W, 1, danny), bob, "View");
  await fullSync(W);
  expect(snapshot(B.d)).toBe(snapshot(A.d));
  for (const m of W.macs) {
    expect(m.d.refused().map(r => `${r.recordType}: ${r.why}`)).toEqual([]);
    expect(m.d.get("item", id)?.state).toBe("Active");
    expect(m.d.records("line").filter(l => l.itemId === id).map(l => [l.state, Number(l.qty)])).toEqual([["Active", 6]]);
    expect(m.d.get("person", bob)?.level).toBe("View");
    expect(m.d.later).toBe(0);
  }
}, 120_000);

it("B383 a pair 25 minutes apart is a clock badly wrong: the change waits on the slow Mac, whose own change stays on its own clock (B121)", async () => {
  const W = await makeWorld(38325, 2); const [A, B] = W.macs; const { danny } = W.people;
  await fullSync(W);
  W.skew[0] = 15 * MIN; W.skew[1] = -10 * MIN;
  await A.set.add(P(W, 0, danny), "category", "Far ahead (A)");
  const far = A.d.messages().slice(-1)[0];
  await fullSync(W);
  expect(B.d.later).toBe(1);   // held aside on B: 25 minutes ahead of its clock
  expect(B.d.records("category").some(c => c.name === "Far ahead (A)")).toBe(false);
  await B.set.add(P(W, 1, danny), "category", "Own clock (B)");
  const mine = B.d.messages().slice(-1)[0];
  // dated after what B already held within 20 minutes (the earlier synced work at the true time), never after the change 25 ahead
  expect(mine.at).toBeLessThan(far.at - 10 * MIN);
  expect(mine.at - B.d.now()).toBeLessThan(11 * MIN);
}, 120_000);

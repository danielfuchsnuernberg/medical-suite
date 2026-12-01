// B382 (final normal-use round 4, 30 Nov 2026): Danny lowers Bob from Work to View, later raises him to Manage (higher than before).
// Then, with the Macs apart, Mac A lowers Bob (to Work or View) or archives him, while on Mac B Bob adds "Bag 9" and Anna puts 5 Splints
// in it. Before: the loss memory (fold noteLoss) still held Bob's FIRST loss (his old level Work), because it was cleared only when he got
// exactly Work back; the bag was judged as made by a Work-level person, refused, and Anna's 5 Splints were on a line in a place that
// didn't exist (in no total, nothing on Home). Now a raise to the same level or higher ends the remembered loss, so the bag is judged by
// the right Bob had (Manage): it is kept and listed to check (B374), and the 5 Splints count. Both Macs, identical. Invented names only.
import { it, expect, vi } from "vitest";
vi.mock("@md/core", async (orig) => {
  const m: any = await orig();
  const h = (s: string) => { let o = ""; const t = ("pw:" + s).padEnd(32, "\u0001"); for (let i = 0; i < 32; i++) o += (t.charCodeAt(i) & 0xff).toString(16).padStart(2, "0"); return o; };
  return { ...m,
    makeCredential: async (pw: string, o: any) => ({ salt: "00112233445566778899aabbccddeeff", hash: h(String(pw)), iterations: m.PASSWORD_ITERATIONS, mustChange: o.mustChange, setAt: o.at, setBy: o.setBy }),
    verifyPassword: async (c: any, pw: string) => c.hash === h(String(pw)) };
});
import { makeWorld, fullSync, snapshot, type World } from "./hostile5-chaos3-lib";

const MIN = 60_000;
const P = (W: World, i: number, id: string) => W.macs[i].d.get("person", id)!;
// Bob's level history before the race (each step synced), then the race: the level he is lowered to on Mac A, or "archive"
const CASES: [string[], string, string][] = [
  [["View", "Manage"], "Work", "lower first"], [["View", "Manage"], "Work", "bag first"],
  [["View", "Manage"], "archive", "lower first"], [["View", "Manage"], "archive", "bag first"],
  [["View", "Manage"], "View", "bag first"],
  // controls (passed before too): never lowered before; the old level came back first; archived, restored, then raised
  [["Manage"], "Work", "lower first"], [["View", "Work", "Manage"], "Work", "lower first"], [["archive", "restore", "Manage"], "Work", "lower first"],
];
for (const [hist, race, order] of CASES)
it(`B382 Bob: Work -> ${hist.join(" -> ")}; apart: Mac A ${race === "archive" ? "archives" : "lowers to " + race} Bob; Mac B: Bob adds Bag 9, Anna puts 5 Splints in it (${order})`, async () => {
  const W = await makeWorld(38200 + hist.length * 10 + race.length + order.length, 2); const [A, B] = W.macs; const { danny, bob, anna } = W.people;
  await fullSync(W);
  for (const h of hist) { if (h === "archive") await A.acc.archive(P(W, 0, danny), bob); else if (h === "restore") await A.acc.restore(P(W, 0, danny), bob); else await A.acc.setLevel(P(W, 0, danny), bob, h as any); W.T.v += MIN; await fullSync(W); }
  A.t.off = true; B.t.off = true;
  let bag = "";
  const doA = () => race === "archive" ? A.acc.archive(P(W, 0, danny), bob) : A.acc.setLevel(P(W, 0, danny), bob, race as any);
  const doB = async () => { bag = String(await B.set.add(P(W, 1, bob), "bag", "Bag 9")); await B.inv.addItem(P(W, 1, anna), { name: "Splint (Bag 9)", locationId: bag, qty: 5 }); };
  if (order === "lower first") { await doA(); W.T.v += MIN; await doB(); } else { await doB(); W.T.v += MIN; await doA(); }
  A.t.off = false; B.t.off = false; await fullSync(W);
  expect(snapshot(B.d)).toBe(snapshot(A.d));
  for (const m of W.macs) {
    const it = m.d.records("item").find(i => i.name === "Splint (Bag 9)")!;
    const lines = m.d.records("line").filter(l => l.itemId === it.id);
    expect(m.d.get("location", bag)?.state).toBe("Active");   // the bag is kept
    expect(lines.map(l => [l.state, Number(l.qty), l.locationId])).toEqual([["Active", 5, bag]]);
    expect(m.d.refused()).toEqual([]);
    // made after Bob lost the right: listed on Home (To check) for Management and the Head Doctor
    expect(m.d.toCheckAfterLoss().map(x => [x.by, x.recordTypes])).toEqual([[bob, ["location"]]]);
  }
}, 120_000);

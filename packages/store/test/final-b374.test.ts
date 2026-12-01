// B374 (final normal-use round 3, 30 Nov 2026): the Macs are apart; on Mac B Danny archives Dr L (or lowers her to Work); on Mac A
// Dr L adds Bag 9 and Bob puts 5 Splints in it. Before: the bag was refused ("made while archived" / "only Management changes
// settings") and Bob's 5 Splints stayed on a line in a place that didn't exist: in no total, no warning. Now a new place that stock
// was put into is kept like real-world work made after a right was lost (B116): the bag is kept, listed on Home for Management and the
// Head Doctor to check, and the 5 Splints count. A bag nobody put stock into is still refused. Both orders, both Macs. Invented names only.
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

for (const [order, how, skewB, stock] of [["archive first", "archive", 0, true], ["bag first", "archive", 0, true], ["archive first", "lower", 0, true], ["bag first", "lower", 0, true],
  ["bag first", "archive", 3, true], ["archive first", "archive", -3, true], ["archive first", "archive", 0, false], ["bag first", "lower", 0, false]] as const)
it(`B374 apart: Mac B ${how}s Dr L; Mac A: Dr L adds Bag 9${stock ? ", Bob puts 5 Splints in it" : " (no stock put in it)"} (${order}, B ${skewB} min)`, async () => {
  const W = await makeWorld(37400 + order.length * 7 + how.length + skewB + (stock ? 0 : 50), 2); const [A, B] = W.macs; const { danny, drL, bob } = W.people;
  W.skew[1] = skewB * MIN; await fullSync(W);
  A.t.off = true; B.t.off = true;
  const doB = () => how === "archive" ? B.acc.archive(P(W, 1, danny), drL) : B.acc.setLevel(P(W, 1, danny), drL, "Work");
  let bag = "";
  const doA = async () => { bag = String(await A.set.add(P(W, 0, drL), "bag", "Bag 9")); if (stock) await A.inv.addItem(P(W, 0, bob), { name: "Splint (Bag 9)", locationId: bag, qty: 5 }); };
  if (order === "archive first") { await doB(); W.T.v += MIN; await doA(); } else { await doA(); W.T.v += MIN; await doB(); }
  A.t.off = false; B.t.off = false; await fullSync(W);
  expect(snapshot(B.d)).toBe(snapshot(A.d));
  for (const m of W.macs) {
    if (!stock) {   // unchanged: a bag made after the right was lost, with nothing in it, is refused
      expect(m.d.get("location", bag)).toBeUndefined();
      expect(m.d.refused().map(r => r.recordType)).toEqual(["location"]);
      continue;
    }
    const it = m.d.records("item").find(i => i.name === "Splint (Bag 9)")!;
    const lines = m.d.records("line").filter(l => l.itemId === it.id);
    expect(m.d.get("location", bag)?.state).toBe("Active");   // the bag is kept
    expect(lines.map(l => [l.state, Number(l.qty), l.locationId])).toEqual([["Active", 5, bag]]);
    // the item list's total: lines in use in places in use
    expect(lines.filter(l => l.state === "Active" && m.d.get("location", String(l.locationId))?.state === "Active").reduce((s, l) => s + Number(l.qty), 0)).toBe(5);
    expect(m.d.refused()).toEqual([]);
    // Home (Management, Head Doctor): the bag is listed to check, made after Dr L lost the right
    const chk = m.d.toCheckAfterLoss();
    expect(chk.map(x => [x.by, x.recordTypes])).toEqual([[drL, ["location"]]]);
  }
}, 120_000);

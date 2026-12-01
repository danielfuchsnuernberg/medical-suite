// B394 (final normal-use round 6, 1 Dec 2026): Bag 2 must carry 3 Adrenaline (the required amount sits on the AD-7 line). Pia restocks
// from the Store's AD-8 (a second line, B386), AD-7 expires, she dispenses the expired ampoule (AD-7 now 0, "Expired", listed under
// Soonest to expire) and archives the empty AD-7 line to clean up. The required amount went with it: Bag 2 read "Not set up · 1 with
// no required amount". Now (1) archiving the line that holds the required amount while another line of the item stays in that place
// passes the amount to that line in the same save, and (2) an emptied line is never listed under Soonest to expire (it holds nothing
// that can expire), so there is no reason to archive it. Archiving the item's only line in a place still takes the item off that
// place's list (unchanged). Invented names only.
import { it, expect, vi } from "vitest";
vi.mock("@md/core", async (orig) => {
  const m: any = await orig();
  const h = (s: string) => { let o = ""; const t = ("pw:" + s).padEnd(32, "\u0001"); for (let i = 0; i < 32; i++) o += (t.charCodeAt(i) & 0xff).toString(16).padStart(2, "0"); return o; };
  return { ...m,
    makeCredential: async (pw: string, o: any) => ({ salt: "00112233445566778899aabbccddeeff", hash: h(String(pw)), iterations: m.PASSWORD_ITERATIONS, mustChange: o.mustChange, setAt: o.at, setBy: o.setBy }),
    verifyPassword: async (c: any, pw: string) => c.hash === h(String(pw)) };
});
import { readiness, readinessLine, overview, placeLine, placeGroups } from "@md/core";
import { makeWorld, fullSync, snapshot } from "./hostile5-chaos3-lib";

const today = "2026-11-30" as any;

async function bag2(seed: number) {
  const W = await makeWorld(seed, 2); const [A, B] = W.macs; const { drL, bob } = W.people;
  const P = (i: number, id: string) => W.macs[i].d.get("person", id)!;
  const store = A.d.records("location").find(l => l.kind === "store")!.id;
  const bag = String(await A.set.add(P(0, W.people.danny), "bag", "Bag 2 (B394)"));
  const adr = String(await A.inv.addItem(P(0, drL), { name: "Adrenaline (B394)", locationId: store, qty: 9 }));
  const sLine = A.d.records("line").find(l => l.itemId === adr)!.id;
  await A.inv.editLine(P(0, drL), sLine, { qty: 9, required: "", lot: "AD-8", expiry: "2027-12-01" });
  const old = String(await A.inv.addLine(P(0, drL), adr, bag, { qty: 3, required: 3, lot: "AD-7", expiry: "2026-11-20" }));   // expired by "today"
  await fullSync(W);
  return { W, A, B, P, bob, bag, adr, sLine, old };
}
const inBag = (m: any, bag: string, adr: string) => m.d.records("line").filter((l: any) => l.state === "Active" && l.locationId === bag && l.itemId === adr);

it("B394 archiving the emptied expired lot passes Bag 2's required 3 to the new lot's line: still required 3, short", async () => {
  const { W, B, P, bob, bag, adr, sLine, old } = await bag2(39400);
  await B.inv.adjust(P(1, bob), old, "dispense", 2);
  const mv = await B.inv.move(P(1, bob), sLine, bag, 2); expect(mv.joined).toBe(false);
  await B.inv.adjust(P(1, bob), old, "dispense", 1);   // the expired ampoule is gone: AD-7 is 0
  const r = await B.inv.archive(P(1, bob), "line", old);
  expect(r).toEqual({ carriedTo: mv.destId, required: 3 });
  await fullSync(W);
  expect(snapshot(W.macs[0].d)).toBe(snapshot(B.d));
  for (const m of W.macs) {
    expect(m.d.refused()).toEqual([]);
    const ls = inBag(m, bag, adr);
    expect(ls.map((l: any) => [l.lot, Number(l.qty), l.required])).toEqual([["AD-8", 2, 3]]);
    const rd = readiness(ls, today);
    expect([rd.verdict, readinessLine(rd, false)]).toEqual(["short", "0 of 1 at or above required · 1 short"]);
  }
  // restocked to 3: Ready again, never "Not set up"
  await B.inv.move(P(1, bob), sLine, bag, 1);
  expect(readiness(inBag(B, bag, adr), today).verdict).toBe("ready");
}, 120_000);

it("B394 the other line keeps a larger amount of its own; the item's only line in a place goes as before; the Store's reorder level is passed on too", async () => {
  const { W, B, P, bob, bag, adr, sLine, old } = await bag2(39401);
  const mv = await B.inv.move(P(1, bob), sLine, bag, 2);
  await B.inv.editLine(P(1, bob), mv.destId, { qty: 2, required: 4, lot: "AD-8", expiry: "2027-12-01" });
  await B.inv.adjust(P(1, bob), old, "dispense", 3);
  expect(await B.inv.archive(P(1, bob), "line", old)).toBeNull();               // 4 already set there: nothing to pass on
  expect(inBag(B, bag, adr).map((l: any) => l.required)).toEqual([4]);
  // the only line left in Bag 2: archiving it takes Adrenaline off the bag's list (unchanged)
  await B.inv.move(P(1, bob), mv.destId, W.macs[1].d.records("location").find((l: any) => l.kind === "store")!.id, 2);
  expect(await B.inv.archive(P(1, bob), "line", mv.destId)).toBeNull();
  expect(inBag(B, bag, adr)).toEqual([]);
  // the Store: reorder level 5 on the old lot's line, a second Store line from a bag's lot; archiving the old one passes the 5 on
  const store = B.d.records("location").find((l: any) => l.kind === "store")!.id;
  const gz = String(await B.inv.addItem(P(1, bob), { name: "Gauze (B394)", locationId: store, qty: 0 }));
  const g1 = B.d.records("line").find((l: any) => l.itemId === gz)!.id;
  await B.inv.editLine(P(1, bob), g1, { qty: 0, required: 5, lot: "G-1", expiry: "2026-11-01" });
  const g2 = String(await B.inv.addLine(P(1, bob), gz, bag, { qty: 6, required: "", lot: "G-2", expiry: "2028-01-01" }));
  const back = await B.inv.move(P(1, bob), g2, store, 6);
  expect(await B.inv.archive(P(1, bob), "line", g1)).toEqual({ carriedTo: back.destId, required: 5 });
  await fullSync(W);
  expect(snapshot(W.macs[0].d)).toBe(snapshot(B.d));
  for (const m of W.macs) expect(m.d.refused()).toEqual([]);
}, 120_000);

it("B394 an emptied line is not listed under Soonest to expire; a line holding expired stock still is", () => {
  const L = (id: string, qty: number, required: number | null, expiry: string, lot: string) => ({ id, itemId: "adr", locationId: "bag2", qty, required, expiry: expiry as any, lot });
  const lines = [L("ad7", 0, 3, "2026-11-20", "AD-7"), L("ad8", 2, null, "2027-12-01", "AD-8")];
  expect(overview(lines, today).soonest.map(l => l.id)).toEqual([]);
  expect(overview([L("ad7", 1, 3, "2026-11-20", "AD-7"), L("ad8", 2, null, "2027-12-01", "AD-8")], today).soonest.map(l => l.id)).toEqual(["ad7"]);
  // the bag reads the same as before (B386): required 3 over both lines, 2 held: short
  expect(placeGroups(lines).map(placeLine).map(l => [l.qty, l.required])).toEqual([[2, 3]]);
  expect(readiness(lines, today).verdict).toBe("short");
});

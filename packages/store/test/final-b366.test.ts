// Final round 2 (30 Nov 2026), B366 (from the day-in-the-life run): Mac A (offline) empties Bag 4, archives its line and the bag while
// Mac B restocks (or moves stock into) that line. Before the fix: after syncing the line was "archived / 5", left out of every total,
// on both Macs. Now an archive made without seeing the change that put stock on the line does not count: the line stays in use with
// its stock, the same on both Macs (the bag stays archived; Home warns). Ordinary archives (seen, or an empty line) are unchanged.
// Restoring a bag brings back its lines that still hold stock. Invented names only.
import { it, expect, vi } from "vitest";
vi.mock("@md/core", async (orig) => {
  const m: any = await orig();
  const h = (s: string) => { let o = ""; const t = ("pw:" + s).padEnd(32, "\u0001"); for (let i = 0; i < 32; i++) o += (t.charCodeAt(i) & 0xff).toString(16).padStart(2, "0"); return o; };
  return { ...m,
    makeCredential: async (pw: string, o: any) => ({ salt: "00112233445566778899aabbccddeeff", hash: h(String(pw)), iterations: m.PASSWORD_ITERATIONS, mustChange: o.mustChange, setAt: o.at, setBy: o.setBy }),
    verifyPassword: async (c: any, pw: string) => c.hash === h(String(pw)) };
});
import { makeWorld, fullSync, PIN, type World } from "./hostile5-chaos3-lib";

const P = (W: World, i: number, id: string) => W.macs[i].d.get("person", id)!;
const storeOf = (W: World) => W.macs[0].d.records("location").find(l => l.kind === "store")!.id;
const view = (W: World, lineId: string, bag: string) => W.macs.map(m => ({ line: m.d.get("line", lineId)?.state, qty: Number(m.d.get("line", lineId)?.qty), bag: m.d.get("location", bag)?.state, refused: m.d.refused().length }));

/** Bag 4 with one ordinary line of 20, on both Macs. */
async function bag4(seed: number) {
  const W = await makeWorld(seed, 2);
  const [A] = W.macs; const { danny, drL } = W.people;
  const bag = await A.set.add(P(W, 0, danny), "bag", "Bag 4") as any as string;
  const itemId = await A.inv.addItem(P(W, 0, drL), { name: "Zincolin 500 mg", locationId: bag, qty: 20 }) as any as string;
  await fullSync(W);
  const lineId = A.d.records("line").find(l => l.itemId === itemId && l.locationId === bag)!.id;
  return { W, bag, itemId, lineId };
}
/** Mac A, offline: everything out of Bag 4 into the Store (the emptied line is archived in the same save), then Bag 4 archived. */
async function emptyAndArchive(W: World, bag: string, lineId: string) {
  const A = W.macs[0]; const { danny, drL } = W.people;
  const r = await A.inv.move(P(W, 0, drL), lineId, storeOf(W), 20);
  expect(r.archived).toBe(true);
  await A.set.archive(P(W, 0, danny), "bag", bag);
  expect(A.d.get("location", bag)?.state).toBe("Archived");
}

for (const order of ["restock first", "archive first"] as const) it(`B366 Mac B restocks a Bag 4 line while Mac A, apart, empties and archives it and the bag (${order}): the line stays in use with 5, the same on both`, async () => {
  const { W, bag, lineId } = await bag4(order === "restock first" ? 3660 : 3661);
  const [A, B] = W.macs; const { drL } = W.people;
  A.t.off = true; B.t.off = true;
  if (order === "restock first") { await B.inv.adjust(P(W, 1, drL), lineId, "restock", 5); await emptyAndArchive(W, bag, lineId); }
  else { await emptyAndArchive(W, bag, lineId); await B.inv.adjust(P(W, 1, drL), lineId, "restock", 5); }
  A.t.off = false; B.t.off = false; await fullSync(W);
  expect(view(W, lineId, bag)).toEqual([{ line: "Active", qty: 5, bag: "Archived", refused: 0 }, { line: "Active", qty: 5, bag: "Archived", refused: 0 }]);
  // the item's total counts the 5 on both Macs (20 in the Store + 5)
  for (const m of W.macs) expect(m.d.records("line").filter(l => l.state === "Active" && l.itemId === m.d.get("line", lineId)!.itemId).reduce((s, l) => s + Number(l.qty), 0)).toBe(25);
}, 120_000);

it("B366 a move INTO the Bag 4 line on Mac B while Mac A archives it: the line stays in use with what was moved in", async () => {
  const { W, bag, itemId, lineId } = await bag4(3662);
  const [A, B] = W.macs; const { drL } = W.people;
  const storeLine = await A.inv.addLine(P(W, 0, drL), itemId, storeOf(W), { qty: 10, lot: "", expiry: null, required: "" } as any) as any as string;
  await fullSync(W);
  A.t.off = true; B.t.off = true;
  await emptyAndArchive(W, bag, lineId);
  const moved = await B.inv.move(P(W, 1, drL), String(storeLine ?? B.d.records("line").find(l => l.itemId === itemId && l.locationId === storeOf(W))!.id), bag, 3);
  expect(moved.destId).toBe(lineId);
  A.t.off = false; B.t.off = false; await fullSync(W);
  expect(view(W, lineId, bag)).toEqual([{ line: "Active", qty: 3, bag: "Archived", refused: 0 }, { line: "Active", qty: 3, bag: "Archived", refused: 0 }]);
}, 120_000);

it("B366 ordinary archives are unchanged: an archive made AFTER seeing the restock counts; an empty line's archive counts", async () => {
  const { W, bag, lineId } = await bag4(3663);
  const [A, B] = W.macs; const { drL } = W.people;
  await B.inv.adjust(P(W, 1, drL), lineId, "restock", 5);
  await fullSync(W);
  await A.inv.archive(P(W, 0, drL), "line", lineId);   // A has seen the 25
  await fullSync(W);
  expect(W.macs.map(m => [m.d.get("line", lineId)?.state, Number(m.d.get("line", lineId)?.qty)])).toEqual([["Archived", 25], ["Archived", 25]]);
  // an empty line archived while the other Mac did nothing to it
  const { W: W2, bag: bag2, lineId: line2 } = await bag4(3664);
  W2.macs[0].t.off = true; W2.macs[1].t.off = true;
  await emptyAndArchive(W2, bag2, line2);
  W2.macs[0].t.off = false; W2.macs[1].t.off = false; await fullSync(W2);
  expect(view(W2, line2, bag2)).toEqual([{ line: "Archived", qty: 0, bag: "Archived", refused: 0 }, { line: "Archived", qty: 0, bag: "Archived", refused: 0 }]);
}, 240_000);

it("B366 restoring a bag (Management, not a nurse or doctor) brings back its lines that hold stock; empty ones stay archived", async () => {
  const { W, bag, itemId, lineId } = await bag4(3665);
  const [A] = W.macs; const { danny, drL } = W.people;
  const empty = await A.inv.addLine(P(W, 0, drL), itemId, bag, { qty: 0, lot: "Z-9", expiry: null, required: "" } as any) as any as string;
  const emptyId = String(empty ?? A.d.records("line").find(l => l.itemId === itemId && l.locationId === bag && l.id !== lineId)!.id);
  await A.inv.archive(P(W, 0, drL), "line", lineId);    // archived with its 20 (seen)
  await A.inv.archive(P(W, 0, drL), "line", emptyId);
  await A.set.archive(P(W, 0, danny), "bag", bag);
  await fullSync(W);
  await A.set.restore(P(W, 0, danny), "bag", bag);
  await fullSync(W);
  for (const m of W.macs) {
    expect([m.d.get("location", bag)?.state, m.d.get("line", lineId)?.state, Number(m.d.get("line", lineId)?.qty), m.d.get("line", emptyId)?.state]).toEqual(["Active", "Active", 20, "Archived"]);
    expect(m.d.refused().length).toBe(0);
  }
}, 120_000);

it("B366 controlled drug: Mac B moves Morphine into Bag 4 through the register while Mac A empties and archives that line and Bag 4: line in use, register = shelves on both", async () => {
  const W = await makeWorld(3666, 2);
  const [A, B] = W.macs; const { danny, drL, anna } = W.people;
  const bag = await A.set.add(P(W, 0, danny), "bag", "Bag 4") as any as string;
  const morphine = A.d.records("item").find(i => i.name === "Morphine (example)")!.id;
  const bag1Line = () => A.d.records("line").find(l => l.itemId === morphine && l.state === "Active" && Number(l.qty) > 0)!.id;
  await A.reg.move(P(W, 0, drL), { itemId: morphine, lineId: bag1Line(), toLocationId: bag, qty: 1, witness: anna, myPin: PIN("drL") });
  await fullSync(W);
  const line4 = A.d.records("line").find(l => l.itemId === morphine && l.locationId === bag)!.id;
  const from = B.d.records("line").find(l => l.itemId === morphine && l.state === "Active" && Number(l.qty) > 0 && l.id !== line4)!.id;
  A.t.off = true; B.t.off = true;
  await A.reg.move(P(W, 0, drL), { itemId: morphine, lineId: line4, toLocationId: storeOf(W), qty: 1, witness: anna, myPin: PIN("drL") });
  if (A.d.get("line", line4)?.state === "Active") await A.inv.archive(P(W, 0, drL), "line", line4);
  await A.set.archive(P(W, 0, danny), "bag", bag);
  await B.reg.move(P(W, 1, drL), { itemId: morphine, lineId: from, toLocationId: bag, qty: 2, witness: anna, myPin: PIN("drL") });
  A.t.off = false; B.t.off = false; await fullSync(W);
  const out = W.macs.map(m => ({ register: m.reg.balance(morphine), shelves: m.reg.onShelves(morphine), line: m.d.get("line", line4)?.state, qty: Number(m.d.get("line", line4)?.qty), bag: m.d.get("location", bag)?.state, refused: m.d.refused().length }));
  expect(out[0]).toEqual(out[1]);
  expect(out[0]).toMatchObject({ line: "Active", qty: 2, bag: "Archived", refused: 0 });
  expect(out[0].register).toBe(out[0].shelves);
}, 120_000);

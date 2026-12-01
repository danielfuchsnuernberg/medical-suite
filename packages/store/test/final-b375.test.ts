// B375 (final normal-use round 3, 30 Nov 2026): Danny restores, on Mac A, a backup made before "Gauze roll (R)" existed; Mac A archives
// the item and its line at once. On Mac B the restore waits (Q60 = A); Bob moves 4 into Bag 1 there; then B accepts. Before: the item
// was archived on both Macs while Bag 1 held a line in use with 4: not in the item list, no warning. Now an item archive (by a restore
// or by hand) that didn't see stock put on one of its lines doesn't count, decided by the seen marks like B366: the item stays in use
// and its Bag 1 line shows 4, the same on both Macs. Unchanged: a restore's own line archive (count or restock on a line the restore
// takes out: B366b, a restore sets that stock back), and an ordinary item archive. Invented names only.
import { it, expect, vi } from "vitest";
vi.mock("@md/core", async (orig) => {
  const m: any = await orig();
  const h = (s: string) => { let o = ""; const t = ("pw:" + s).padEnd(32, "\u0001"); for (let i = 0; i < 32; i++) o += (t.charCodeAt(i) & 0xff).toString(16).padStart(2, "0"); return o; };
  return { ...m,
    makeCredential: async (pw: string, o: any) => ({ salt: "00112233445566778899aabbccddeeff", hash: h(String(pw)), iterations: m.PASSWORD_ITERATIONS, mustChange: o.mustChange, setAt: o.at, setBy: o.setBy }),
    verifyPassword: async (c: any, pw: string) => c.hash === h(String(pw)) };
});
import { makeWorld, fullSync, snapshot, type World } from "./hostile5-chaos3-lib";

const P = (W: World, i: number, id: string) => W.macs[i].d.get("person", id)!;
const view = (W: World, itemId: string) => W.macs.map(m => ({ item: m.d.get("item", itemId)?.state,
  lines: m.d.records("line").filter(l => l.itemId === itemId).map(l => `${l.state}:${Number(l.qty)}@${String(m.d.get("location", String(l.locationId))?.name)}`).sort().join(" "),
  refused: m.d.refused().length, waiting: m.d.waitingRestores().length }));

for (const how of ["moveToBag", "addLine", "count", "none"] as const)
it(`B375 restore on A (backup without Gauze roll); on B, where it waits, Bob does: ${how}; then B accepts`, async () => {
  const W = await makeWorld(37500 + how.length, 2); const [A, B] = W.macs; const { danny, drL, bob } = W.people;
  const store = A.d.records("location").find(l => l.kind === "store")!.id;
  const bag = A.d.records("location").find(l => l.kind === "bag" && l.state === "Active")!.id;
  const text = A.bs.exportFile(P(W, 0, danny)).text;
  const itemId = await A.inv.addItem(P(W, 0, drL), { name: "Gauze roll (R)", locationId: store, qty: 10 }) as any as string;
  await fullSync(W);
  const lineId = A.d.records("line").find(l => l.itemId === itemId)!.id;
  await A.d.setTransport(null); await A.bs.restore(P(W, 0, danny), text, true); await A.d.setTransport(A.t, { all: true });
  await fullSync(W);
  expect(B.d.waitingRestores().length).toBe(1);
  expect(A.d.get("item", itemId)?.state).toBe("Archived");
  if (how === "moveToBag") await B.inv.move(P(W, 1, bob), lineId, bag, 4);
  if (how === "addLine") await B.inv.addLine(P(W, 1, bob), itemId, bag, { qty: 4, lot: "", expiry: null, required: "" } as any);
  if (how === "count") await B.inv.saveCounts(P(W, 1, bob), { [lineId]: "12" });
  await fullSync(W);
  for (const h of B.d.waitingRestores()) await B.d.acceptRestore(P(W, 1, danny), h.save);
  await fullSync(W);
  expect(snapshot(B.d)).toBe(snapshot(A.d));
  const v = view(W, itemId);
  expect(v[0]).toEqual(v[1]);
  if (how === "moveToBag") expect(v[0]).toEqual({ item: "Active", lines: "Active:4@Bag 1 (adult) Archived:6@Store", refused: 0, waiting: 0 });
  if (how === "addLine") expect(v[0]).toEqual({ item: "Active", lines: "Active:4@Bag 1 (adult) Archived:10@Store", refused: 0, waiting: 0 });
  // unchanged (B366b): stock counted on the very line the restore takes out goes with it; the item stays archived
  if (how === "count") expect(v[0]).toEqual({ item: "Archived", lines: "Archived:12@Store", refused: 0, waiting: 0 });
  if (how === "none") expect(v[0]).toEqual({ item: "Archived", lines: "Archived:10@Store", refused: 0, waiting: 0 });
  // never an archived item holding a line in use with stock
  for (const m of W.macs) for (const it of m.d.records("item").filter(i => i.state !== "Active"))
    expect(m.d.records("line").filter(l => l.itemId === it.id && l.state === "Active" && Number(l.qty) !== 0).map(l => `${it.name}: ${l.qty}`)).toEqual([]);
}, 120_000);

for (const order of ["move first", "archive first"] as const)
it(`B375 by hand, apart (${order}): Mac A empties Gauze roll's line, archives it and the item; Mac B moves 3 into a new Bag 1 line`, async () => {
  const W = await makeWorld(37520 + order.length, 2); const [A, B] = W.macs; const { drL, bob } = W.people;
  const store = A.d.records("location").find(l => l.kind === "store")!.id;
  const bag = A.d.records("location").find(l => l.kind === "bag" && l.state === "Active")!.id;
  const itemId = await A.inv.addItem(P(W, 0, drL), { name: "Gauze roll (H)", locationId: store, qty: 10 }) as any as string;
  const lineId = A.d.records("line").find(l => l.itemId === itemId)!.id;
  await fullSync(W);
  A.t.off = true; B.t.off = true;
  const onA = async () => { await A.inv.adjust(P(W, 0, drL), lineId, "dispense", 10); if (A.d.get("line", lineId)?.state === "Active") await A.inv.archive(P(W, 0, drL), "line", lineId); await A.inv.archive(P(W, 0, drL), "item", itemId); expect(A.d.get("item", itemId)?.state).toBe("Archived"); };
  const onB = () => B.inv.move(P(W, 1, bob), lineId, bag, 3);
  if (order === "move first") { await onB(); await onA(); } else { await onA(); await onB(); }
  A.t.off = false; B.t.off = false; await fullSync(W);
  expect(snapshot(B.d)).toBe(snapshot(A.d));
  for (const m of W.macs) {
    expect(m.d.get("item", itemId)?.state).toBe("Active");
    expect(m.d.records("line").filter(l => l.itemId === itemId && l.state === "Active").reduce((s, l) => s + Number(l.qty), 0)).toBe(Number(m.d.get("line", lineId)?.state === "Active" ? m.d.get("line", lineId)!.qty : 0) + 3);
    expect(m.d.records("line").some(l => l.itemId === itemId && l.locationId === bag && l.state === "Active" && Number(l.qty) === 3)).toBe(true);
    expect(m.d.refused().filter(r => r.recordType === "item")).toEqual([]);
  }
}, 120_000);

it("B375 ordinary item archives are unchanged: emptied, archived after everything was seen, it stays archived on both Macs", async () => {
  const W = await makeWorld(37540, 2); const [A, B] = W.macs; const { drL, bob } = W.people;
  const store = A.d.records("location").find(l => l.kind === "store")!.id;
  const bag = A.d.records("location").find(l => l.kind === "bag" && l.state === "Active")!.id;
  const itemId = await A.inv.addItem(P(W, 0, drL), { name: "Gauze roll (O)", locationId: store, qty: 10 }) as any as string;
  const lineId = A.d.records("line").find(l => l.itemId === itemId)!.id;
  await fullSync(W);
  await B.inv.move(P(W, 1, bob), lineId, bag, 3);   // seen by A before it empties everything
  await fullSync(W);
  for (const l of A.d.records("line").filter(x => x.itemId === itemId && x.state === "Active")) { await A.inv.adjust(P(W, 0, drL), l.id, "dispense", Number(l.qty)); if (A.d.get("line", l.id)?.state === "Active") await A.inv.archive(P(W, 0, drL), "line", l.id); }
  await A.inv.archive(P(W, 0, drL), "item", itemId);
  await fullSync(W);
  expect(snapshot(B.d)).toBe(snapshot(A.d));
  for (const m of W.macs) expect(m.d.get("item", itemId)?.state).toBe("Archived");
}, 120_000);

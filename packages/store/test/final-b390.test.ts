// B390 (final normal-use round 5, seed 16600221, 30 Nov 2026): Danny restores on Mac B a backup made before "Bandage (B390)" existed; the
// restore archives the item and its line. On Mac A it waits (Q60 = A). Mac B keeps working (another item) and that reaches A. Then on A,
// where the item is still in use, someone archives the Bandage line and puts it back in use. A accepts the restore later. Because A's
// hand work had seen B's newer work, B246 keeps it after the restore, so the "back in use" came after the restore's item archive.
// Before: on both Macs Bandage was archived while its line was in use with 3 (in no total, not in the item list).
// Now: putting a line back in use doesn't count where, at its turn, its item is archived and the same save doesn't put the item back
// (the program itself says "Restore the item first"): the restore's set-back stands, the line stays archived with its 3, the same on both
// Macs, and the restore box on A lists that hand work as undone before Yes (B385). Unchanged: putting a line back in use when the
// item is in use. Invented names only.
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
const noHidden = (W: World) => { for (const m of W.macs) for (const it of m.d.records("item").filter(i => i.state !== "Active"))
  expect(m.d.records("line").filter(l => l.itemId === it.id && l.state === "Active" && Number(l.qty) !== 0).map(l => `Mac ${m.i} ${String(it.name)}: ${String(l.qty)}`)).toEqual([]); };

for (const bWorks of [true, false])
it(`B390 restore waits on A; ${bWorks ? "B's newer work reaches A, then" : "then"} A archives the Bandage line and puts it back in use; A accepts`, async () => {
  const W = await makeWorld(39000 + (bWorks ? 1 : 0), 2); const [A, B] = W.macs; const { danny, drL, bob } = W.people;
  const store = A.d.records("location").find(l => l.kind === "store")!.id;
  await fullSync(W);
  const text = B.bs.exportFile(P(W, 1, danny)).text;
  W.T.v += MIN;
  const itemId = await A.inv.addItem(P(W, 0, drL), { name: "Bandage (B390)", locationId: store, qty: 3 }) as any as string;
  const lineId = A.d.records("line").find(l => l.itemId === itemId)!.id;
  await fullSync(W);
  W.T.v += MIN;
  await B.d.setTransport(null); await B.bs.restore(P(W, 1, danny), text, true); await B.d.setTransport(B.t, { all: true }); await fullSync(W);
  expect(A.d.waitingRestores().length).toBe(1);
  expect([B.d.get("item", itemId)?.state, B.d.get("line", lineId)?.state]).toEqual(["Archived", "Archived"]);
  W.T.v += MIN;
  if (bWorks) {   // other work on B after the restore, which A receives
    const other = B.d.records("line").find(l => l.state === "Active" && l.itemId !== itemId && B.d.get("item", String(l.itemId))?.controlled !== true)!;
    await B.inv.saveCounts(P(W, 1, bob), { [other.id]: String(Number(other.qty) + 1) });
    await fullSync(W);
  }
  W.T.v += MIN;
  await A.inv.archive(P(W, 0, bob), "line", lineId);
  await A.inv.restore(P(W, 0, bob), "line", lineId);
  expect([A.d.get("item", itemId)?.state, A.d.get("line", lineId)?.state]).toEqual(["Active", "Active"]);
  await fullSync(W);
  noHidden(W);
  // the restore box on A tells before Yes that this hand work is undone
  const undone = A.d.restoreSetsBackHere(A.d.waitingRestores()[0].save);
  if (bWorks) expect(undone.some((u: any) => u.recordId === lineId || JSON.stringify(u).includes(lineId))).toBe(true);
  W.T.v += MIN;
  await A.d.acceptRestore(P(W, 0, danny), A.d.waitingRestores()[0].save);
  await fullSync(W);
  expect(snapshot(A.d)).toBe(snapshot(B.d));
  noHidden(W);
  for (const m of W.macs) {
    expect(m.d.get("item", itemId)?.state).toBe("Archived");
    expect([m.d.get("line", lineId)?.state, Number(m.d.get("line", lineId)?.qty)]).toEqual(["Archived", 3]);
    expect(m.d.refused().filter(r => r.recordType === "line" || r.recordType === "item")).toEqual([]);
  }
}, 120_000);

it("B390 unchanged: a line put back in use while its item is in use counts, on both Macs", async () => {
  const W = await makeWorld(39010, 2); const [A, B] = W.macs; const { drL, bob } = W.people;
  const store = A.d.records("location").find(l => l.kind === "store")!.id;
  const itemId = await A.inv.addItem(P(W, 0, drL), { name: "Bandage (B390 plain)", locationId: store, qty: 3 }) as any as string;
  const lineId = A.d.records("line").find(l => l.itemId === itemId)!.id;
  await fullSync(W);
  await A.inv.archive(P(W, 0, bob), "line", lineId); await fullSync(W);
  await B.inv.restore(P(W, 1, bob), "line", lineId); await fullSync(W);
  expect(snapshot(A.d)).toBe(snapshot(B.d));
  for (const m of W.macs) expect([m.d.get("item", itemId)?.state, m.d.get("line", lineId)?.state, Number(m.d.get("line", lineId)?.qty)]).toEqual(["Active", "Active", 3]);
}, 120_000);

// B377 (final normal-use round 4, 30 Nov 2026): today's backup has Gauze in the Store at 10; Bob dispenses 4 (6), the Macs sync. Danny
// restores the backup on Mac A (sets Gauze back to 10). On Mac B the restore waits (Q60 = A); while it waits Bob restocks 5 Gauze there
// (11) and dispenses 2 from another line. Taking it over on B sets Gauze back to 10 (B246 design: taking over = like the backup); the
// restock of 5 is gone from the count. Before: the "Take it over?" box didn't say so. Now the store tells the box exactly which of
// this Mac's own changes the restore didn't know and taking it over sets back (worked out by the rules: a fold as if taken over): the
// restock, Gauze 11 -> 10. The dispense on the other line isn't listed (not set back). Behaviour unchanged. Invented names only.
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

it("B377 the take-over question lists this Mac's own restock that taking the restore over sets back; taking it over still sets it back", async () => {
  const W = await makeWorld(37700, 2); const [A, B] = W.macs; const { danny, bob, drL } = W.people;
  const store = A.d.records("location").find(l => l.kind === "store")!.id;
  const gauze = String(await A.inv.addItem(P(W, 0, drL), { name: "Gauze swabs (R4)", locationId: store, qty: 10 }));
  const other = String(await A.inv.addItem(P(W, 0, drL), { name: "Cannula (R4)", locationId: store, qty: 8 }));
  await fullSync(W);
  const g = A.d.records("line").find(l => l.itemId === gauze)!.id, o = A.d.records("line").find(l => l.itemId === other)!.id;
  const text = A.bs.exportFile(P(W, 0, danny)).text;
  await A.inv.adjust(P(W, 0, bob), g, "dispense", 4);
  await fullSync(W);
  await A.d.setTransport(null); await A.bs.restore(P(W, 0, danny), text, true); await A.d.setTransport(A.t, { all: true });
  await fullSync(W);
  const [h] = B.d.waitingRestores(); expect(h).toBeTruthy();
  expect(B.d.restoreSetsBackHere(h.save, danny)).toEqual([]);   // nothing of B's own yet
  await B.inv.adjust(P(W, 1, bob), g, "restock", 5);
  await B.inv.adjust(P(W, 1, bob), o, "dispense", 2);
  await fullSync(W);
  expect(Number(B.d.get("line", g)!.qty)).toBe(11);
  const list = B.d.restoreSetsBackHere(h.save, danny);
  expect(list.map(x => [x.recordType, x.recordId, x.op, x.data.kind, x.data.by, Number(x.now?.qty), Number(x.after?.qty)])).toEqual([["line", g, "delta", "restock", 5, 11, 10]]);
  expect(A.d.restoreSetsBackHere(h.save, danny)).toEqual([]);   // only on the Mac where it waits
  // behaviour unchanged (B246): taking it over makes Gauze like the backup
  await B.d.acceptRestore(P(W, 1, danny), h.save);
  await fullSync(W);
  expect(snapshot(B.d)).toBe(snapshot(A.d));
  for (const m of W.macs) { expect(Number(m.d.get("line", g)!.qty)).toBe(10); expect(Number(m.d.get("line", o)!.qty)).toBe(6); expect(m.d.refused()).toEqual([]); }
}, 120_000);

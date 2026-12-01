// B385 (final normal-use round 5, 30 Nov 2026): the "Take it over?" box listed Pia's restock of 5 as "set back (30 → 35)" although
// taking the restore over kept it (both Macs 35), right next to "sets back Gauze to 30". The longer history of the screens round:
// after the restore, Mac A wrote more work that reached Mac B before Pia's restock there, so the restock had seen newer work and the
// rules keep it after the restore (B246 moves only work made while the restore waited with nothing newer seen). The list compared
// "now" with "after", so any change of the record looked like the restock being set back.
// Now a change is listed only when its own effect is lost (the record after taking over is the same with and without it), and a
// change of this Mac that stays is named as kept, with the end number, so the box adds up (30 + 5 = 35). Invented names only.
import { it, expect, vi } from "vitest";
vi.mock("@md/core", async (orig) => {
  const m: any = await orig();
  const h = (s: string) => { let o = ""; const t = ("pw:" + s).padEnd(32, "\u0001"); for (let i = 0; i < 32; i++) o += (t.charCodeAt(i) & 0xff).toString(16).padStart(2, "0"); return o; };
  return { ...m,
    makeCredential: async (pw: string, o: any) => ({ salt: "00112233445566778899aabbccddeeff", hash: h(String(pw)), iterations: m.PASSWORD_ITERATIONS, mustChange: o.mustChange, setAt: o.at, setBy: o.setBy }),
    verifyPassword: async (c: any, pw: string) => c.hash === h(String(pw)) };
});
import { makeWorld, fullSync, snapshot } from "./hostile5-chaos3-lib";
import { setBackWords, keptWords } from "../../../apps/desktop/src/state/words.js";

it("B385 a restock the take-over keeps is not listed as set back; it is named as kept, with the number it ends at", async () => {
  const W = await makeWorld(38500, 2); const [A, B] = W.macs; const { danny, bob, drL } = W.people;
  const P = (i: number, id: string) => W.macs[i].d.get("person", id)!;
  const store = A.d.records("location").find(l => l.kind === "store")!.id;
  const gauze = String(await A.inv.addItem(P(0, drL), { name: "Gauze swabs (R5)", locationId: store, qty: 30 }));
  const other = String(await A.inv.addItem(P(0, drL), { name: "Cannula (R5)", locationId: store, qty: 8 }));
  await fullSync(W);
  const g = A.d.records("line").find(l => l.itemId === gauze)!.id, o = A.d.records("line").find(l => l.itemId === other)!.id;
  const text = A.bs.exportFile(P(0, danny)).text;
  await B.inv.adjust(P(1, bob), g, "dispense", 5);   // after the backup, seen by the restore
  await fullSync(W);
  await A.d.setTransport(null); await A.bs.restore(P(0, danny), text, true); await A.d.setTransport(A.t, { all: true });
  await A.inv.adjust(P(0, bob), o, "dispense", 1);   // more work on A after the restore, which reaches B first
  await fullSync(W);
  const [h] = B.d.waitingRestores(); expect(h).toBeTruthy();
  await B.inv.adjust(P(1, bob), g, "restock", 5);
  await fullSync(W);
  expect(Number(B.d.get("line", g)!.qty)).toBe(30);
  // the restock is not lost: never "set back"
  expect(B.d.restoreSetsBackHere(h.save, danny)).toEqual([]);
  const kept = B.d.restoreKeepsHere(h.save, danny);
  expect(kept.map(x => [x.recordId, x.data.kind, Number(x.now?.qty), Number(x.after?.qty)])).toEqual([[g, "restock", 30, 35]]);
  expect(keptWords(kept[0], "Gauze swabs (R5) in Store", "Bob Nurse's")).toBe("Gauze swabs (R5) in Store: Bob Nurse's restock of 5 stays, on top of the restore: it ends at 35");
  // what the box says comes true
  await B.d.acceptRestore(P(1, danny), h.save);
  await fullSync(W);
  expect(snapshot(B.d)).toBe(snapshot(A.d));
  for (const m of W.macs) expect(Number(m.d.get("line", g)!.qty)).toBe(35);
}, 120_000);

it("B385 the words say which way the number goes; never 'set back' for a number going up", () => {
  const down = setBackWords({ recordType: "line", op: "delta", data: { kind: "restock", by: 5 }, now: { qty: 31 }, after: { qty: 30 } }, "Gauze in Store", "Pia Testnurse's");
  expect(down).toBe("Gauze in Store: Pia Testnurse's restock of 5 is undone: it goes down from 31 to 30");
  const up = setBackWords({ recordType: "line", op: "delta", data: { kind: "dispense", by: -4 }, now: { qty: 26 }, after: { qty: 30 } }, "Gauze in Store", "your");
  expect(up).toBe("Gauze in Store: your dispense of 4 is undone: it goes up from 26 to 30");
  expect(up).not.toMatch(/set back/);
});

// B387 (final normal-use round 5, 30 Nov 2026): this morning's backup has Paracetamol 418 in the Store. On Mac A, Dr L loads the wrong
// stock list (a count of 500); meanwhile on Mac B, Bob dispenses 4. The Macs sync. Danny restores the morning backup to undo his
// mistake: it also undoes Bob's dispense (by design: a restore makes the records like the backup). Before, the box only said "sets back
// Paracetamol in Store to 418", naming nobody's work. Now the restore box on A, and the question on B, name every change made after the
// backup that the restore undoes: what, by whom, on which computer, the number now -> after. The restore itself is unchanged.
// Invented names only.
import { it, expect, vi } from "vitest";
vi.mock("@md/core", async (orig) => {
  const m: any = await orig();
  const h = (s: string) => { let o = ""; const t = ("pw:" + s).padEnd(32, "\u0001"); for (let i = 0; i < 32; i++) o += (t.charCodeAt(i) & 0xff).toString(16).padStart(2, "0"); return o; };
  return { ...m,
    makeCredential: async (pw: string, o: any) => ({ salt: "00112233445566778899aabbccddeeff", hash: h(String(pw)), iterations: m.PASSWORD_ITERATIONS, mustChange: o.mustChange, setAt: o.at, setBy: o.setBy }),
    verifyPassword: async (c: any, pw: string) => c.hash === h(String(pw)) };
});
import { makeWorld, fullSync, snapshot } from "./hostile5-chaos3-lib";
import { undoneWords } from "../../../apps/desktop/src/state/words.js";

it("B387 the restore box and the other Mac's question name every change after the backup that the restore undoes", async () => {
  const W = await makeWorld(38700, 2); const [A, B] = W.macs; const { danny, bob, drL } = W.people;
  const P = (i: number, id: string) => W.macs[i].d.get("person", id)!;
  const store = A.d.records("location").find(l => l.kind === "store")!.id;
  const para = String(await A.inv.addItem(P(0, drL), { name: "Paracetamol (R5)", locationId: store, qty: 418 }));
  const cann = String(await A.inv.addItem(P(0, drL), { name: "Cannula (R5)", locationId: store, qty: 8 }));
  await fullSync(W);
  const p = A.d.records("line").find(l => l.itemId === para)!.id, c = A.d.records("line").find(l => l.itemId === cann)!.id;
  const text = A.bs.exportFile(P(0, danny)).text;
  await A.inv.saveCounts(P(0, drL), { [p]: 500 });      // the mistake (a wrong stock list counts the line)
  await B.inv.adjust(P(1, bob), p, "dispense", 4);        // real work on the other Mac, after the backup
  await A.inv.adjust(P(0, bob), c, "dispense", 1);        // another line changed after the backup: the restore undoes it too, so it is named
  await fullSync(W);
  expect(Number(A.d.get("line", p)!.qty)).toBe(496);
  const where = A.d.computerName(B.dev);
  // the restoring Mac's box
  const pv: any = await A.bs.restorePreview(P(0, danny), text);
  expect(pv.ok).toBe(true);
  const u = pv.undone.map((x: any) => [x.recordId, x.op, x.byName, x.where, Number(x.now?.qty), Number(x.after?.qty)]).sort();
  expect(u).toEqual([[p, "count", "Dr L. Example", "this computer", 496, 418], [p, "delta", "Bob Nurse", where, 496, 418], [c, "delta", "Bob Nurse", "this computer", 7, 8]].sort());
  const line = undoneWords(pv.undone.map((x: any) => ({ x, name: x.name, who: x.byName, where: x.where })));
  expect(line).toHaveLength(2);
  expect(line).toContain("Cannula (R5) in Store: Bob Nurse's take-out of 1 on this computer is undone: it goes up from 7 to 8");
  expect(line.find(l => l.startsWith("Paracetamol"))!).toContain(`Bob Nurse's take-out of 4 on ${where}`);
  expect(line.find(l => l.startsWith("Paracetamol"))!).toContain("Dr L. Example's count of 500 on this computer");
  expect(line.find(l => l.startsWith("Paracetamol"))!).toMatch(/are undone: it goes down from 496 to 418$/);
  // the restore itself: unchanged
  await A.d.setTransport(null); await A.bs.restore(P(0, danny), text, true); await A.d.setTransport(A.t, { all: true });
  await fullSync(W);
  const [h] = B.d.waitingRestores(); expect(h).toBeTruthy();
  // the other Mac's question names the same changes (seen from there)
  const q = B.d.restoreUndoes(h.save, danny).map(x => [x.recordId, x.op, x.by, x.device, Number(x.now?.qty), Number(x.after?.qty)]).sort();
  expect(q).toEqual([[p, "count", drL, A.dev, 496, 418], [p, "delta", bob, B.dev, 496, 418], [c, "delta", bob, A.dev, 7, 8]].sort());
  expect(B.d.restoreSetsBackHere(h.save, danny)).toEqual([]);
  await B.d.acceptRestore(P(1, danny), h.save);
  await fullSync(W);
  expect(snapshot(B.d)).toBe(snapshot(A.d));
  for (const m of W.macs) { expect(Number(m.d.get("line", p)!.qty)).toBe(418); expect(Number(m.d.get("line", c)!.qty)).toBe(8); }
}, 120_000);

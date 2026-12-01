// B403 (final normal-use round 7, N1): after an ordinary busy day (15 dispenses on 5 lines after the backup) the restore box and the
// other Mac's question left out one record's undone work (Nora's 3 Adrenaline dispenses): B402's budget of 12 folds was too small. Now
// about 50 changes after the backup are worked out one by one and listed exactly, in well under a second; past that, each record still
// gets named: who made how many later changes, and its number now and after. Invented names only.
import { it, expect, vi } from "vitest";
vi.mock("@md/core", async (orig) => {
  const m: any = await orig();
  const h = (s: string) => { let o = ""; const t = ("pw:" + s).padEnd(32, "\u0001"); for (let i = 0; i < 32; i++) o += (t.charCodeAt(i) & 0xff).toString(16).padStart(2, "0"); return o; };
  return { ...m,
    makeCredential: async (pw: string, o: any) => ({ salt: "00112233445566778899aabbccddeeff", hash: h(String(pw)), iterations: m.PASSWORD_ITERATIONS, mustChange: o.mustChange, setAt: o.at, setBy: o.setBy }),
    verifyPassword: async (c: any, pw: string) => c.hash === h(String(pw)) };
});
import { makeWorld, fullSync, snapshot } from "./hostile5-chaos3-lib";
import { unsureWords } from "../../../apps/desktop/src/state/words.js";
const MIN = 60_000;
const FILLER = Number(process.env.B403_FILLER ?? 150);   // other items in the data, so a fold costs about what it does in a real Store

async function world(seed: number, nLines: number, each: number) {
  const W = await makeWorld(seed, 2); const [A, B] = W.macs; const { danny, drL, anna } = W.people;
  const P = (i: number, id: string) => W.macs[i].d.get("person", id)!;
  await fullSync(W);
  const store = B.d.records("location").find(l => l.kind === "store")!.id;
  for (let k = 0; k < FILLER; k++) await A.inv.addItem(P(0, anna), { name: `Filler ${k} (B403)`, locationId: store, qty: 5 + k % 7 });
  const lines: string[] = [];
  for (let k = 0; k < nLines; k++) { const it = String(await B.inv.addItem(P(1, anna), { name: `Swab ${k} (B403)`, locationId: store, qty: 20 })); lines.push(B.d.records("line").find(l => l.itemId === it)!.id); }
  await fullSync(W);
  W.T.v += MIN; const text = A.bs.exportFile(P(0, drL)).text;
  W.T.v += MIN; for (let r = 0; r < each; r++) for (const l of lines) await B.inv.adjust(P(1, anna), l, "dispense", 1);   // Nora's busy day on B
  await fullSync(W);
  W.T.v += MIN; await A.d.setTransport(null);
  const pv = await A.bs.restorePreview(P(0, drL), text);
  await A.bs.restore(P(0, drL), text, true); await A.d.setTransport(A.t, { all: true }); await fullSync(W);
  const h = B.d.waitingRestores()[0];
  return { W, A, B, P, danny, anna, lines, h, pv: pv as any };
}

it("B403 an ordinary busy day (17 lines × 3 dispenses = 51 changes after the backup): every one is listed, on both Macs, in well under a second", async () => {
  const { W, A, B, P, danny, anna, lines, h, pv } = await world(40300, 17, 3);
  expect(pv.ok).toBe(true);
  expect(pv.unsure).toBe(0);
  expect(pv.undone.length).toBe(51);                                                      // the restoring Mac's preview
  const t0 = performance.now();
  const undone = B.d.restoreUndoes(h.save, danny);                                        // the other Mac's question
  const ms = performance.now() - t0;
  process.stderr.write(`B403: worked out ${undone.length} changes in ${Math.round(ms)} ms (${FILLER} other items)\n`);
  expect(B.d.restoreUnsure(h.save, danny)).toBe(0);
  expect(B.d.restoreUnsureRecords(h.save, danny)).toEqual([]);
  expect(undone.length).toBe(51);
  for (const l of lines) expect(undone.filter(x => x.recordId === l).map(x => [x.by, Number((x.data as any).by)])).toEqual([[anna, -1], [anna, -1], [anna, -1]]);
  expect(ms).toBeLessThan(1000);
  W.T.v += MIN; await B.d.acceptRestore(P(1, danny), h.save); await fullSync(W);
  expect(snapshot(A.d)).toBe(snapshot(B.d));
  for (const l of lines) expect(Number(B.d.get("line", l)!.qty)).toBe(20);
}, 300_000);

it("B403 past the budget (25 lines × 3 = 75 changes): nothing is guessed, and every set-back record is still named with who, how many, and from → to", async () => {
  const { B, danny, anna, lines, h, pv } = await world(40301, 25, 3);
  const undone = B.d.restoreUndoes(h.save, danny);
  const recs = B.d.restoreUnsureRecords(h.save, danny);
  expect(B.d.restoreUnsure(h.save, danny)).toBe(recs.reduce((s, r) => s + r.n, 0));
  expect(recs.length).toBeGreaterThan(0);
  for (const l of lines) {   // each line: listed change by change, or named as a whole: never left out
    const listed = undone.filter(x => x.recordId === l).length, named = recs.filter(r => r.recordId === l);
    expect(listed === 3 ? named.length === 0 : named.length === 1 && listed === 0).toBe(true);
  }
  for (const r of recs) {
    expect(r.n).toBe(3);
    expect(r.who).toEqual([{ by: anna, device: B.d.device(), n: 3, mine: false }]);
    expect([Number(r.now!.qty), Number(r.after!.qty)]).toEqual([17, 20]);
  }
  // the words on Home (the other Mac) and in the restoring Mac's preview
  const w = unsureWords([{ name: "Swab 0 (B403) in Store", now: recs[0].now, after: recs[0].after, who: [{ who: "Anna Nurse", n: 3, where: "this computer" }] }]);
  expect(w).toEqual(["Swab 0 (B403) in Store: Anna Nurse's 3 later changes on this computer weren't worked out one by one: it goes up from 17 to 20. Check which of them still have to be entered again."]);
  expect(pv.unsure).toBeGreaterThan(0);
  expect(pv.unsureRecs.length).toBe(pv.unsure / 3);
  expect(pv.unsureRecs.every((r: any) => /^Swab \d+ \(B403\) in /.test(r.name) && r.byNames.length === 1 && r.wheres.length === 1 && Number(r.now.qty) === 17 && Number(r.after.qty) === 20)).toBe(true);
}, 300_000);

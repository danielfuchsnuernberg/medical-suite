// B402 (final normal-use round 6, N12 from seed 17004587, 1 Dec 2026): the "Take it over?" box listed a restock as undone although it
// stays. The box works each change out by folding without it, for at most 12 such folds; beyond that it judged a record's changes all
// left out at once, and changes that cancel out (+4, −4) made work that stays look undone. Following the box, a nurse would have entered
// the 4 again. Now changes beyond the budget are never guessed: none of them is listed, they are counted (restoreUnsure) and the box says
// it can't list every change. Invented names only.
import { it, expect, vi } from "vitest";
vi.mock("@md/core", async (orig) => {
  const m: any = await orig();
  const h = (s: string) => { let o = ""; const t = ("pw:" + s).padEnd(32, "\u0001"); for (let i = 0; i < 32; i++) o += (t.charCodeAt(i) & 0xff).toString(16).padStart(2, "0"); return o; };
  return { ...m,
    makeCredential: async (pw: string, o: any) => ({ salt: "00112233445566778899aabbccddeeff", hash: h(String(pw)), iterations: m.PASSWORD_ITERATIONS, mustChange: o.mustChange, setAt: o.at, setBy: o.setBy }),
    verifyPassword: async (c: any, pw: string) => c.hash === h(String(pw)) };
});
import { makeWorld, fullSync, snapshot } from "./hostile5-chaos3-lib";
const MIN = 60_000;

async function world(seed: number, n: number) {
  const W = await makeWorld(seed, 2); const [A, B] = W.macs; const { danny, drL, anna } = W.people;
  const P = (i: number, id: string) => W.macs[i].d.get("person", id)!;
  await fullSync(W);
  const store = B.d.records("location").find(l => l.kind === "store")!.id;
  const lines: string[] = [];
  for (let k = 0; k < n; k++) { const it = String(await B.inv.addItem(P(1, anna), { name: `Tape ${k} (B402)`, locationId: store, qty: 10 })); lines.push(B.d.records("line").find(l => l.itemId === it)!.id); }
  await fullSync(W);
  W.T.v += MIN; const text = B.bs.exportFile(P(1, drL)).text;
  W.T.v += MIN; for (const l of lines) await B.inv.adjust(P(1, anna), l, "dispense", 2);   // after the backup: the restore undoes these
  await fullSync(W);
  W.T.v += MIN; await B.d.setTransport(null); await B.bs.restore(P(1, drL), text, true); await B.d.setTransport(B.t, { all: true });
  W.T.v += MIN; for (const l of lines) { await B.inv.adjust(P(1, anna), l, "restock", 4); await B.inv.adjust(P(1, anna), l, "dispense", 4); }   // after the restore: they stay
  await fullSync(W);
  const h = A.d.waitingRestores()[0];
  return { W, A, B, P, danny, lines, h };
}

it("B402 with more changes than the box can work out one by one, nothing that stays is listed as undone; the box says it can't list every change", async () => {
  const { W, A, B, P, danny, lines, h } = await world(40200, 22);   // B403: 22 lines × 3 changes = 66, past the raised budget of 64 folds (was 5 lines, past the old 12)
  expect(h).toBeTruthy();
  const undone = A.d.restoreUndoes(h.save, danny);
  const stays = new Set(A.d.messages().filter(m => m.recordType === "line" && m.op === "delta" && (m.data as any).by !== -2 && lines.includes(m.recordId)).map(m => m.messageId));
  expect(undone.filter(x => stays.has(x.messageId))).toEqual([]);                       // never work that stays
  expect(undone.every(x => x.op === "delta" && Number((x.data as any).by) === -2)).toBe(true);
  expect(A.d.restoreUnsure(h.save, danny)).toBeGreaterThan(0);                           // and it says so
  expect(undone.length + A.d.restoreUnsure(h.save, danny) / 3).toBe(22);                 // each line: listed, or counted as not worked out
  W.T.v += MIN; await A.d.acceptRestore(P(0, danny), h.save); await fullSync(W);
  expect(snapshot(A.d)).toBe(snapshot(B.d));
  for (const l of lines) expect(Number(A.d.get("line", l)!.qty)).toBe(10);              // 10 (backup) + 4 − 4: the restock and dispense stayed
}, 180_000);

it("B402 within the budget every change is still worked out (nothing unsure)", async () => {
  const { A, danny, lines, h } = await world(40201, 2);
  const undone = A.d.restoreUndoes(h.save, danny);
  expect(A.d.restoreUnsure(h.save, danny)).toBe(0);
  expect(undone.map(x => [x.recordId, Number((x.data as any).by)]).sort()).toEqual(lines.map(l => [l, -2]).sort());
}, 180_000);

// Q79 = A (1 Dec 2026, B391, B392): a restore waits on a computer while people keep working there. Taking it over can make the rules refuse
// work that is kept now (B391: a count refused by the near-name rule once the restore lets a controlled drug count here; B392: a move and
// the register move built on it, refused because B246 places this computer's own controlled mark before the restore). The "Take it over?"
// box now lists that work before Yes (door.restoreRefusesHere), worked out the same way as restoreSetsBackHere: a fold as if it had been
// taken over, compared with what is refused now. Nothing is blocked; taking it over is unchanged. Invented names only.
import { it, expect, vi } from "vitest";
vi.mock("@md/core", async (orig) => {
  const m: any = await orig();
  const h = (s: string) => { let o = ""; const t = ("pw:" + s).padEnd(32, "\u0001"); for (let i = 0; i < 32; i++) o += (t.charCodeAt(i) & 0xff).toString(16).padStart(2, "0"); return o; };
  return { ...m,
    makeCredential: async (pw: string, o: any) => ({ salt: "00112233445566778899aabbccddeeff", hash: h(String(pw)), iterations: m.PASSWORD_ITERATIONS, mustChange: o.mustChange, setAt: o.at, setBy: o.setBy }),
    verifyPassword: async (c: any, pw: string) => c.hash === h(String(pw)) };
});
import { saveOf } from "../src/incoming";
import { makeWorld, fullSync, PIN, type World, type Mac } from "./hostile5-chaos3-lib";
import { refusedAfterWords } from "../../../apps/desktop/src/state/words.js";

const MIN = 60_000;
const P = (W: World, i: number, id: string) => W.macs[i].d.get("person", id)!;
const storeOf = (m: Mac) => m.d.records("location").find(l => l.kind === "store")!.id;
const bagOf = (m: Mac) => m.d.records("location").find(l => l.kind === "bag" && l.state === "Active")!.id;
const refusedIds = (m: Mac) => new Set(m.d.refused().map(r => r.messageId));
/** the saves newly refused on `m` after taking the restore over (each save once, by its parts) */
const savesOf = (m: Mac, ids: string[]) => new Set(ids.map(id => { const c = m.d.messages().find(x => x.messageId === id)!; return saveOf(c) ?? id; }));

/** Restores the backup `text` on Mac `i` (sharing stopped for it, as the program asks) and lets it reach the others. */
async function restoreOn(W: World, i: number, text: string) {
  const M = W.macs[i];
  await M.d.setTransport(null); await M.bs.restore(P(W, i, W.people.danny), text, true); await M.d.setTransport(M.t, { all: true });
  await fullSync(W);
}

it("Q79 B391 shape: a count kept while the restore waits, refused by the near-name rule after Yes, is listed before Yes", async () => {
  const W = await makeWorld(79100, 2); const [A, B] = W.macs; const { danny, drL, drM, anna, bob } = W.people;
  const store = storeOf(A);
  // Calmorin 10mg (an ordinary item) is in the backup; afterwards it is archived on A
  const cal = String(await A.inv.addItem(P(W, 0, drL), { name: "Calmorin 10mg (Q79)", locationId: store, qty: 4 }));
  const calLine = A.d.records("line").find(l => l.itemId === cal)!.id;
  await fullSync(W);
  const text = A.bs.exportFile(P(W, 0, danny)).text;
  W.T.v += MIN;
  await A.inv.archive(P(W, 0, bob), "line", calLine); await A.inv.archive(P(W, 0, bob), "item", cal);
  await fullSync(W);
  W.T.v += MIN;
  // Danny restores the backup on A: Calmorin 10mg is in use again there; on B the restore waits
  await restoreOn(W, 0, text);
  expect(A.d.get("item", cal)?.state).toBe("Active");
  expect(B.d.waitingRestores().length).toBe(1);
  const save = B.d.waitingRestores()[0].save;
  W.T.v += MIN;
  // on A the Head Doctor makes Calmorin 10mg a controlled drug; on B it is still archived, so the mark doesn't count there yet
  await A.reg.setControlled(P(W, 0, drL), cal, true, { witness: anna, myPin: PIN("drL") });
  await fullSync(W);
  expect(B.d.get("item", cal)?.controlled).not.toBe(true);
  W.T.v += MIN;
  // on B, while the restore waits: Anna adds Calmorin 10mg/ml (a name close to the drug), Dr M counts it: B keeps both
  const near = String(await B.inv.addItem(P(W, 1, anna), { name: "Calmorin 10mg/ml (Q79)", locationId: storeOf(B), qty: 40 }));
  const nearLine = B.d.records("line").find(l => l.itemId === near)!.id;
  await B.inv.saveCounts(P(W, 1, drM), { [nearLine]: "50" });
  expect(Number(B.d.get("line", nearLine)?.qty)).toBe(50);
  const count = B.d.messages().find(c => c.recordType === "line" && c.op === "count" && c.recordId === nearLine)!;
  expect(refusedIds(B).has(count.messageId)).toBe(false);
  // Q79: the box on B names the count before Yes
  const told = B.d.restoreRefusesHere(save, danny);
  expect(told.map(x => [x.messageId, x.op, x.recordId, x.mine, Number((x.data as any).qty)])).toEqual([[count.messageId, "count", nearLine, true, 50]]);
  expect(told[0].why).toMatch(/name close to the controlled drug Calmorin 10mg \(Q79\)/);
  expect(B.d.restoreSetsBackHere(save, danny).some(x => x.messageId === count.messageId)).toBe(false);
  // in plain words, as the box shows it (Home: “… Do it again after taking over.”)
  expect(refusedAfterWords(B.d, told.map(x => ({ x, name: "Calmorin 10mg/ml (Q79) in Store", who: "Dr M. Second", where: "this computer", when: "9:10" }))))
    .toEqual(["Dr M. Second's count of Calmorin 10mg/ml (Q79) in Store (50), 9:10, on this computer"]);   // not one of the set-back lists: it was never said before
  // and it is right: after Yes exactly that count is refused (and nothing else that was kept before)
  const before = refusedIds(B);
  W.T.v += MIN;
  await B.d.acceptRestore(P(W, 1, danny), save);
  const fresh = [...refusedIds(B)].filter(id => !before.has(id));
  expect(fresh).toContain(count.messageId);
  expect(savesOf(B, fresh)).toEqual(savesOf(B, told.map(x => x.messageId)));
  expect(B.d.restoreRefusesHere(save, danny)).toEqual([]);   // nothing waits any more
}, 120_000);

it("Q79 B392 shape: a move refused after Yes because B246 places this computer's controlled mark before the restore is listed before Yes", async () => {
  const W = await makeWorld(79200, 3); const [A, , C] = W.macs; const { danny, drL, drM, anna, bob } = W.people;
  const store = storeOf(A), bag = bagOf(A);
  const ox = String(await C.inv.addItem(P(W, 2, drL), { name: "Oxanol 1 mg (Q79)", locationId: store, qty: 10 }));
  const oxLine = C.d.records("line").find(l => l.itemId === ox)!.id;
  await fullSync(W);
  const text = A.bs.exportFile(P(W, 0, danny)).text;
  W.T.v += MIN;
  const gz = A.d.records("line").find(l => l.state === "Active" && l.locationId === store && A.d.get("item", String(l.itemId))?.controlled !== true && l.itemId !== ox)!;
  await A.inv.saveCounts(P(W, 0, bob), { [gz.id]: String(Number(gz.qty) + 2) });
  await fullSync(W);
  W.T.v += MIN;
  await restoreOn(W, 0, text);
  for (const i of [1, 2]) expect(W.macs[i].d.waitingRestores().length).toBe(1);
  const save = C.d.waitingRestores()[0].save;
  W.T.v += MIN;
  // the same moment, neither seeing the other: A moves 3 Oxanol to the bag (first by the clock), C's Head Doctor marks it controlled
  const mv = await A.inv.move(P(W, 0, bob), oxLine, bag, 3);
  await C.reg.setControlled(P(W, 2, drL), ox, true, { witness: anna, myPin: PIN("drL") });
  await fullSync(W);
  // on C (restore waiting) both count: the move came first
  expect(Number(C.d.get("line", mv.destId)?.qty)).toBe(3);
  W.T.v += MIN;
  // Dr M moves 1 Oxanol from the bag back to the Store through the register, on C
  await C.reg.move(P(W, 2, drM), { itemId: ox, lineId: mv.destId, toLocationId: store, qty: 1, witness: anna, myPin: PIN("drM") });
  await fullSync(W);
  const moveIds = A.d.messages().filter(c => c.recordType === "line" && c.op === "delta" && (c.data as any).moveTo === mv.destId).map(c => c.messageId);
  expect(moveIds.length).toBe(1);
  for (const i of [1, 2]) expect(refusedIds(W.macs[i]).has(moveIds[0])).toBe(false);
  // B: the mark wasn't made there, so B246 moves nothing on B: its Yes refuses nothing, and the box says nothing
  expect(W.macs[1].d.restoreRefusesHere(save, danny)).toEqual([]);
  // C: B246 places C's own mark before the restore, so A's move (made after it by the clock) becomes "a controlled drug changed outside
  // the register". Q79: the box on C names it before Yes (made on another computer), once for its whole save
  const told = C.d.restoreRefusesHere(save, danny);
  expect(told.map(x => [x.messageId, x.recordType, x.op, x.mine, x.device])).toEqual([[moveIds[0], "line", "delta", false, A.dev]]);
  expect(told[0].why).toMatch(/controlled drug.s stock changes only through the controlled-drug register/);
  for (const i of [1, 2]) {
    const M = W.macs[i], before = refusedIds(M), was = M.d.restoreRefusesHere(save, danny);
    W.T.v += MIN;
    await M.d.acceptRestore(P(W, i, danny), save);
    const fresh = [...refusedIds(M)].filter(id => !before.has(id));
    expect(savesOf(M, fresh)).toEqual(savesOf(M, was.map(x => x.messageId)));   // exactly what its box said
  }
  await fullSync(W);
  for (const M of W.macs) expect(refusedIds(M).has(moveIds[0])).toBe(true);   // refused on every computer in the end: the warning was right
}, 180_000);

it("Q79 control: without such a knock-on the list is empty (an ordinary restock while the restore waits)", async () => {
  const W = await makeWorld(79300, 2); const [A, B] = W.macs; const { danny, bob } = W.people;
  await fullSync(W);
  const text = A.bs.exportFile(P(W, 0, danny)).text;
  W.T.v += MIN;
  const gz = A.d.records("line").find(l => l.state === "Active" && A.d.get("item", String(l.itemId))?.controlled !== true)!;
  await A.inv.saveCounts(P(W, 0, bob), { [gz.id]: String(Number(gz.qty) + 2) });
  await fullSync(W);
  W.T.v += MIN;
  await restoreOn(W, 0, text);
  const save = B.d.waitingRestores()[0].save;
  await B.inv.adjust(P(W, 1, bob), gz.id, "restock", 5);
  expect(B.d.restoreRefusesHere(save, danny)).toEqual([]);
  expect(A.d.restoreRefusesHere(save, danny)).toEqual([]);   // nothing waits on the computer that restored
}, 120_000);

it("Q79 words: a register line, a move and your own restock read plainly", () => {
  const door: any = { get: (t: string, id: string) => (({ "item|ox": { name: "Oxanol 1 mg" }, "person|kai": { name: "Kai Testdoc" }, "person|nia": { name: "Nia Example" } } as any)[t + "|" + id]) };
  expect(refusedAfterWords(door, [
    { x: { recordType: "cdline", op: "create", data: { itemId: "ox", kind: "moved", qty: 1, place: "Bag 1 (adult)", toPlace: "Store", witness: "nia" } }, name: "", who: "Kai Testdoc", where: "this computer", when: "9:12" },
    { x: { recordType: "line", op: "delta", data: { field: "qty", by: -3, moveTo: "l2" } }, name: "Oxanol 1 mg in Store", who: "Bob Nurse", where: "Danny Example's computer", when: "9:11" },
    { x: { recordType: "line", op: "delta", data: { field: "qty", by: 5, kind: "restock" } }, name: "Gauze in Store", who: "your", where: "this computer", when: "1 December 2026, 9:13" }]))
    .toEqual(["Kai Testdoc's register line “moved 1 Oxanol 1 mg from Bag 1 (adult) to Store (witness Nia Example)”, 9:12, on this computer",
      "Bob Nurse's move of 3 out of Oxanol 1 mg in Store, 9:11, on Danny Example's computer",
      "Your restock of 5 to Gauze in Store, 1 December 2026, 9:13, on this computer"]);
});

it("Q79 the restore preview (the computer that restores) has the list too: empty for an ordinary restore", async () => {
  const W = await makeWorld(79400, 2); const [A] = W.macs; const { danny, bob } = W.people;
  await fullSync(W);
  const text = A.bs.exportFile(P(W, 0, danny)).text;
  W.T.v += MIN;
  const gz = A.d.records("line").find(l => l.state === "Active" && A.d.get("item", String(l.itemId))?.controlled !== true)!;
  await A.inv.saveCounts(P(W, 0, bob), { [gz.id]: String(Number(gz.qty) + 2) });
  await A.d.setTransport(null);
  const pv: any = await A.bs.restorePreview(P(W, 0, danny), text);
  expect(pv.ok).toBe(true);
  expect(pv.undone.length).toBe(1);
  expect(pv.refusedAfter).toEqual([]);
}, 120_000);

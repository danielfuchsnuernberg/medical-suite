// Q80 (Danny, 1 Dec 2026): "If a nurse wants to make a Drug controlled or non-controlled, it always needs permission from the Doctor.
// If a Doctor wants to make a drug controlled or uncontrolled, she does not need permission or a witness to do so." Any doctor (on the
// doctors' list, medical code typed, Work level or above), not only the Head Doctor. A nurse asks; a doctor approves (her own mark,
// made in the same save) or declines; nothing changes until then. The rules on every computer check the same, so two Macs agree.
// Invented names only.
import { it, expect, vi } from "vitest";
vi.mock("@md/core", async (orig) => {
  const m: any = await orig();
  const h = (s: string) => { let o = ""; const t = ("pw:" + s).padEnd(32, "\u0001"); for (let i = 0; i < 32; i++) o += (t.charCodeAt(i) & 0xff).toString(16).padStart(2, "0"); return o; };
  return { ...m,
    makeCredential: async (pw: string, o: any) => ({ salt: "00112233445566778899aabbccddeeff", hash: h(String(pw)), iterations: m.PASSWORD_ITERATIONS, mustChange: o.mustChange, setAt: o.at, setBy: o.setBy }),
    verifyPassword: async (c: any, pw: string) => c.hash === h(String(pw)) };
});
import { makeChange, type Change } from "@md/core";
import { fold } from "../src/fold";
import { MARK_ASKED, MARK_ANSWERED } from "../src/incoming";
import { makeWorld, fullSync, snapshot, firstDiff, PIN, type World, type Mac } from "./hostile5-chaos3-lib";

const P = (W: World, i: number, id: string) => W.macs[i].d.get("person", id)!;
const storeOf = (m: Mac) => m.d.records("location").find(l => l.kind === "store")!.id;
const agree = (W: World) => { const [A, B] = W.macs; expect(snapshot(B.d), firstDiff(A.d, B.d)).toBe(snapshot(A.d)); };
const refusedOf = (m: Mac) => m.d.refused().map(r => r.why);
let n = 0;
const forged = (p: { recordType: string; recordId?: string; op: any; data: Record<string, unknown>; by: string }, at: number, save?: string) =>
  ({ ...makeChange({ ...p, at }), device: "mac-ffffffffff", messageId: `mac-ffffffffff-q80-${++n}`, ...(save ? { save, parts: 2 } : {}) } as unknown as Change);
async function world(seed: number) {
  const W = await makeWorld(seed, 2); const [A] = W.macs;
  const item = String(await A.inv.addItem(P(W, 0, W.people.drL), { name: `Calmorin ${seed} (Q80)`, locationId: storeOf(A), qty: 4 }));
  await fullSync(W);
  return { W, A: W.macs[0], B: W.macs[1], item, ...W.people };
}

it("Q80: a doctor who is not the Head Doctor marks a drug controlled alone (her PIN, no witness); the register opens at the shelves; both Macs agree", async () => {
  const { W, A, B, item, drM } = await world(80100);
  await B.reg.setControlled(P(W, 1, drM), item, true, { myPin: PIN("drM") });
  expect(B.reg.isHead(drM)).toBe(false);
  expect(B.d.get("item", item)).toMatchObject({ controlled: true, changedBy: drM });
  const rows = B.reg.ledger(item);
  expect(rows.map(r => [r.line.kind, r.line.qty, r.line.witness ?? null, r.line.doctor, r.witnessed])).toEqual([["opening", 4, null, drM, null]]);
  expect(B.reg.witnessToConfirm(W.people.anna)).toEqual([]);   // no witness, so nobody is asked to confirm
  await fullSync(W);
  expect(A.d.get("item", item)?.controlled).toBe(true);
  expect(A.reg.balance(item)).toBe(4);
  expect([...refusedOf(A), ...refusedOf(B)]).toEqual([]);
  agree(W);
  // the wrong PIN still stops it
  await expect(B.reg.setControlled(P(W, 1, drM), item, false, { reason: "test", myPin: "000000" })).rejects.toThrow();
  expect(B.d.get("item", item)?.controlled).toBe(true);
}, 120_000);

it("Q80: a doctor unmarks alone (a reason, her PIN, no witness), on a controlled drug the Head Doctor marked; both Macs agree", async () => {
  const { W, A, B, item, drL, drM } = await world(80200);
  await A.reg.setControlled(P(W, 0, drL), item, true, { myPin: PIN("drL") });
  await fullSync(W);
  await B.reg.setControlled(P(W, 1, drM), item, false, { reason: "Not controlled in PNG (Q80 test)", myPin: PIN("drM") });
  await fullSync(W);
  for (const m of [A, B]) expect(m.d.get("item", item)).toMatchObject({ controlled: false, controlledNote: "Not controlled in PNG (Q80 test)" });
  expect([...refusedOf(A), ...refusedOf(B)]).toEqual([]);
  agree(W);
}, 120_000);

it("Q80: a nurse can't mark or unmark herself; she asks a doctor; a doctor on the other Mac approves: marked, by the doctor; both agree", async () => {
  const { W, A, B, item, anna, drM, danny } = await world(80300);
  await expect(A.reg.setControlled(P(W, 0, anna), item, true, { myPin: "" })).rejects.toThrow("Only a doctor marks a drug controlled or not controlled. Ask a doctor");
  await expect(A.reg.askControlled(P(W, 0, danny), item, true)).rejects.toThrow("Only a nurse");                 // Management, not a doctor
  await expect(A.reg.askControlled(P(W, 0, drM), item, true)).rejects.toThrow("You're a doctor");
  const req = await A.reg.askControlled(P(W, 0, anna), item, true, "Looks like an opioid");
  await expect(A.reg.askControlled(P(W, 0, W.people.bob), item, true)).rejects.toThrow("already waits for a doctor");
  expect(A.d.get("item", item)?.controlled).not.toBe(true);                                               // nothing changes yet
  await fullSync(W);
  expect(B.reg.markRequests().map(r => [r.id, r.itemId, r.on, r.by, r.reason])).toEqual([[req, item, true, anna, "Looks like an opioid"]]);
  await expect(B.reg.answerControlled(P(W, 1, anna), req, true, { myPin: "" })).rejects.toThrow("Only a doctor");
  await B.reg.answerControlled(P(W, 1, drM), req, true, { myPin: PIN("drM") });
  expect(B.d.get("item", item)).toMatchObject({ controlled: true, changedBy: drM });
  expect(B.reg.ledger(item).map(r => [r.line.kind, r.line.qty, r.line.createdBy, r.line.witness ?? null])).toEqual([["opening", 4, drM, null]]);
  const ans = B.d.records("event").find(e => e.what === MARK_ANSWERED)!;
  expect(ans).toMatchObject({ requestId: req, answer: "approved", itemId: item, createdBy: drM });
  expect(B.reg.markRequests()).toEqual([]);
  await expect(B.reg.answerControlled(P(W, 1, drM), req, false, { myPin: PIN("drM") })).rejects.toThrow("already been answered");
  await fullSync(W);
  expect(A.d.get("item", item)?.controlled).toBe(true);
  expect(A.reg.markRequests()).toEqual([]);
  expect([...refusedOf(A), ...refusedOf(B)]).toEqual([]);
  agree(W);
}, 120_000);

it("Q80: a nurse's request a doctor declines changes nothing; an unmark request needs a reason and, approved, unmarks with it", async () => {
  const { W, A, B, item, anna, drL, drM } = await world(80400);
  const req = await A.reg.askControlled(P(W, 0, anna), item, true);
  await fullSync(W);
  await B.reg.answerControlled(P(W, 1, drM), req, false, { myPin: PIN("drM"), reason: "Not a controlled drug here" });
  await fullSync(W);
  for (const m of [A, B]) { expect(m.d.get("item", item)?.controlled).not.toBe(true); expect(m.reg.markRequests()).toEqual([]); expect(m.reg.ledger(item)).toEqual([]); }
  expect(A.d.records("event").find(e => e.what === MARK_ANSWERED)).toMatchObject({ requestId: req, answer: "declined", createdBy: drM, note: "Not a controlled drug here" });
  // unmark: a reason first
  await A.reg.setControlled(P(W, 0, drL), item, true, { myPin: PIN("drL") });
  await expect(A.reg.askControlled(P(W, 0, anna), item, false, " ")).rejects.toThrow("Say why");
  const off = await A.reg.askControlled(P(W, 0, anna), item, false, "Ticked by mistake (Q80)");
  expect(A.d.get("item", item)?.controlled).toBe(true);
  await fullSync(W);
  await B.reg.answerControlled(P(W, 1, drM), off, true, { myPin: PIN("drM") });
  await fullSync(W);
  for (const m of [A, B]) expect(m.d.get("item", item)).toMatchObject({ controlled: false, controlledNote: "Ticked by mistake (Q80)", changedBy: drM });
  expect([...refusedOf(A), ...refusedOf(B)]).toEqual([]);
  agree(W);
}, 120_000);

it("Q80: forged changes from the folder are still refused: a nurse's or Management's own mark, a mark without a doctor, a register opened without a witness outside a mark, an approval without the mark", async () => {
  const { W, A, item, anna, drM, danny } = await world(80500);
  const base = A.d.messages() as Change[];
  let at = Math.max(...base.map(c => c.at)) + 1000;
  const nurseMark = forged({ recordType: "item", recordId: item, op: "set", data: { controlled: true }, by: anna }, at++);
  const nurseOpen = forged({ recordType: "cdline", recordId: "cd-q80-a", op: "create", data: { itemId: item, kind: "opening", qty: 4, doctor: anna, how: "self" }, by: anna }, at++);
  const mgmtMark = forged({ recordType: "item", recordId: item, op: "set", data: { controlled: true }, by: danny }, at++);
  const r1 = fold([...base, nurseMark, mgmtMark] as Change[], undefined, { rules: true });
  expect(r1.refused.find(x => x.change.messageId === nurseMark.messageId)!.why).toBe("only a doctor marks a drug controlled or not controlled");
  expect(r1.refused.find(x => x.change.messageId === mgmtMark.messageId)!.why).toBe("only a doctor marks a drug controlled or not controlled");
  // a nurse's mark and witness-less opening line saved together: both refused (the line has no proper witness)
  const s = "save-q80-n";
  const r2 = fold([...base, { ...nurseMark, messageId: "mac-ffffffffff-q80-x1", save: s, parts: 2 } as Change, { ...nurseOpen, save: s, parts: 2 } as Change], undefined, { rules: true });
  expect(r2.refused.length).toBeGreaterThanOrEqual(2);
  // a doctor's witness-less register line without her mark in the same save: refused (only the mark opens a register alone)
  const morphine = A.d.records("item").find(i => i.name === "Morphine (example)")!.id;
  const corr = forged({ recordType: "cdline", recordId: "cd-q80-b", op: "create", data: { itemId: morphine, kind: "correction", qty: 2, doctor: drM, how: "self", ref: null }, by: anna }, at++);
  expect(fold([...base, corr] as Change[], undefined, { rules: true }).refused.find(x => x.change.messageId === corr.messageId)!.why).toBe("a register line without a proper witness");
  // a nurse's request, then an "approval" by a doctor without her mark: refused; a request "by" a doctor: refused
  const req = forged({ recordType: "event", recordId: "ev-q80-r", op: "create", data: { what: MARK_ASKED, itemId: item, on: true }, by: anna }, at++);
  const bare = forged({ recordType: "event", recordId: "ev-q80-a", op: "create", data: { what: MARK_ANSWERED, requestId: "ev-q80-r", itemId: item, answer: "approved" }, by: drM }, at++);
  const docReq = forged({ recordType: "event", recordId: "ev-q80-d", op: "create", data: { what: MARK_ASKED, itemId: item, on: true }, by: drM }, at++);
  const r3 = fold([...base, req, bare, docReq] as Change[], undefined, { rules: true });
  expect(r3.refused.some(x => x.change.messageId === req.messageId)).toBe(false);
  expect(r3.refused.find(x => x.change.messageId === bare.messageId)!.why).toBe("an approval without the doctor's mark of that drug in the same save");
  expect(r3.refused.find(x => x.change.messageId === docReq.messageId)!.why).toBe("only a nurse at Work level or above asks a doctor to mark a drug controlled");
  // a nurse "approving": refused
  const nurseAns = forged({ recordType: "event", recordId: "ev-q80-n", op: "create", data: { what: MARK_ANSWERED, requestId: "ev-q80-r", itemId: item, answer: "declined" }, by: W.people.bob }, at++);
  expect(fold([...base, req, nurseAns] as Change[], undefined, { rules: true }).refused.find(x => x.change.messageId === nurseAns.messageId)!.why).toBe("only a doctor answers a request to mark a drug controlled");
}, 120_000);

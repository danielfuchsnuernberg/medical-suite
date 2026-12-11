// B504 (Q122 = A, Q123 = A, 11 Dec 2026): a doctor does every controlled-drug action alone, with their PIN; a nurse is unchanged.
import { describe, it, expect } from "vitest";
import { trialMac, twoMacs, PIN_L } from "./hostile2Helpers";

const T = 60_000;
describe("B504 a doctor needs no witness", () => {
  it("take out, receive, move, correct and count by a doctor, no witness given; the other Mac takes all of them", async () => {
    const { A, B } = await twoMacs();
    const me = () => A.P(A.drL), drug = A.morphine;
    await A.reg.takeOut(me(), { itemId: drug, lineId: A.mLine, qty: 1, witness: "", reason: "case", how: "self", myPin: PIN_L });
    await A.reg.receive(me(), { itemId: drug, locationId: A.bag, qty: 3, witness: "", reason: "pharmacy", lot: "M-1", expiry: "2027-07-01", myPin: PIN_L });
    await A.reg.move(me(), { itemId: drug, lineId: A.mLine, toLocationId: A.store, qty: 1, witness: "", myPin: PIN_L });
    const first = A.reg.ledger(drug).find(r => r.line.kind === "out")!.line.id;
    await A.reg.correct(me(), { refId: first, change: "1", witness: "", reason: "typed wrong", myPin: PIN_L });
    await A.reg.countLine(me(), { lineId: A.mLine, counted: 2, witness: "", reason: "recount", myPin: PIN_L });
    for (const r of A.reg.ledger(drug).filter(r => r.line.kind !== "opening")) expect([r.line.witness ?? null, r.witnessed]).toEqual([null, null]);
    for (let i = 0; i < 3; i++) { await A.d.sync(); await B.sync(); }
    expect(B.records("cdline").length).toBe(A.d.records("cdline").length);
    expect(B.refused()).toEqual([]);
  }, T);
  it("a nurse still needs a witness; a doctor can't send a request or book an emergency", async () => {
    const A = await trialMac();
    const base = { itemId: A.morphine, lineId: A.mLine, qty: 1, reason: "r" };
    await expect(A.reg.takeOut(A.P(A.anna), { ...base, witness: "", how: "pin", doctor: A.drL, pin: PIN_L })).rejects.toThrow("A witness has to sign");
    await expect(A.reg.takeOut(A.P(A.drL), { ...base, witness: "", how: "emergency", myPin: PIN_L })).rejects.toThrow("take it out yourself");
  }, T);
});

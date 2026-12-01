// Q68 = A (B218), Q71 = A (B155), Q75 = A (B258). Invented names only.
import { describe, it, expect } from "vitest";
import { fold } from "../src/fold";
import { twoMacs, trialMac, tables, msg, PIN_L, PIN_M } from "./hostile2Helpers";
import type { Door } from "../src";
import type { Change } from "@md/core";

const T = 60_000, DAY = 864e5;
const sync = async (...ds: Door[]) => { for (let i = 0; i < 3; i++) for (const d of ds) await d.sync(); };

describe("Q68 = A: a controlled-drug register line by someone who lost the right is always kept and marked, however late", () => {
  it("Dr M's take-out on a Mac the other had never heard of, 4 days after her right was removed: kept, listed '4 days after', register = shelves", async () => {
    const A = await trialMac();
    await A.reg.revoke(A.P(A.drL), A.drM);                                           // Mac A: Dr M loses the doctors' right
    const at = Math.max(...A.d.messages().map(c => c.at)) + 4 * DAY + 3600e3;
    const dev = "mac-cccccccccc", save = dev + "~take1";
    const take = [
      { messageId: save, at, by: A.drM, app: "MD", recordType: "cdline", recordId: "cd-late", op: "create", data: { itemId: A.morphine, kind: "out", qty: 1, lineId: A.mLine, witness: A.anna, reason: "case 4", how: "self", doctor: A.drM }, device: dev, seen: {}, format: 1, save, parts: 2 },
      { messageId: dev + "~take2", at: at + 1, by: A.drM, app: "MD", recordType: "line", recordId: A.mLine, op: "delta", data: { field: "qty", by: -1, cdline: "cd-late" }, device: dev, seen: {}, format: 1, save, parts: 2 }];
    const r = fold([...A.d.messages(), ...take] as unknown as Change[], undefined, { rules: true });
    expect(r.refused.filter(x => x.change.messageId.startsWith(dev))).toEqual([]);
    const x = r.toCheck.find(k => k.key === save)!;
    expect(x.daysLate).toBe(4);
    expect(x.why).toMatch(/^made 4 days after Dr M\. Second lost the right/);
    expect(r.records.get("line")!.get(A.mLine)!.qty).toBe(4);
  }, T);
  it("ordinary stock keeps the 3-day limit (a dispense 4 days after losing the right is refused)", async () => {
    const A = await trialMac();
    const base = Math.max(...A.d.messages().map(c => c.at)) + 1000;
    const lower = msg({ recordType: "person", recordId: A.anna, op: "set", data: { level: "View" }, by: A.danny, at: base });
    const late = msg({ recordType: "line", recordId: A.gauze, op: "delta", data: { field: "qty", by: -1 }, by: A.anna, at: base + 4 * DAY, device: "mac-bbbbbbbbbb" });
    const r = fold([...A.d.messages(), lower, late] as Change[], undefined, { rules: true });
    expect(r.refused.find(x => x.change.messageId === late.messageId)!.why).toMatch(/more than 3 days/);
  }, T);
});

describe("Q71 = A: two Managers archiving (or lowering) each other while apart: neither counts", () => {
  async function race() {
    const env = await twoMacs();
    const { A, B, f, PB } = env;
    await A.d.setTransport(null); await B.setTransport(null);
    await A.acc.setLevel(A.P(A.danny), A.drL, "Work");                      // Danny lowers Dr L on Mac A
    await env.accB.setLevel(PB(A.drL), A.danny, "Work");                     // Dr L lowers Danny on Mac B, neither having seen the other
    await A.d.setTransport(f.transport("mac-aaaaaaaaaa")); await B.setTransport(f.transport("mac-bbbbbbbbbb"));
    await sync(A.d, B);
    return env;
  }
  it("both stay at Manage level; every Mac shows the same note to decide; nothing else changes", async () => {
    const { A, B } = await race();
    for (const d of [A.d, B]) {
      expect(d.get("person", A.danny)!.level).toBe("Manage");
      expect(d.get("person", A.drL)!.level).toBe("Manage");
      const m = d.mutualArchives();
      expect(m.length).toBe(1);
      expect(m[0].text).toMatch(/^(Danny Example and Dr L\. Example|Dr L\. Example and Danny Example) archived each other while the computers were apart: decide$/);
    }
    expect(tables(A.d)).toBe(tables(B));
  }, T);
  it("a later change made with both seen counts normally, and the note goes on every Mac", async () => {
    const { A, B } = await race();
    await A.acc.setLevel(A.P(A.danny), A.drL, "Work");
    await sync(A.d, B);
    for (const d of [A.d, B]) { expect(d.get("person", A.drL)!.level).toBe("Work"); expect(d.mutualArchives()).toEqual([]); }
  }, T);
  it("a Manage person can mark it decided (both stay); only Manage", async () => {
    const { A, B, PB } = await race();
    const key = A.d.mutualArchives()[0].key;
    await expect(B.settleMutual(PB(A.anna), key)).rejects.toThrow(/Manage level/);
    await A.d.settleMutual(A.P(A.danny), key);
    await sync(A.d, B);
    for (const d of [A.d, B]) { expect(d.mutualArchives()).toEqual([]); expect(d.get("person", A.drL)!.level).toBe("Manage"); }
  }, T);
});

describe("Q75 = A: a request sent to a named doctor is answered only by that doctor or the Head Doctor", () => {
  it("another doctor sees it but can't answer (store and rules); the doctor asked and the Head Doctor can", async () => {
    const A = await trialMac();
    // asked of Dr L. (the Head Doctor): Dr M. may not answer
    const nia = (await A.acc.addPerson(A.P(A.danny), { name: "Nia Nurse", job: "Nurse", level: "Work" })).id;
    await A.acc.setProfession(A.P(A.danny), nia, "Nurse");
    const req = await A.reg.takeOut(A.P(A.anna), { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: nia, reason: "case 2", how: "request", doctor: A.drL });
    expect(A.reg.mayAnswer(A.drM, req)).toBe(false);
    expect(A.reg.mayAnswer(A.drL, req)).toBe(true);
    expect(A.reg.answeredBy(req)).toBe("Asked of Dr L. Example — only Dr L. Example or the Head Doctor answers");
    await expect(A.reg.decide(A.P(A.drM), req, "approve", "", PIN_M)).rejects.toThrow("This request was sent to Dr L. Example. Only Dr L. Example or the Head Doctor answers it.");
    // the rules refuse it too (a decision made elsewhere)
    const forged = msg({ recordType: "cddecision", recordId: "dec-m", op: "create", data: { cdlineId: req, decision: "refuse", note: "" }, by: A.drM, device: "mac-bbbbbbbbbb" });
    const f = fold([...A.d.messages(), forged] as Change[], undefined, { rules: true });
    expect(f.refused.find(x => x.change.messageId === forged.messageId)!.why).toBe("a request sent to a doctor is answered only by that doctor or the Head Doctor");
    // asked of Dr M.: the Head Doctor (Dr L.) may step in
    const req2 = await A.reg.takeOut(A.P(A.anna), { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: nia, reason: "case 3", how: "request", doctor: A.drM });
    expect(A.reg.mayAnswer(A.drL, req2)).toBe(true);
    await A.reg.decide(A.P(A.drL), req2, "approve", "", PIN_L);
    expect(A.reg.ledger(A.morphine).find(r => r.line.id === req2)!.status).toBe("booked");
    // emergencies are unchanged: any doctor answers
    const em = await A.reg.takeOut(A.P(A.anna), { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: nia, reason: "case 5", how: "emergency" });
    expect(A.reg.mayAnswer(A.drM, em)).toBe(true);
    await A.reg.decide(A.P(A.drM), em, "approve", "", PIN_M);
  }, T);
});

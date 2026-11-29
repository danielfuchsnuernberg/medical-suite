// Hostile round 5, fixer "people": B270 — a Mac never silently refuses its own change. Every store save goes through the door's
// `mustKeep` check (and a check right after storing it); the person gets the reason instead. Invented names only.
import { describe, it, expect } from "vitest";
import { trialMac, folder, now, PIN_L, Door, MemoryBackend, Accounts, InventoryStore, RegisterStore } from "./hostile2Helpers";
import { Refused } from "../src/accounts";
const T = 120_000;
const own = (d: Door, before: number) => d.messages().slice(before).filter(c => c.device === d.device());

describe("B270 a Mac never refuses its own change without saying so", () => {
  it("(seed 1183) Mac B's clock falls 5 minutes behind: its count is dated after the untick it builds on (door nextAt, B247/B270) and kept on both Macs", async () => {
    const A = await trialMac();
    const f = folder();
    let skew = 0;
    await A.d.setTransport(f.transport("mac-aaaaaaaaaa"), { all: true });
    const B = await Door.open({ backend: new MemoryBackend(), transport: f.transport("mac-bbbbbbbbbb"), device: "mac-bbbbbbbbbb", now: () => now() - skew, real: true });
    await B.sync();
    await new Accounts(B).setUp({ personId: A.drL }, "drL-pass-123", "drL-pass-123");
    await B.sync(); await A.d.sync();
    skew = 5 * 60_000;                                                                                         // B's clock falls 5 minutes behind
    await A.reg.setControlled(A.P(A.drL), A.morphine, false, { reason: "no longer scheduled", myPin: PIN_L });   // A (on time) unticks morphine
    await A.d.sync(); await B.sync();                                                                          // B reads it: an ordinary item now
    expect(B.get("item", A.morphine)!.controlled).toBe(false);
    const before = B.messages().length;
    const invB = new InventoryStore(B);
    await invB.saveCounts(B.get("person", A.anna)!, { [A.mLine]: "4" });                                      // was refused before the fix (dated before the untick)
    expect(Number(B.get("line", A.mLine)!.qty)).toBe(4);
    expect(B.refused()).toEqual([]);
    await B.sync(); await A.d.sync();
    expect(Number(A.d.get("line", A.mLine)!.qty)).toBe(4);                                                    // kept on Mac A too
    expect(A.d.refused()).toEqual([]);
    expect(own(B, before).length).toBeGreaterThan(0);
  }, T);
  it("a save the rules refuse at once is never stored: the person gets the rules' reason", async () => {
    const A = await trialMac();
    const before = A.d.messages().length;
    const err = await A.inv.addLine(A.P(A.anna), A.saline, A.store, { qty: 1, required: "", lot: "L-" + "x".repeat(300), expiry: "" }).then(() => null, e => e);
    expect(String(err?.message)).toMatch(/Refused: a lot is a short text\. Nothing was saved\./);
    expect(own(A.d, before)).toEqual([]);
    expect(A.d.refused()).toEqual([]);
  }, T);
  it("a change from another Mac landing while the save is stored: the save says it wasn't kept (never 'done')", async () => {
    const A = await trialMac();
    const reg = new RegisterStore(A.d);
    const real = A.d.refused.bind(A.d);
    let mine: string[] = [];
    const orig = A.d.applyAll.bind(A.d);
    (A.d as any).applyAll = async (ps: any, o: any) => { const cs = await orig(ps, o); mine = cs.map((c: any) => c.messageId); return cs; };
    (A.d as any).refused = () => [...real(), ...mine.map(id => ({ messageId: id, by: "", recordType: "cdline", op: "create", at: 0, why: "a take-out approved by someone who isn't a doctor" }))];
    await expect(reg.takeOut(A.P(A.drL), { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: A.anna, reason: "case", how: "self", myPin: PIN_L }))
      .rejects.toThrow(/Not saved: a change from another computer arrived at the same moment.*isn't a doctor/);
    const acc = new Accounts(A.d);
    (A.d as any).apply = async (p: any, o: any) => { const cs = await orig([p], o); mine = cs.map((c: any) => c.messageId); return cs[0]; };
    await expect(acc.setDetails(A.P(A.danny), A.anna, { job: "Nurse (ward)" })).rejects.toBeInstanceOf(Refused);
  }, T);
});

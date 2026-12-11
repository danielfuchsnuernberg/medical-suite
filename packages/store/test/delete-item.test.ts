// B506 (Q124 = A, Q125 = B, 11 Dec 2026): one "Delete item", whatever the stock; the history stays; "Bring back" returns it.
import { describe, it, expect } from "vitest";
import { trialMac, twoMacs, nurse2, PIN_L } from "./hostile2Helpers";

const T = 60_000;
const lines = (d: any, itemId: string) => d.records("line").filter((l: any) => l.itemId === itemId).map((l: any) => `${l.state} ${l.qty}`).sort();
const sync = async (a: any, b: any) => { for (let i = 0; i < 3; i++) { await a.sync(); await b.sync(); } };

describe("B506 delete item", () => {
  it("a nurse deletes an item with stock in two places and brings it back with the same amounts; both Macs agree", async () => {
    const { A, B } = await twoMacs();
    const gauze = String(A.d.get("line", A.gauze)!.itemId);
    const before = lines(A.d, gauze);
    expect(before.length).toBe(2);
    await A.inv.deleteItem(A.P(A.anna), gauze);
    expect(A.d.get("item", gauze)!.state).toBe("Archived");
    expect(lines(A.d, gauze).every((x: string) => x.startsWith("Archived"))).toBe(true);
    await sync(A.d, B);
    expect(B.get("item", gauze)!.state).toBe("Archived");
    await A.inv.bringBack(A.P(A.anna), gauze);
    expect(A.d.get("item", gauze)!.state).toBe("Active");
    expect(lines(A.d, gauze)).toEqual(before);
    await sync(A.d, B);
    expect(lines(B, gauze)).toEqual(before);
    expect(B.refused()).toEqual([]);
  }, T);
  it("a doctor (not the Head Doctor) deletes a controlled drug with stock: taken out in the register, reason kept, balance 0", async () => {
    const { A, B } = await twoMacs();
    await expect(A.inv.deleteItem(A.P(A.anna), A.morphine)).rejects.toThrow("A doctor deletes a controlled drug");
    await expect(A.reg.deleteDrug(A.P(A.anna), A.morphine, { reason: "x" })).rejects.toThrow("Only a doctor");
    await expect(A.reg.deleteDrug(A.P(A.drL), A.morphine, { reason: "", myPin: PIN_L })).rejects.toThrow("Say why");
    await A.reg.deleteDrug(A.P(A.drL), A.morphine, { reason: "expired", myPin: PIN_L });
    expect(A.d.get("item", A.morphine)!.state).toBe("Archived");
    expect(A.reg.balance(A.morphine)).toBe(0);
    expect(A.reg.ledger(A.morphine).at(-1)!.line.reason).toBe("Item deleted: expired");
    await sync(A.d, B);
    expect(B.get("item", A.morphine)!.state).toBe("Archived");
    expect(B.refused()).toEqual([]);
    await A.inv.bringBack(A.P(A.drL), A.morphine);
    expect(A.d.get("item", A.morphine)!.state).toBe("Active");
    expect(A.reg.balance(A.morphine)).toBe(0);
    expect(A.reg.onShelves(A.morphine)).toBe(0);
  }, T);
  it("not while a request waits for a doctor", async () => {
    const A = await trialMac();
    const bo = await nurse2(A);
    await A.reg.takeOut(A.P(bo), { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: A.anna, reason: "r", how: "request", doctor: A.drL });
    await expect(A.reg.deleteDrug(A.P(A.drL), A.morphine, { reason: "x", myPin: PIN_L })).rejects.toThrow("still waiting for a doctor");
  }, T);
});

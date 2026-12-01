// Q72 = A (B250, B251, B299): one record for a controlled drug. The shelf number of a controlled drug's stock line is worked out from
// its register lines, per place; nothing else can change it. Invented names only.
import { describe, it, expect } from "vitest";
import { fold } from "../src/fold";
import { twoMacs, trialMac, tables, msg, PIN_L, PIN_M, now } from "./hostile2Helpers";
import { Door, MemoryBackend, RegisterStore, InventoryStore, DEMO_PIN } from "../src";
import { demoSeedChanges, type Change } from "@md/core";

const T = 60_000;
const agree = (reg: RegisterStore, item: string) => expect(reg.onShelves(item)).toBe(reg.balance(item));
const sync = async (...ds: Door[]) => { for (let i = 0; i < 3; i++) for (const d of ds) await d.sync(); };

describe("Q72 = A: a controlled drug's shelves come from its register", () => {
  it("marking a drug controlled on one Mac while the other dispenses it: register and shelves agree on both Macs; a doctor's count corrects it", async () => {
    const { A, B, f, PB, invB, regB } = await twoMacs();
    const salineLine = A.d.records("line").find(l => l.itemId === A.saline)!.id;   // 12 in the Store
    await A.d.setTransport(null); await B.setTransport(null);
    await invB.adjust(PB(A.anna), salineLine, "dispense", 2);                       // B: 10 left (B hasn't seen the mark)
    await A.reg.setControlled(A.P(A.drL), A.saline, true, { witness: A.anna, myPin: PIN_L });   // A: opening 12 (its view)
    await A.d.setTransport(f.transport("mac-aaaaaaaaaa")); await B.setTransport(f.transport("mac-bbbbbbbbbb"));
    await sync(A.d, B);
    for (const r of [A.reg, regB]) { agree(r, A.saline); expect(r.balance(A.saline)).toBe(12); }
    expect(tables(A.d)).toBe(tables(B));
    // the shelf really holds 10: a doctor counts it, and the register writes the difference as a correction (one record)
    const id = await A.reg.countLine(A.P(A.drL), { lineId: salineLine, counted: 10, witness: A.anna, reason: "monthly count", myPin: PIN_L });
    expect(id).toBeTruthy();
    const row = A.reg.ledger(A.saline).find(r => r.line.id === id)!;
    expect(row).toMatchObject({ line: { kind: "correction", qty: -2, lineId: salineLine, counted: 10 }, balance: 10 });
    expect(row.line.reason).toBe("Counted 10 (the register said 12): monthly count");
    expect(A.d.get("line", salineLine)!.qty).toBe(10);
    agree(A.reg, A.saline);
  }, T);

  it("a request refused on one Mac and approved on the other at the same time: register and shelves agree everywhere", async () => {
    const { A, B, f, PB, regB } = await twoMacs();
    const id = await A.reg.takeOut(A.P(A.anna), { itemId: A.morphine, lineId: A.mLine, qty: 2, witness: A.drM, reason: "case 1", how: "request", doctor: A.drL });
    await sync(A.d, B);
    await A.d.setTransport(null); await B.setTransport(null);
    await regB.setPin(PB(A.drL), PIN_L, PIN_L);
    await A.reg.decide(A.P(A.drL), id, "refuse", "not needed", PIN_L);
    await regB.decide(PB(A.drL), id, "approve", "", PIN_L);
    await A.d.setTransport(f.transport("mac-aaaaaaaaaa")); await B.setTransport(f.transport("mac-bbbbbbbbbb"));
    await sync(A.d, B);
    for (const r of [A.reg, regB]) agree(r, A.morphine);
    expect(tables(A.d)).toBe(tables(B));
  }, T);

  it("a receive into a line the other Mac emptied and archived: the line holding stock is shown in use, and the numbers agree", async () => {
    const { A, B, f, PB, regB } = await twoMacs();
    const store = A.store;
    // A moves everything from Bag 1 to the Store (the bag line is archived), B receives into the bag line at the same time
    await A.d.setTransport(null); await B.setTransport(null);
    await A.reg.move(A.P(A.anna), { itemId: A.morphine, lineId: A.mLine, toLocationId: store, qty: 5, witness: A.drM });
    await regB.receive(PB(A.anna), { itemId: A.morphine, locationId: A.bag, qty: 3, witness: A.drM, reason: "pharmacy", lot: "M-1", expiry: "2027-07-01" });
    await A.d.setTransport(f.transport("mac-aaaaaaaaaa")); await B.setTransport(f.transport("mac-bbbbbbbbbb"));
    await sync(A.d, B);
    for (const [d, r] of [[A.d, A.reg], [B, regB]] as const) {
      agree(r, A.morphine);
      expect(r.balance(A.morphine)).toBe(8);
      const bagLine = d.get("line", A.mLine)!;
      expect(bagLine).toMatchObject({ qty: 3, state: "Active" });   // per place: the register's 3 for the bag
    }
  }, T);

  it("existing data where the shelves had drifted from the register is converted the same way on every computer, in any order", async () => {
    const A = await trialMac();
    // an old "in" line kept without its stock change (the kind of drift B250 found): the register says 3 more than the shelf did
    const cd = msg({ recordType: "cdline", recordId: "cd-old-in", op: "create", data: { itemId: A.morphine, kind: "in", qty: 3, lineId: A.mLine, witness: A.drM, reason: "old" }, by: A.anna, device: "mac-aaaaaaaaaa" });
    const all = [...A.d.messages(), cd] as Change[];
    const r1 = fold(all, undefined, { rules: true }), r2 = fold([...all].reverse(), undefined, { rules: true });
    const shelf = (r: typeof r1) => r.records.get("line")!.get(A.mLine)!.qty;
    expect(shelf(r1)).toBe(8);
    expect(shelf(r2)).toBe(8);
    // ordinary stock is unchanged by it
    expect(r1.records.get("line")!.get(A.gauze)!.qty).toBe(A.d.get("line", A.gauze)!.qty);
  }, T);

  it("ordinary stock is unchanged: a count of an ordinary line still sets it; a count of a controlled line is a doctor's correction", async () => {
    const A = await trialMac();
    await A.inv.saveCounts(A.P(A.anna), { [A.gauze]: "33" });
    expect(A.d.get("line", A.gauze)!.qty).toBe(33);
    await expect(A.inv.saveCounts(A.P(A.anna), { [A.mLine]: "4" })).rejects.toThrow(/controlled-drug register/);
    await expect(A.reg.countLine(A.P(A.anna), { lineId: A.mLine, counted: 4, witness: A.drM, reason: "x" })).rejects.toThrow(/Only a doctor/);
    // the same number: nothing is written
    const before = A.d.messages().length;
    expect(await A.reg.countLine(A.P(A.drL), { lineId: A.mLine, counted: 5, witness: A.anna, reason: "x", myPin: PIN_L })).toBeNull();
    expect(A.d.messages().length).toBe(before);
  }, T);

  it("B251: an emergency given on one Mac while the Head Doctor unticked the drug on the other: the amp stays in the register and a doctor can still answer it", async () => {
    const { A, B, f, PB, regB } = await twoMacs();
    await A.d.setTransport(null); await B.setTransport(null);
    await A.reg.setControlled(A.P(A.drL), A.morphine, false, { reason: "no longer scheduled", myPin: PIN_L });
    await regB.takeOut(PB(A.anna), { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: A.drM, reason: "night case", how: "emergency" });
    await A.d.setTransport(f.transport("mac-aaaaaaaaaa")); await B.setTransport(f.transport("mac-bbbbbbbbbb"));
    await sync(A.d, B);
    const row = A.reg.waitingAll().find(r => r.line.reason === "night case")!;
    expect(row).toBeTruthy();
    expect(A.d.get("line", A.mLine)!.qty).toBe(4);   // the amp went
    await A.reg.decide(A.P(A.drL), row.line.id, "approve", "", PIN_L);
    expect(A.reg.ledger(A.morphine).find(r => r.line.id === row.line.id)!.status).toBe("approvedAfter");
    expect(A.reg.waitingAll()).toEqual([]);
  }, T);

  it("the DEMO side (no rules) gets the same: shelves from the register", async () => {
    let c = Date.UTC(2026, 10, 28, 1, 0);
    const d = await Door.open({ backend: new MemoryBackend(), seed: demoSeedChanges, now: () => (c += 1000) });
    const reg = new RegisterStore(d); void InventoryStore;
    expect(d.get("line", "demo-s7")!.qty).toBe(5);
    await reg.takeOut(d.get("person", "demo-p2")!, { itemId: "demo-i5", lineId: "demo-s7", qty: 2, witness: "demo-p4", reason: "x", how: "self", myPin: DEMO_PIN });
    expect(d.get("line", "demo-s7")!.qty).toBe(3);
    agree(reg, "demo-i5");
    void now;
  }, T);
});

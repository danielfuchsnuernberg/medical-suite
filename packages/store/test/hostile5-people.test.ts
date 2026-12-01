// Hostile round 5, fixer "people": B248, B252, B255, B256, B257, B259, B260, B245 (store parts). Invented names only, real PBKDF2.
import { describe, it, expect } from "vitest";
import { twoMacs, trialMac, setClock, clock, PIN_L, PIN_M, BackupStore, MemoryFiles, RegisterStore } from "./hostile2Helpers";
import { CHANGED_DURING_PIN } from "../src/registerStore";
const T = 120_000;
const own = (d: any, before: number) => d.messages().slice(before).filter((c: any) => c.device === d.device() && c.recordType !== "event");

describe("B248 a sync landing during the PIN check", () => {
  it("(chaos C6) a revoke arriving while Dr L.'s PIN is checked: refused plainly, nothing saved", async () => {
    const { A, B, PB, regB } = await twoMacs();
    await regB.setPin(PB(A.drL), PIN_L, PIN_L);
    await A.reg.revoke(A.P(A.drM), A.drL, PIN_M, PIN_L);                       // A: Dr M. takes Dr L.'s right away (B hasn't read it)
    const before = B.messages().length;
    const p = regB.takeOut(PB(A.anna), { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: A.drM, reason: "case 3", how: "pin", doctor: A.drL, pin: PIN_L });
    await B.sync();                                                 // the background sync, during the PIN check
    await expect(p).rejects.toThrow(/Pick a doctor from the doctors' list.*changed on another computer while the PIN was being checked/);
    expect(own(B, before)).toEqual([]);                             // nothing saved, nothing refused later
    expect(regB.balance(A.morphine)).toBe(regB.onShelves(A.morphine));
  }, T);
  it("a change that leaves the save allowed but different (the witness renamed meanwhile): refused with the plain message", async () => {
    const { A, B, PB, regB } = await twoMacs();
    await regB.setPin(PB(A.drM), PIN_M, PIN_M);
    await A.d.apply({ recordType: "person", recordId: A.anna, op: "set", data: { name: "Anna Renamed" }, by: A.danny });
    const before = B.messages().length;
    const p = regB.takeOut(PB(A.drM), { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: A.anna, reason: "case 4", how: "self", myPin: PIN_M });
    await B.sync();
    await expect(p).rejects.toThrow(CHANGED_DURING_PIN);
    expect(own(B, before)).toEqual([]);
  }, T);
  it("without a sync in between, the same take-out is booked as before", async () => {
    const { A, B, PB, regB } = await twoMacs();
    await regB.setPin(PB(A.drM), PIN_M, PIN_M);
    const id = await regB.takeOut(PB(A.drM), { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: A.anna, reason: "case 5", how: "self", myPin: PIN_M });
    expect(B.get("cdline", id)).toBeTruthy();
    expect(regB.balance(A.morphine)).toBe(4);
  }, T);
});

describe("B252 an archived controlled drug stays on the Controlled drugs screen (read-only)", () => {
  it("archived after it was emptied: listed with its register", async () => {
    const A = await trialMac();
    await A.reg.takeOut(A.P(A.drL), { itemId: A.morphine, lineId: A.mLine, qty: 5, witness: A.anna, reason: "used", how: "self", myPin: PIN_L });
    await A.inv.archive(A.P(A.drL), "line", A.mLine);
    await A.inv.archive(A.P(A.drL), "item", A.morphine);
    expect(A.d.get("item", A.morphine)!.state).toBe("Archived");
    expect(A.reg.formerDrugs().map(i => i.id)).toContain(A.morphine);
    expect(A.reg.ledger(A.morphine).length).toBe(2);
    expect(A.reg.archivedWithStock(A.morphine)).toBe(false);
  }, T);
  it("(register R6) archived on A while B received 10: listed, with the stock alarm", async () => {
    const { A, B, f, PB, regB } = await twoMacs();
    await A.reg.takeOut(A.P(A.drL), { itemId: A.morphine, lineId: A.mLine, qty: 5, witness: A.anna, reason: "used", how: "self", myPin: PIN_L });
    await A.inv.archive(A.P(A.drL), "line", A.mLine);
    await A.d.sync(); await B.sync();
    await A.d.setTransport(null); await B.setTransport(null);
    await A.inv.archive(A.P(A.drL), "item", A.morphine);
    await regB.receive(PB(A.anna), { itemId: A.morphine, locationId: A.store, qty: 10, witness: A.drM, reason: "pharmacy" });
    await A.d.setTransport(f.transport("mac-aaaaaaaaaa"), { all: true }); await B.setTransport(f.transport("mac-bbbbbbbbbb"), { all: true });
    for (let i = 0; i < 3; i++) { await A.d.sync(); await B.sync(); }
    for (const r of [A.reg, regB]) {
      if (r.drugs().some(d => d.id === A.morphine)) continue;      // the rules may keep it active; then it is a current drug
      expect(r.formerDrugs().map(i => i.id)).toContain(A.morphine);
      expect(r.archivedWithStock(A.morphine)).toBe(r.onShelves(A.morphine) > 0);
    }
  }, T);
});

describe("B255 B257 register rows keep names, place, lot and expiry as they were", () => {
  it("a renamed witness, doctor and bag don't change old rows", async () => {
    const A = await trialMac();
    const out = await A.reg.takeOut(A.P(A.drL), { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: A.anna, reason: "case 1", how: "self", myPin: PIN_L });
    const req = await A.reg.takeOut(A.P(A.anna), { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: A.drL, reason: "case 2", how: "request", doctor: A.drM });
    await A.reg.decide(A.P(A.drM), req, "approve", "", PIN_M);
    await A.d.apply({ recordType: "person", recordId: A.anna, op: "set", data: { name: "Anna Renamed-Later" }, by: A.danny });
    await A.d.apply({ recordType: "person", recordId: A.drM, op: "set", data: { name: "Dr M. Renamed-Later" }, by: A.danny });
    await A.set.rename(A.P(A.danny), "bag", A.bag, "Bag 1 renamed later");
    const rows = A.reg.ledger(A.morphine);
    const r1 = rows.find(r => r.line.id === out)!, r2 = rows.find(r => r.line.id === req)!;
    expect(r1.names).toEqual({ by: "Dr L. Example", witness: "Anna Nurse", doctor: "Dr L. Example", askedDoctor: null });
    expect([r1.place, r1.lot, r1.expiry]).toEqual(["Bag 1 (adult)", "M-1", "2027-07-01"]);
    expect(r2.names).toEqual({ by: "Anna Nurse", witness: "Dr L. Example", doctor: "Dr M. Second", askedDoctor: "Dr M. Second" });
    expect(r2.decision!.names).toEqual({ by: "Dr M. Second" });
    // the opening line names the places that held it
    expect(rows[0].place).toBe("Bag 1 (adult) 5");
  }, T);
  it("an old line without kept names shows the name as it is now (nothing breaks)", async () => {
    const A = await trialMac();
    const id = "old-line-1";
    await A.d.applyAll([{ recordType: "cdline", recordId: id, op: "create", data: { itemId: A.morphine, kind: "out", qty: 1, lineId: A.mLine, witness: A.anna, reason: "old", how: "self", doctor: A.drL }, by: A.drL },
      { recordType: "line", recordId: A.mLine, op: "delta", data: { field: "qty", by: -1, cdline: id }, by: A.drL }]);
    const r = A.reg.ledger(A.morphine).find(x => x.line.id === id)!;
    expect(r.names.witness).toBe("Anna Nurse");
    expect(r.place).toBe("Bag 1 (adult)");
  }, T);
});

describe("B256 a line that arrived late is marked, balances stay the same on both Macs", () => {
  it("B's take-out made offline arrives an hour later (store part): marked 'entered late (received …)' on A only", async () => {
    const { A, B, f, PB, regB } = await twoMacs();
    await regB.setPin(PB(A.drM), PIN_M, PIN_M); await B.sync(); await A.d.sync();
    await B.setTransport(null);
    const id = await regB.takeOut(PB(A.drM), { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: A.anna, reason: "case 7", how: "self", myPin: PIN_M });
    setClock(clock + 60 * 60 * 1000);
    await B.setTransport(f.transport("mac-bbbbbbbbbb"), { all: true });
    for (let i = 0; i < 2; i++) { await B.sync(); await A.d.sync(); }
    // the door keeps when a change arrived (B203); stand-in until it keeps it for register lines too (door owner, see the report)
    const made = A.d.messages().find(c => c.recordType === "cdline" && c.recordId === id)!, real = A.d.arrivedAt.bind(A.d);
    (A.d as any).arrivedAt = (m: string) => (m === made.messageId ? made.at + 60 * 60 * 1000 : real(m));
    const ra = A.reg.ledger(A.morphine).find(r => r.line.id === id)!, rb = regB.ledger(A.morphine).find(r => r.line.id === id)!;
    expect(ra.late).toBe(made.at + 60 * 60 * 1000);
    expect(ra.late).not.toBeNull();
    expect(A.reg.lateNote(ra)).toMatch(/^entered late \(received .+\)$/);
    expect(rb.late).toBeNull();                                     // made there: on time
    expect(A.reg.ledger(A.morphine).map(r => r.balance)).toEqual(regB.ledger(A.morphine).map(r => r.balance));
  }, T);
});

describe("B259 refused register lines are listed for the register", () => {
  it("a take-out approved by a doctor who had just lost the right on the other Mac: refused on both Macs and listed with the reason", async () => {
    const { A, B, f, PB, regB } = await twoMacs();
    await regB.setPin(PB(A.drL), PIN_L, PIN_L); await B.sync(); await A.d.sync();
    await A.d.setTransport(null); await B.setTransport(null);
    await A.reg.revoke(A.P(A.drM), A.drL, PIN_M, PIN_L);
    await regB.takeOut(PB(A.anna), { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: A.drM, reason: "case 8", how: "pin", doctor: A.drL, pin: PIN_L });
    expect(regB.refusedLines(A.morphine)).toEqual([]);              // not refused yet on B (it hasn't read the revoke)
    await A.d.setTransport(f.transport("mac-aaaaaaaaaa"), { all: true }); await B.setTransport(f.transport("mac-bbbbbbbbbb"), { all: true });
    for (let i = 0; i < 3; i++) { await A.d.sync(); await B.sync(); }
    for (const r of [A.reg, regB]) {
      const list = r.refusedLines(A.morphine);
      expect(list.find(x => x.what === "line")).toMatchObject({ kind: "out", how: "pin", qty: 1, byName: "Anna Nurse", reason: "case 8" });
      expect(list.find(x => x.what === "line")!.why).toMatch(/isn't a doctor/);
      expect(list.some(x => x.what === "stock" && x.qty === -1)).toBe(true);
    }
  }, T);
  // B251 (Q72 = A, changed deliberately 30 Nov 2026): the amp really went, so the emergency stays in the drug's register (no longer
  // refused and struck through); it waits for a doctor like any emergency and can still be answered
  it("an emergency given while the drug was unticked on the other Mac: kept in its register, waiting for a doctor", async () => {
    const { A, B, f, PB, regB } = await twoMacs();
    await A.d.setTransport(null); await B.setTransport(null);
    await A.reg.setControlled(A.P(A.drL), A.morphine, false, { reason: "no longer scheduled", myPin: PIN_L });
    await regB.takeOut(PB(A.anna), { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: A.drM, reason: "case 9", how: "emergency" });
    await A.d.setTransport(f.transport("mac-aaaaaaaaaa"), { all: true }); await B.setTransport(f.transport("mac-bbbbbbbbbb"), { all: true });
    for (let i = 0; i < 3; i++) { await A.d.sync(); await B.sync(); }
    for (const r of [A.reg, regB]) {
      expect(r.refusedLines(A.morphine).filter(x => x.what === "line")).toEqual([]);
      const row = r.ledger(A.morphine).find(x => x.line.reason === "case 9")!;
      expect(row).toMatchObject({ status: "emergency", counts: true, line: { kind: "out", how: "emergency", qty: 1 } });
      expect(r.waitingAll().some(x => x.line.id === row.line.id)).toBe(true);
    }
  }, T);
});

describe("B260 removing the Head Doctor's right is a handover", () => {
  it("Dr M. removes Dr L. (Head): needs Dr L.'s PIN and her own; without them nothing changes", async () => {
    const A = await trialMac();
    await expect(A.reg.revoke(A.P(A.drM), A.drL)).rejects.toThrow(/Type your PIN/);
    await expect(A.reg.revoke(A.P(A.drM), A.drL, PIN_M)).rejects.toThrow(/handover: Dr L. Example \(Head Doctor now\) types their PIN/);
    await expect(A.reg.revoke(A.P(A.drM), A.drL, PIN_M, "999999")).rejects.toThrow(/That isn't Dr L. Example's PIN/);
    expect(A.reg.heads().map(h => h.id)).toEqual([A.drL]);
    expect(A.d.get("person", A.drL)!.cdRight).toBe(true);
    await A.reg.revoke(A.P(A.drM), A.drL, PIN_M, PIN_L);
    expect(A.d.get("person", A.drL)!.cdRight).toBe(false);
    expect(A.d.get("person", A.drL)!.headDoctor).toBe(false);
    expect(A.d.records("event").some(e => e.what === "Head Doctor's right removed with the Head Doctor's PIN" && e.removedBy === A.drM)).toBe(true);
    expect(A.d.refused()).toEqual([]);
  }, T);
  it("the Head Doctor removing her own right is told to hand the mark over first", async () => {
    const A = await trialMac();
    await expect(A.reg.revoke(A.P(A.drL), A.drL, PIN_L, PIN_L)).rejects.toThrow(/Hand the Head Doctor mark over first/);
    expect(A.reg.heads().map(h => h.id)).toEqual([A.drL]);
  }, T);
  it("removing an ordinary doctor's right still needs no PIN (B173, Q62 = B)", async () => {
    const A = await trialMac();
    await A.reg.revoke(A.P(A.drL), A.drM);
    expect(A.d.get("person", A.drM)!.cdRight).toBe(false);
  }, T);
});

describe("B245 restore: never touches controlled drugs or import decisions, and never says 'done' when refused", () => {
  it("(register C1) Management restores after a new controlled drug was made: the restore works, the drug stays", async () => {
    const A = await trialMac();
    const bs = new BackupStore(A.d, new MemoryFiles());
    const text = bs.exportFile(A.P(A.danny)).text;
    const sal = A.d.records("line").find(l => l.itemId === A.saline)!.id;
    await A.inv.adjust(A.P(A.anna), sal, "dispense", 2);
    await A.inv.addItem(A.P(A.anna), { name: "Fentanyl (example)", unit: "amp", locationId: A.store, qty: 6 });
    const fid = A.d.records("item").find(i => i.name === "Fentanyl (example)")!.id;
    await A.reg.setControlled(A.P(A.drL), fid, true, { witness: A.anna, myPin: PIN_L });
    await bs.restore(A.P(A.danny), text, true);
    expect(A.d.get("line", sal)!.qty).toBe(12);
    expect(A.d.get("item", fid)).toMatchObject({ state: "Active", controlled: true });
    expect(A.reg.balance(fid)).toBe(A.reg.onShelves(fid));
    expect(A.d.records("event").some(e => e.what === "restored a backup")).toBe(true);
    expect(A.d.refused()).toEqual([]);
  }, T);
  it("(chaos C3) a backup from before the Head Doctor decided an import row: restored, the decision stays", async () => {
    const A = await trialMac({ wait: true });
    const bs = new BackupStore(A.d, new MemoryFiles());
    const text = bs.exportFile(A.P(A.danny)).text;
    const w = A.reg.waitingImports()[0];
    await A.reg.confirmImport(A.P(A.drL), w.id, true, A.anna, PIN_L);
    await A.inv.adjust(A.P(A.anna), A.gauze, "dispense", 5);
    await bs.restore(A.P(A.danny), text, true);
    expect(A.d.get("line", A.gauze)!.qty).toBe(40);
    expect(A.d.get("importwait", w.id)!.state).toBe("Archived");
    expect(A.reg.waitingImports()).toEqual([]);
    expect(A.d.refused()).toEqual([]);
  }, T);
  it("the preview shows the same (no controlled drug archived)", async () => {
    const A = await trialMac();
    const bs = new BackupStore(A.d, new MemoryFiles());
    const text = bs.exportFile(A.P(A.danny)).text;
    await A.inv.addItem(A.P(A.anna), { name: "Fentanyl (example)", unit: "amp", locationId: A.store, qty: 6 });
    const fid = A.d.records("item").find(i => i.name === "Fentanyl (example)")!.id;
    await A.reg.setControlled(A.P(A.drL), fid, true, { witness: A.anna, myPin: PIN_L });
    const p = await bs.restorePreview(A.P(A.danny), text);
    expect(p.ok).toBe(true);
    if (p.ok) expect(p.changes.some(c => c.recordType === "item" && c.recordId === fid)).toBe(false);
  }, T);
  it("when this computer's rules refuse the restore's save, restore() says so (never 'done')", async () => {
    const A = await trialMac();
    const bs = new BackupStore(A.d, new MemoryFiles());
    const text = bs.exportFile(A.P(A.danny)).text;
    await A.inv.adjust(A.P(A.anna), A.gauze, "dispense", 5);
    const before = new Set(A.d.messages().map(m => m.messageId));
    const real = A.d.refused.bind(A.d);
    // stand-in for any rule that refuses the whole restore save (every part is refused together)
    (A.d as any).refused = () => [...real(), ...A.d.messages().filter(m => !before.has(m.messageId)).map(m => ({ messageId: m.messageId, by: m.by, recordType: m.recordType, op: m.op, at: m.at, why: m.recordType === "event" ? "part of one save with a refused change" : "only the Head Doctor changes a controlled drug" }))];
    await expect(bs.restore(A.P(A.danny), text, true)).rejects.toThrow(/The restore was refused, so nothing was set back \(only the Head Doctor changes a controlled drug\)\. The backup made just before it is kept: medical-suite-backup-/);
  }, T);
});

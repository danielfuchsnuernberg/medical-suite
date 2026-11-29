import { describe, it, expect } from "vitest";
import { makeWorld, setUpTrial, join, tables, regVsShelves, type Mac } from "./hostile8-rules-lib";

const T = 300_000;
const MIN = 60_000, DAY = 24 * 60 * MIN;

async function life(offs: number[], opts: { restore?: boolean } = {}) {
  const W = makeWorld();
  const A = await W.mac("a", offs[0]);
  const ids = await setUpTrial(A);
  const B = await W.mac("b", offs[1]);
  await A.d.sync();
  await join(B, ids.drL, "drL-pass-123");
  const C = offs.length > 2 ? await W.mac("c", offs[2]) : null;
  if (C) await join(C, ids.danny, "danny-pass-456");
  await W.sync();
  const all = W.macs;
  const log: string[] = [];
  const step = async (what: string, f: () => Promise<unknown>) => { try { await f(); } catch (e) { log.push(`${what}: ${(e as Error).message}`); } W.tick(30_000); await W.sync(); };
  // PINs on the other Macs (local)
  await step("drL pin on B", () => B.reg.setPin(B.P(ids.drL), "482613", "482613"));
  if (C) await step("drM pin on C", () => C.reg.setPin(C.P(ids.drM), "482614", "482614"));
  // people
  await step("add Vic on B", () => B.acc.addPerson(B.P(ids.drL), { name: "Vic Example", job: "Clerk", level: "View" }));
  const vic = A.d.records("person").find(p => p.name === "Vic Example")?.id ?? "";
  await step("Vic to Work on A", () => A.acc.setLevel(A.P(ids.danny), vic, "Work"));
  await step("Ben level Manage on B", () => B.acc.setLevel(B.P(ids.drL), ids.ben, "Manage"));
  await step("Ben back Work on A", () => A.acc.setLevel(A.P(ids.danny), ids.ben, "Work"));
  // stock
  if (C) await step("Anna dispense on C", () => C.inv.adjust(C.P(ids.anna), ids.gauze, "dispense", 2));
  await step("Anna move on A", () => A.inv.move(A.P(ids.anna), ids.gauze, ids.bag, 1));
  await step("drL restock on B", () => B.inv.adjust(B.P(ids.drL), ids.saline, "restock", 4));
  // controlled
  await step("drL take-out self on B (witness Anna)", () => B.reg.takeOut(B.P(ids.drL), { itemId: ids.morphine, lineId: ids.mLine, qty: 1, witness: ids.anna, reason: "case 1", how: "self", myPin: "482613" }));
  if (C) await step("Anna emergency on C (witness Ben)", () => C.reg.takeOut(C.P(ids.anna), { itemId: ids.morphine, lineId: ids.mLine, qty: 1, witness: ids.ben, reason: "case 2", how: "emergency" }));
  if (C) await step("drM approves on C", async () => { const row = C.reg.waitingAll()[0]; if (row) await C.reg.decide(C.P(ids.drM), (row as any).line.id, "approve", "", "482614"); });
  await step("Anna pin take-out on A, drM in room", () => A.reg.takeOut(A.P(ids.anna), { itemId: ids.morphine, lineId: ids.mLine, qty: 1, witness: ids.ben, reason: "case 3", how: "pin", doctor: ids.drM, pin: "482614" }));
  await step("drL receive on B", () => B.reg.receive(B.P(ids.drL), { itemId: ids.morphine, locationId: ids.store, qty: 10, witness: ids.anna, reason: "delivery", lot: "M-2", expiry: "2028-01-01", myPin: "482613" }));
  // ketamine import row: Head confirms as controlled on B
  await step("drL confirm Ketamine import on B", async () => { const w = B.reg.waitingImports()[0]; if (w) await B.reg.confirmImport(B.P(ids.drL), w.id, true, ids.anna, "482613"); });
  // counts and stock take
  if (C) await step("Anna counts on C", () => C.inv.saveCounts(C.P(ids.anna), { [ids.gauze]: 36, [ids.saline]: 16 }));
  await step("Ben counts on A (same base)", () => A.inv.saveCounts(A.P(ids.ben), { [ids.gauzeBag]: 4 }));
  await step("Danny freezes stock take on A", () => A.inv.freezeStockTake(A.P(ids.danny), "Stock take, November 2026"));
  await step("wrong password on B", () => B.acc.signIn(ids.drL, "nope"));
  // restore on B, accepted on A and C
  if (opts.restore) {
    const snap = B.bk.exportFile(B.P(ids.drL)).text;
    await step("Anna dispense on A after the backup", () => A.inv.adjust(A.P(ids.anna), ids.saline, "dispense", 1));
    await step("drL restores on B", async () => { const t = B.d.transport(); await B.d.setTransport(null); try { await B.bk.restore(B.P(ids.drL), snap, true); } finally { await B.d.setTransport(t, { all: true }); } });
    await step("Anna work on A while waiting", () => A.inv.adjust(A.P(ids.anna), ids.gauze, "dispense", 1));
    await step("Danny accepts on A", async () => { for (const h of A.d.waitingRestores()) await A.d.acceptRestore(A.P(ids.danny), h.save); });
    if (C) await step("Danny accepts on C", async () => { for (const h of C.d.waitingRestores()) await C.d.acceptRestore(C.P(ids.danny), h.save); });
  }
  await step("Anna dispense on A at the end", () => A.inv.adjust(A.P(ids.anna), ids.gauze, "dispense", 1));
  await W.sync(4); W.tick(30 * MIN); await W.sync(4);
  for (const m of all) for (const h of m.d.waitingRestores()) await m.d.acceptRestore(m.P(ids.danny), h.save);
  await W.sync(4);
  const out = {
    log,
    refused: all.map(m => [m.name, m.d.refused().map(r => `${r.recordType}/${r.op} by ${r.by}: ${r.why}`)]),
    waiting: all.map(m => [m.name, m.d.waitingRestores().length, (m.d as any).later]),
    same: all.map(m => tables(m.d) === tables(A.d)),
    reg: all.map(m => [m.name, regVsShelves(m)]),
    ids, A, B, C, W,
  };
  return out;
}

describe("review3 ordinary life", () => {
  for (const RESTORE of [false, true]) for (const [label, offs] of [["same clocks", [0, 0, 0]], ["±5 min", [0, 5 * MIN, -5 * MIN]], ["+9/-1 min", [-MIN, 9 * MIN, 0]], ["±10 min (pairwise 17)", [0, 8 * MIN, -9 * MIN]]] as const) {
    it(`3 Macs, ${label}${RESTORE ? " + restore" : ""}`, async () => {
      const r = await life(offs as unknown as number[], { restore: RESTORE });
      console.log(label, JSON.stringify({ log: r.log, refused: r.refused, waiting: r.waiting, same: r.same, reg: r.reg }, null, 1));
      expect(r.log).toEqual([]);
      for (const [, l] of r.refused) expect(l).toEqual([]);
      expect(r.same.every(Boolean)).toBe(true);
      for (const [, l] of r.reg) expect(l).toEqual([]);
      expect(r.A.reg.drugs().length).toBe(2);
    }, T);
  }
});

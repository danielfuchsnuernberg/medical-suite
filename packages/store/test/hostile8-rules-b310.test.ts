// review3: B310 (round 7) stops the B246 move at ANY change of a person made on the accepting Mac while the restore waited, even a
// harmless one (a job title). Work made after it, on a record the restore archives, is then refused after the acceptance.
import { describe, it, expect } from "vitest";
import { makeWorld, setUpTrial, join, tables, Door } from "./hostile8-rules-lib";

describe("review3 B310 regression: a person's job title changed while a restore waits", () => {
  for (const variant of ["no person change", "job title changed", "a person added"] as const) it(variant, async () => {
    const W = makeWorld();
    const A = await W.mac("a", 0);
    const ids = await setUpTrial(A);
    const B = await W.mac("b", 0);
    await A.d.sync(); await join(B, ids.drL, "drL-pass-123"); await W.sync();
    const snap = B.bk.exportFile(B.P(ids.drL)).text;                       // a backup on B
    W.tick(60_000);
    const splint = await A.inv.addItem(A.P(ids.anna), { name: "Splint (example)", unit: "pc", locationId: ids.store, qty: 10 }); await W.sync();
    const L = A.d.records("line").find(l => l.itemId === splint)!.id;
    const eve = (await A.acc.addPerson(A.P(ids.danny), { name: "Eve Nurse", job: "Nurse", level: "Work" })).id; await A.acc.setProfession(A.P(ids.danny), eve, "Nurse"); await W.sync();
    // B stops sharing, restores the backup (Splint made since: archived), shares again; A holds the restore
    const tB = B.d.transport(); await B.d.setTransport(null);
    W.tick(60_000); await B.bk.restore(B.P(ids.drL), snap, true);
    await B.d.setTransport(tB, { all: true }); await W.sync();
    expect(A.d.waitingRestores().length).toBe(1);
    // on A while it waits: (variant) then Anna dispenses 2 splints
    W.tick(60_000);
    if (variant === "job title changed") await A.acc.setDetails(A.P(ids.danny), ids.ben, { job: "Senior nurse" });
    if (variant === "a person added") await A.acc.addPerson(A.P(ids.danny), { name: "Cleo New", job: "Clerk", level: "View" });
    W.tick(60_000);
    await A.inv.adjust(A.P(eve), ids.gauze, "dispense", 2);
    W.tick(60_000);
    for (const h of A.d.waitingRestores()) await A.d.acceptRestore(A.P(ids.danny), h.save);
    await W.sync(4);
    const show = (d: Door) => d.refused().map(r => `${r.recordType}/${r.op} by ${r.by.slice(0, 4)}: ${r.why}`);
    console.log(variant, { A: show(A.d), B: show(B.d), same: tables(A.d) === tables(B.d), check: A.d.toCheckAfterLoss().map(x => x.why), eve: A.d.get("person", eve)!.state, L: A.d.get("line", L) && [A.d.get("line", L)!.state, A.d.get("line", L)!.qty] });
    expect(tables(A.d)).toBe(tables(B.d));
    expect(show(A.d)).toEqual([]);
  }, 120_000);
});

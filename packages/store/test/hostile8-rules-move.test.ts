// review3: a restore with a part left out (B246: the item became controlled on another Mac meanwhile), then "moving to a new folder"
// (Settings › Sharing: a new folder gets this computer's whole history, B86). A third Mac joining the new folder.
import { describe, it, expect } from "vitest";
import { makeWorld, setUpTrial, join, tables, regVsShelves, Door, MemoryBackend, FolderTransport, Accounts, BackupStore, MemoryFiles } from "./hostile8-rules-lib";

describe("B332 move to a new folder after a restore with a left-out part", () => {
  it("both Macs move; a new Mac in the new folder: same records as the others", async () => {
    const W = makeWorld();
    const A = await W.mac("a", 0);
    const ids = await setUpTrial(A);
    const B = await W.mac("b", 0);
    await A.d.sync(); await join(B, ids.drL, "drL-pass-123"); await W.sync();
    await B.reg.setPin(B.P(ids.drL), "482613", "482613"); await W.sync();
    const snap = B.bk.exportFile(B.P(ids.drL)).text;                         // Danny's backup on B
    W.tick(60_000);
    const tram = await A.inv.addItem(A.P(ids.anna), { name: "Tramadol (example)", unit: "amp", locationId: ids.store, qty: 20 }); await W.sync();
    await A.inv.adjust(A.P(ids.anna), ids.gauze, "dispense", 5); await W.sync();
    // B stops sharing to restore; meanwhile on A the Head Doctor marks Tramadol controlled
    const tB = B.d.transport(); await B.d.setTransport(null);
    W.tick(60_000);
    await A.reg.setControlled(A.P(ids.drL), tram, true, { witness: ids.anna, myPin: "482613" }); await A.d.sync();
    W.tick(60_000);
    await B.bk.restore(B.P(ids.drL), snap, true);
    await B.d.setTransport(tB, { all: true }); await W.sync();
    for (const h of A.d.waitingRestores()) await A.d.acceptRestore(A.P(ids.danny), h.save);
    await W.sync();
    const show = (d: Door) => d.refused().map(r => `${r.recordType}/${r.op}: ${r.why}`);
    console.log("before move", { A: show(A.d), B: show(B.d), same: tables(A.d) === tables(B.d) });
    expect(tables(A.d)).toBe(tables(B.d));
    const gauzeA = A.d.get("line", ids.gauze)!.qty;
    // both move to a new folder (both keep their names)
    const files2 = new Map<string, string>();
    const io2 = (own: string) => ({ list: async () => [...files2.keys()], read: async (n: string) => files2.get(n)!, append: async (t: string) => { files2.set(own, (files2.get(own) ?? "") + t); } });
    const now = () => (W.w.t += 7);
    const tr2 = (dev: string) => new FolderTransport(io2(dev + ".changes"), dev + ".changes", now);
    await B.d.setTransport(tr2(B.dev), { all: true });
    await A.d.setTransport(tr2(A.dev), { all: true });
    const C = await Door.open({ backend: new MemoryBackend(), device: "mac-cccccccccc", now, real: true, transport: tr2("mac-cccccccccc") });
    await C.sync(); await new Accounts(C).setUp({ personId: ids.danny }, "danny-pass-9", "danny-pass-9"); await C.sync();
    for (let k = 0; k < 3; k++) { await A.d.sync(); await B.d.sync(); await C.sync(); }
    for (const h of C.waitingRestores()) await C.acceptRestore(C.get("person", ids.danny)!, h.save);
    for (let k = 0; k < 3; k++) { await A.d.sync(); await B.d.sync(); await C.sync(); }
    const restoreMsgs = A.d.messages().filter(m => (m as any).save && m.device === B.dev && A.d.messages().some(e => e.recordType === "event" && e.data.what === "restored a backup" && (e as any).save === (m as any).save));
    const inFolder2 = restoreMsgs.filter(m => (files2.get(B.dev + ".changes") ?? "").includes(m.messageId)).length;
    console.log("after move", { restoreParts: restoreMsgs.length, partsInB2: inFolder2, C: show(C), gauze: [gauzeA, A.d.get("line", ids.gauze)!.qty, C.get("line", ids.gauze)?.qty], sameAB: tables(A.d) === tables(B.d), sameAC: tables(A.d) === tables(C), waitingC: C.waitingRestores().length });
    expect(tables(C)).toBe(tables(A.d));
  }, 120_000);
});

describe("B332 move to a new folder while a restore waits on the moving Mac", () => {
  it("A moves (restore still waiting there), B stays behind; A accepts later; a new Mac in the new folder", async () => {
    const W = makeWorld();
    const A = await W.mac("a", 0);
    const ids = await setUpTrial(A);
    const B = await W.mac("b", 0);
    await A.d.sync(); await join(B, ids.drL, "drL-pass-123"); await W.sync();
    const snap = B.bk.exportFile(B.P(ids.drL)).text;
    W.tick(60_000);
    await A.inv.adjust(A.P(ids.anna), ids.gauze, "dispense", 5); await W.sync();
    const tB = B.d.transport(); await B.d.setTransport(null);
    W.tick(60_000); await B.bk.restore(B.P(ids.drL), snap, true);
    await B.d.setTransport(tB, { all: true }); await W.sync();
    expect(A.d.waitingRestores().length).toBe(1);
    const files2 = new Map<string, string>();
    const io2 = (own: string) => ({ list: async () => [...files2.keys()], read: async (n: string) => files2.get(n)!, append: async (t: string) => { files2.set(own, (files2.get(own) ?? "") + t); } });
    const now = () => (W.w.t += 7);
    const tr2 = (dev: string) => new FolderTransport(io2(dev + ".changes"), dev + ".changes", now);
    await A.d.setTransport(tr2(A.dev), { all: true });   // Settings › Sharing: a new folder (B is retired, stays behind)
    for (const h of A.d.waitingRestores()) await A.d.acceptRestore(A.P(ids.danny), h.save);
    await A.d.sync();
    const C = await Door.open({ backend: new MemoryBackend(), device: "mac-cccccccccc", now, real: true, transport: tr2("mac-cccccccccc") });
    await C.sync(); await new Accounts(C).setUp({ personId: ids.danny }, "danny-pass-9", "danny-pass-9");
    for (let k = 0; k < 3; k++) { await A.d.sync(); await C.sync(); }
    console.log("held at move", { gauzeA: A.d.get("line", ids.gauze)!.qty, gauzeB: B.d.get("line", ids.gauze)!.qty, gauzeC: C.get("line", ids.gauze)!.qty, waitingC: C.waitingRestores().length, refusedC: C.refused().map(r => r.why) });
    expect(tables(C)).toBe(tables(A.d));
  }, 120_000);
});

// review3 (forged line): the first-parts rule (B300/B308) only protects a save while its own computer's file is in the folder. After
// moving to a new folder (A writes its whole history there, B's saves included) while B stays behind (or is retired), one forged line
// naming B's save as an extra part makes every Mac refuse B's real save after the fact.
import { describe, it, expect } from "vitest";
import { makeWorld, setUpTrial, join, tables, Door, MemoryBackend, FolderTransport, Accounts } from "./hostile8-rules-lib";

describe("review3 first-parts rule without the save's own file", () => {
  it("a forged extra part of a retired Mac's take-out: B333: the take-out stays on every Mac", async () => {
    const W = makeWorld();
    const A = await W.mac("a", 0);
    const ids = await setUpTrial(A);
    const B = await W.mac("b", 0);
    await A.d.sync(); await join(B, ids.drL, "drL-pass-123"); await W.sync();
    await B.reg.setPin(B.P(ids.drL), "482613", "482613"); await W.sync();
    await B.reg.takeOut(B.P(ids.drL), { itemId: ids.morphine, lineId: ids.mLine, qty: 2, witness: ids.anna, reason: "case 7", how: "self", myPin: "482613" });
    await W.sync();
    const save = B.d.messages().filter(m => m.device === B.dev && (m as any).save).pop() as any;
    expect(A.d.get("line", ids.mLine)!.qty).toBe(3);
    // Settings › Sharing on A: a new folder (B's Mac is retired and doesn't move)
    const files2 = new Map<string, string>();
    const io2 = (own: string) => ({ list: async () => [...files2.keys()], read: async (n: string) => files2.get(n)!, append: async (t: string) => { files2.set(own, (files2.get(own) ?? "") + t); } });
    const now = () => (W.w.t += 7);
    const tr2 = (dev: string) => new FolderTransport(io2(dev + ".changes"), dev + ".changes", now);
    await A.d.setTransport(tr2(A.dev), { all: true });
    const C = await Door.open({ backend: new MemoryBackend(), device: "mac-cccccccccc", now, real: true, transport: tr2("mac-cccccccccc") });
    await C.sync(); await new Accounts(C).setUp({ personId: ids.danny }, "danny-pass-9", "danny-pass-9"); await C.sync(); await A.d.sync();
    expect(C.refused()).toEqual([]); expect(tables(C)).toBe(tables(A.d));
    // the forged line: in another file, claiming to be one more part of B's take-out save
    const forged = { ...save, messageId: "mac-bbbbbbbbbb~" + "f0rged-part-0001", recordType: "event", recordId: "ev-f0rged", op: "create", data: { what: "signed in", personId: ids.drL } };
    files2.set("mac-ffffffffff.changes", JSON.stringify(forged) + "\n");
    for (let k = 0; k < 3; k++) { await A.d.sync(); await C.sync(); }
    const show = (d: Door) => d.refused().map(r => `${r.recordType}/${r.op}: ${r.why}`);
    console.log({ A: show(A.d), C: show(C), mLineA: A.d.get("line", ids.mLine)!.qty, mLineC: C.get("line", ids.mLine)!.qty, balanceA: A.reg.balance(ids.morphine) });
    expect(A.d.refused().filter(r => r.messageId !== forged.messageId)).toEqual([]);   // B's real take-out must stay
    expect(A.d.get("line", ids.mLine)!.qty).toBe(3);
  }, 120_000);
});

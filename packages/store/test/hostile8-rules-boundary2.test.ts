// review3 (forged line): B301's shared boundary rises to the newest Mac's first change. When a Mac joins later (normal), an old-form
// line dated between the first Mac's start and that join gets the old program's looser rules on every Mac: Management names a second
// Head Doctor without the handover (B179), a witness who isn't a doctor or nurse (B180) passes.
import { describe, it, expect } from "vitest";
import { makeWorld, setUpTrial, join, Door } from "./hostile8-rules-lib";

describe("review3 shared boundary raised by a later Mac", () => {
  for (const third of [false, true]) it(third ? "B330 a third Mac joined later: the forged old-form Head naming stays refused" : "control: two Macs: refused", async () => {
    const W = makeWorld();
    const A = await W.mac("a", 0);
    const ids = await setUpTrial(A);
    const B = await W.mac("b", 0);
    await A.d.sync(); await join(B, ids.drL, "drL-pass-123"); await W.sync();
    const tForged = W.w.t + 3600_000;   // an hour after both Macs started
    W.tick(2 * 24 * 3600_000);
    if (third) { const C = await W.mac("c", 0); await join(C, ids.danny, "danny-pass-9"); await W.sync(); }
    const forged = [
      { messageId: "0ldh0000-aaaa-4bbb-8ccc-000000000001", app: "MD", device: "this-computer", at: tForged, by: ids.danny, recordType: "person", recordId: ids.drM, op: "set", data: { headDoctor: true } },
    ];
    W.files.set("mac-ffffffffff.changes", forged.map(l => JSON.stringify(l)).join("\n") + "\n");
    await W.sync(3);
    const heads = (d: Door) => d.records("person").filter(p => p.headDoctor === true).map(p => String(p.name));
    console.log(third, { A: heads(A.d), B: heads(B.d), refA: A.d.refused().map(r => r.why) });
    expect(A.d.refused().map(r => r.messageId)).toContain(forged[0].messageId);
  }, 120_000);
});

describe("review3 shared boundary: a Mac joining later changes an earlier decision", () => {
  it("B330 the same old-form line: refused on A and B, and still refused once C joins", async () => {
    const W = makeWorld();
    const A = await W.mac("a", 0);
    const ids = await setUpTrial(A);
    const B = await W.mac("b", 0);
    await A.d.sync(); await join(B, ids.drL, "drL-pass-123"); await W.sync();
    const at = W.w.t + 3600_000;
    W.tick(2 * 3600_000);
    const X = { messageId: "0ldh0000-aaaa-4bbb-8ccc-000000000002", app: "MD", device: "this-computer", at, by: ids.danny, recordType: "person", recordId: ids.drM, op: "set", data: { headDoctor: true } };
    W.files.set("mac-ffffffffff.changes", JSON.stringify(X) + "\n");
    await W.sync(3);
    const before = A.d.refused().some(r => r.messageId === X.messageId);
    W.tick(24 * 3600_000);
    const C = await W.mac("c", 0); await join(C, ids.danny, "danny-pass-9"); await W.sync(3);
    const after = A.d.refused().some(r => r.messageId === X.messageId);
    console.log({ refusedBeforeCJoined: before, refusedAfter: after, headsA: A.d.records("person").filter(p => p.headDoctor === true).map(p => p.name) });
    expect(before).toBe(true);
    expect(after).toBe(true);
  }, 120_000);
});

// Hostile round 4, fixer "program": the shared-folder transport (B224). Invented data only.
import { describe, it, expect } from "vitest";
import { FolderTransport, type FolderIO } from "../src/folderTransport";

const ch = (id: string) => ({ messageId: id, recordType: "event", recordId: "e-" + id, op: "create", at: 1, by: "p1", app: "MD", data: { what: "x" } }) as any;
function folder(files: Record<string, string>) {
  const own = "mac-bbbbbbbbbb.changes";
  const io: FolderIO = {
    list: async () => Object.keys(files),
    read: async (n) => files[n],
    append: async (t) => { files[own] = (files[own] ?? "") + t; },
  };
  return { io, own, lines: () => (files[own] ?? "").split("\n").filter(Boolean).map(l => JSON.parse(l).messageId) };
}

describe("B224 a change already in this computer's own file is never written again", () => {
  it("first write after opening (nothing read yet): the file is read once, only the new change is written", async () => {
    const f = folder({ "mac-bbbbbbbbbb.changes": JSON.stringify(ch("a")) + "\n" + JSON.stringify(ch("b")) + "\n" });
    const t = new FolderTransport(f.io, f.own);
    const done = await t.push([ch("a"), ch("b"), ch("c")]);   // e.g. a backup put back on the recovery screen, all to the outbox
    expect(done.sort()).toEqual(["a", "b", "c"]);
    expect(f.lines()).toEqual(["a", "b", "c"]);
  });
  it("after a read, and across writes: each change once", async () => {
    const f = folder({ "mac-bbbbbbbbbb.changes": JSON.stringify(ch("a")) + "\n", "mac-aaaaaaaaaa.changes": JSON.stringify(ch("z")) + "\n" });
    const t = new FolderTransport(f.io, f.own);
    await t.pull();
    await t.push([ch("a"), ch("z"), ch("d")]);
    await t.push([ch("d"), ch("e")]);
    expect(f.lines()).toEqual(["a", "z", "d", "e"]);          // another computer's change is written into this file once (B86)
  });
  it("a new folder (no own file yet): everything is written", async () => {
    const f = folder({});
    const t = new FolderTransport(f.io, f.own);
    expect((await t.push([ch("a"), ch("b")])).sort()).toEqual(["a", "b"]);
    expect(f.lines()).toEqual(["a", "b"]);
  });
});

describe("B195 (transport part) a very long waiting list goes out without a spread of a big list into a call", () => {
  it("200,000 changes: every id done, each written once, in pieces under the write limit", async () => {
    const f = folder({});
    const writes: number[] = [];
    const io = { ...f.io, append: async (t: string) => { writes.push(t.length); await f.io.append(t); } };
    const t = new FolderTransport(io, f.own);
    const many = Array.from({ length: 200_000 }, (_, i) => ({ messageId: "m" + i, recordType: "event", recordId: "e", op: "create", at: 1, by: "p", data: {} }) as any);
    const done = await t.push(many);
    expect(done.length).toBe(200_000);
    expect(new Set(f.lines()).size).toBe(200_000);
    expect(Math.max(...writes)).toBeLessThanOrEqual(4_000_000);
    expect((await t.push(many.slice(0, 10))).length).toBe(10);   // already there: done, nothing written again
    expect(f.lines().length).toBe(200_000);
  });
});

// B127: one big change (a stock take of many long lot numbers) must never stop this computer's sharing for good.
// The folder here checks every write the way electron/main.cjs share:append does (≤ 1,000,000 characters per line,
// ≤ 50,000,000 per write); a refused write throws, exactly like the program.
import { describe, it, expect } from "vitest";
import { Door, MemoryBackend, FolderTransport, Accounts, InventoryStore } from "../src";
import { MAX_CHANGE_CHARS, MAX_WRITE_CHARS, tooBigToShare } from "../src/folderTransport";
import type { Change } from "@md/core";

let clock = Date.UTC(2026, 10, 28, 9, 0);
const now = () => (clock += 1000);

function strictFolder() {
  const files = new Map<string, string>(); const writes: number[] = [];
  const mainCheck = (text: string) => {
    if (typeof text !== "string" || text.length > 50_000_000 || !text.split("\n").filter(Boolean).every(l => { try { const c = JSON.parse(l); return typeof c.messageId === "string" && typeof c.recordType === "string" && typeof c.op === "string" && l.length <= 1_000_000; } catch { return false; } })) throw new Error("Not change messages.");
  };
  const io = (own: string) => ({
    list: async () => [...files.keys()],
    read: async (n: string) => files.get(n)!,
    append: async (t: string) => { mainCheck(t); writes.push(t.length); files.set(own, (files.get(own) ?? "") + t); },
  });
  return { files, writes, io };
}
const change = (i: number, chars: number): Change => ({ messageId: "m" + i, at: 1000 + i, by: "p1", app: "MD", recordType: "line", recordId: "l" + i, op: "set", data: { lot: "x".repeat(chars) } } as unknown as Change);

describe("B127 shared folder: written in pieces, a too-big change never blocks", () => {
  it("many big changes go in several writes, each under the limit; all arrive", async () => {
    const f = strictFolder();
    const t = new FolderTransport(f.io("mac-aaaaaaaaaa.changes"), "mac-aaaaaaaaaa.changes", now);
    const cs = Array.from({ length: 60 }, (_, i) => change(i, 900_000));            // 60 × 0.9 MB = 54 MB in all
    const ok = await t.push(cs);
    expect(ok).toEqual(cs.map(c => c.messageId));
    expect(f.writes.length).toBeGreaterThan(1);
    expect(Math.max(...f.writes)).toBeLessThanOrEqual(MAX_WRITE_CHARS);
    const back = await new FolderTransport(f.io("mac-bbbbbbbbbb.changes"), "mac-bbbbbbbbbb.changes", now).pull(0);
    expect(back.changes.map(c => c.messageId)).toEqual(cs.map(c => c.messageId));
  });
  it("one change over the limit is left out with a plain reason; the others still go", async () => {
    const f = strictFolder();
    const t = new FolderTransport(f.io("mac-aaaaaaaaaa.changes"), "mac-aaaaaaaaaa.changes", now);
    const big = change(2, MAX_CHANGE_CHARS + 10);
    const ok = await t.push([change(1, 10), big, change(3, 10)]);
    expect(ok).toEqual(["m1", "m3"]);
    expect(t.tooBig.map(b => b.messageId)).toEqual(["m2"]);
    expect(t.tooBig[0].why).toMatch(/^Too big to share: this one change is [\d,]+ characters; the shared folder takes at most 1,000,000 per change/);
    expect(tooBigToShare(big)).toBe(t.tooBig[0].why);
    expect(tooBigToShare(change(4, 10))).toBeNull();
  });
  it("a stock take over 1 MB: later changes from this Mac still reach the folder (sharing not stopped for good)", async () => {
    const f = strictFolder();
    const d = await Door.open({ backend: new MemoryBackend(), device: "mac-aaaaaaaaaa", now, real: true });
    const acc = new Accounts(d); const inv = new InventoryStore(d, { trial: true });
    const danny = (await acc.setUp({ name: "Danny Example", job: "Pilot", office: "Management" }, "danny-pass-123", "danny-pass-123")).id;
    const anna = (await acc.addPerson(d.get("person", danny)!, { name: "Anna Nurse", job: "Nurse", level: "Work" })).id;
    await acc.setProfession(d.get("person", danny)!, anna, "Nurse");
    const store = d.records("location").find(l => l.kind === "store")!.id;
    await d.setTransport(new FolderTransport(f.io("mac-aaaaaaaaaa.changes"), "mac-aaaaaaaaaa.changes", now), { all: true });
    const item = await inv.addItem(d.get("person", anna)!, { name: "Bandage (example)", locationId: store, qty: 1 });
    // B270 (hostile round 5): the rules refuse a lot over 200 characters, and the stores no longer save what the rules refuse, so
    // the big stock take is made of many lines with lots the rules allow (one save, to keep the test quick)
    await d.applyAll(Array.from({ length: 3000 }, (_, i) => ({ recordType: "line", op: "create" as const, data: { itemId: item, locationId: store, qty: 1, required: null, lot: "L" + i + "-" + "x".repeat(190), expiry: null }, by: anna })));
    await d.sync();
    let refusedWhenMade = "";
    try { await inv.freezeStockTake(d.get("person", danny)!, "Big take (example)"); } catch (e: any) { refusedWhenMade = String(e.message); }
    await d.sync();
    if (refusedWhenMade) expect(refusedWhenMade).toMatch(/too big|too long/i);                 // refused when made (door), or …
    else expect(d.status().server).toBe("online");                                             // … left out by the folder, sharing goes on
    const line = d.records("line").find(l => l.itemId === item)!;
    await inv.adjust(d.get("person", anna)!, line.id, "restock", 1);
    await d.sync(); await d.sync();
    expect(d.status().server).toBe("online");
    const inFolder = f.files.get("mac-aaaaaaaaaa.changes")!.trim().split("\n").map(l => JSON.parse(l));
    expect(inFolder.some(c => c.recordType === "line" && c.recordId === line.id && c.op !== "create")).toBe(true);   // the restock got there
    expect(d.status().waiting).toBeLessThanOrEqual(1);                                         // at most the one too-big change waits
  }, 60_000);
});

// Hostile round 3, B158 (transport part): the folder transport reads at most MAX_FILE_CHARS from one computer's file and
// MAX_SYNC_CHARS from all files together per sync; what it leaves unread is named (Settings › Sharing shows it).
import { describe, it, expect } from "vitest";
import { FolderTransport, MAX_FILE_CHARS, MAX_SYNC_CHARS, type FolderIO } from "../src/folderTransport";

const line = (i: number, dev: string) => JSON.stringify({ messageId: `${dev}-${i}`, recordType: "item", recordId: `i${i}`, op: "create", data: { name: "DEMO item" }, at: 1000 + i, by: "x", device: dev });
function io(files: Record<string, string | (() => string)>): FolderIO & { reads: string[] } {
  const reads: string[] = [];
  return { reads, list: async () => Object.keys(files), read: async (n) => { reads.push(n); const f = files[n]; return typeof f === "function" ? f() : f; }, append: async () => {} };
}

describe("B158 the folder transport caps what it reads", () => {
  it("limits are far above real use (a year of two Macs is a few MB)", () => {
    expect(MAX_FILE_CHARS).toBeGreaterThanOrEqual(50_000_000);
    expect(MAX_SYNC_CHARS).toBeGreaterThanOrEqual(4 * MAX_FILE_CHARS);
  });
  it("a file over the per-file limit is not read, is named, and the other files still are", async () => {
    const good = [line(1, "mac-bbbbbbbbbb"), line(2, "mac-bbbbbbbbbb")].join("\n") + "\n";
    const flood = "x".repeat(MAX_FILE_CHARS + 1);
    const t = new FolderTransport(io({ "mac-aaaaaaaaaa.changes": flood, "mac-bbbbbbbbbb.changes": good }), "mac-cccccccccc.changes");
    const got = await t.pull();
    expect(got.changes.map(c => c.messageId)).toEqual(["mac-bbbbbbbbbb-1", "mac-bbbbbbbbbb-2"]);
    expect(t.unread.map(u => u.file)).toEqual(["mac-aaaaaaaaaa.changes"]);
    expect(t.unread[0].why).toMatch(/not read/);
  });
  it("a file main.cjs refuses as too big is named with main's own words", async () => {
    const t = new FolderTransport({ list: async () => ["mac-aaaaaaaaaa.changes"], read: async () => { throw new Error("Error invoking remote method 'share:read': Error: Too big to read: mac-aaaaaaaaaa.changes is 178 MB; the most read in the shared folder is 64 MB."); }, append: async () => {} }, "mac-cccccccccc.changes");
    await t.pull();
    expect(t.unread).toEqual([{ file: "mac-aaaaaaaaaa.changes", why: "Too big to read: mac-aaaaaaaaaa.changes is 178 MB; the most read in the shared folder is 64 MB." }]);
  });
  it("all files together: once the per-sync total is reached the rest wait (named), nothing more is read", async () => {
    const big = "y".repeat(MAX_FILE_CHARS - 10);
    const files: Record<string, string> = {};
    const n = Math.ceil(MAX_SYNC_CHARS / big.length) + 2;
    for (let i = 0; i < n; i++) files[`mac-${String(i).padStart(10, "0")}.changes`] = big;
    const x = io(files);
    const t = new FolderTransport(x, "mac-ffffffffff.changes");
    await t.pull();
    const read = x.reads.length;
    expect(read).toBeLessThan(n);
    expect(read * big.length).toBeLessThanOrEqual(MAX_SYNC_CHARS + big.length);
    expect(t.unread.length).toBeGreaterThan(0);
    expect(new Set([...x.reads, ...t.unread.map(u => u.file)]).size).toBe(n);   // every file either read or named
    expect(t.unread.every(u => /in all/.test(u.why))).toBe(true);
  });
  it("ordinary use: nothing unread", async () => {
    const t = new FolderTransport(io({ "mac-aaaaaaaaaa.changes": line(1, "mac-aaaaaaaaaa") + "\n" }), "mac-cccccccccc.changes");
    await t.pull();
    expect(t.unread).toEqual([]);
  });
});

describe("B154 the folder transport names each change's source file for the door", () => {
  it("lastFrom follows the order of the changes; lastFiles holds the other computers' files with their newest time", async () => {
    const t = new FolderTransport(io({
      "mac-bbbbbbbbbb.changes": [line(1, "mac-bbbbbbbbbb"), line(5, "mac-bbbbbbbbbb")].join("\n") + "\n",
      "mac-aaaaaaaaaa.changes": line(2, "mac-aaaaaaaaaa") + "\nnot json\n",
      "mac-cccccccccc.changes": line(3, "mac-cccccccccc") + "\n",
    }), "mac-cccccccccc.changes");
    const got = await t.pull();
    expect(got.changes.map(c => c.messageId)).toEqual(["mac-aaaaaaaaaa-2", "mac-bbbbbbbbbb-1", "mac-bbbbbbbbbb-5", "mac-cccccccccc-3"]);
    expect(t.lastFrom).toEqual(["mac-aaaaaaaaaa.changes", "mac-bbbbbbbbbb.changes", "mac-bbbbbbbbbb.changes", "mac-cccccccccc.changes"]);
    expect([...t.lastFiles]).toEqual([["mac-aaaaaaaaaa.changes", 1002], ["mac-bbbbbbbbbb.changes", 1005]]);
  });
  it("a file left unread adds nothing to lastFrom", async () => {
    const t = new FolderTransport(io({ "mac-aaaaaaaaaa.changes": "x".repeat(MAX_FILE_CHARS + 1), "mac-bbbbbbbbbb.changes": line(1, "mac-bbbbbbbbbb") + "\n" }), "mac-cccccccccc.changes");
    const got = await t.pull();
    expect(t.lastFrom.length).toBe(got.changes.length);
    expect(t.lastFrom).toEqual(["mac-bbbbbbbbbb.changes"]);
  });
});

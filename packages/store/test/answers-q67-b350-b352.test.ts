// Q67 = A (B217): "No" to a restore keeps the computers visibly apart; B350: an iCloud placeholder counts as present; B352: the carry
// note is written once per computer. Invented names only.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { twoMacs, folder, now } from "./hostile2Helpers";
import { Door, MemoryBackend, BackupStore, MemoryFiles, FolderTransport } from "../src";
import { isCarryNote } from "../src/incoming";

const T = 60_000;
const sync = async (...ds: Door[]) => { for (let i = 0; i < 3; i++) for (const d of ds) await d.sync(); };

async function refusedRestore() {
  const env = await twoMacs();
  const { A, B, f } = env;
  const cat = String(await A.set.add(A.P(A.danny), "category", "Temp list"));
  await sync(A.d, B);
  const bs = new BackupStore(A.d, new MemoryFiles());
  const text = bs.exportFile(A.P(A.danny)).text;
  await A.set.delete(A.P(A.danny), "category", cat); await sync(A.d, B);
  await A.d.setTransport(null);
  await bs.restore(A.P(A.danny), text, true);
  await A.d.setTransport(f.transport("mac-aaaaaaaaaa"), { all: true }); await B.sync();
  const save = B.waitingRestores()[0].save;
  await B.refuseRestore(B.get("person", A.drL)!, save);
  await sync(A.d, B);
  return { ...env, cat, save, bs };
}

describe("Q67 = A: Dr L. says No to Danny's restore: the computers are apart, visibly", () => {
  it("both Macs say who refused whose restore; a new computer can't join and says why", async () => {
    const { A, B, f } = await refusedRestore();
    const b = B.apartBecause()!, a = A.d.apartBecause()!;
    expect(b).toMatchObject({ by: A.drL, restoreOf: A.danny, here: "refused" });
    expect(a).toMatchObject({ by: A.drL, restoreOf: A.danny, here: "restored" });
    expect(a.text).toMatch(/^Dr L\. Example refused Danny Example's restore of \d+ \w+ \d{4} — the computers are apart\. Settled when Dr L\. Example takes it over \(Settings › Sharing\) or Danny Example restores today's backup\.$/);
    const C = await Door.open({ backend: new MemoryBackend(), device: "mac-cccccccccc", now, real: true });
    expect(await C.folderProblem(f.transport("mac-cccccccccc"))).toMatch(/^This computer can't join yet\. Dr L\. Example refused/);
  }, T);
  it("settled when the refusing Mac takes the restore over later (Settings): the note goes on both, a new computer may join", async () => {
    const { A, B, f, cat, save } = await refusedRestore();
    expect(B.refusedRestores().map(r => r.save)).toEqual([save]);
    await B.acceptRestore(B.get("person", A.drL)!, save);
    await sync(A.d, B);
    expect(B.get("category", cat)?.state).toBe("Active");
    expect(B.apartBecause()).toBeNull(); expect(A.d.apartBecause()).toBeNull();
    const C = await Door.open({ backend: new MemoryBackend(), device: "mac-cccccccccc", now, real: true });
    expect(await C.folderProblem(f.transport("mac-cccccccccc"))).toBeNull();
  }, T);
  it("settled when the restoring Mac restores today's backup (a later restore)", async () => {
    const { A, B, f, bs } = await refusedRestore();
    const today = bs.exportFile(A.P(A.danny)).text;
    await A.d.setTransport(null);
    await bs.restore(A.P(A.danny), today, true);
    await A.d.setTransport(f.transport("mac-aaaaaaaaaa"), { all: true });
    await sync(A.d, B);
    expect(A.d.apartBecause()).toBeNull(); expect(B.apartBecause()).toBeNull();
  }, T);
});

describe("B350: a file iCloud keeps in the cloud (only its placeholder here) counts as present", () => {
  it("listed but still downloading: named in unread, never copied as a missing computer's history; own file downloading: nothing written into it", async () => {
    const { A, B, f } = await twoMacs();
    await sync(A.d, B);
    const own = f.files.get("mac-aaaaaaaaaa.changes")!.split("\n").length;
    // B's file is cloud-only for now (main.cjs lists it under its own name; reading it says it is still being downloaded)
    const io = (name: string, cloud: Set<string>) => ({ list: async () => [...f.files.keys()], read: async (n: string) => { if (cloud.has(n)) throw new Error(`${n} is still being downloaded from iCloud.`); return f.files.get(n)!; },
      append: async (t: string) => { f.files.set(name, (f.files.get(name) ?? "") + t); } });
    const tA = new FolderTransport(io("mac-aaaaaaaaaa.changes", new Set(["mac-bbbbbbbbbb.changes"])), "mac-aaaaaaaaaa.changes", now);
    await A.d.setTransport(tA); await A.d.sync(); await A.d.sync();
    expect(tA.unread).toEqual([{ file: "mac-bbbbbbbbbb.changes", why: "still being downloaded from iCloud: read at a later sync" }]);
    expect(A.d.missingFiles()).toEqual([]);
    expect(f.files.get("mac-aaaaaaaaaa.changes")!.split("\n").length).toBe(own);   // B's history not copied into A's file
    // A's own file cloud-only: a new change waits (nothing appended next to the placeholder), and goes once it is back
    const cloud = new Set(["mac-aaaaaaaaaa.changes"]);
    const tA2 = new FolderTransport(io("mac-aaaaaaaaaa.changes", cloud), "mac-aaaaaaaaaa.changes", now);
    await A.d.setTransport(tA2);
    await A.set.add(A.P(A.danny), "category", "Waits for the file"); await A.d.sync();
    expect(f.files.get("mac-aaaaaaaaaa.changes")!.split("\n").length).toBe(own);
    expect(A.d.status().waiting).toBeGreaterThan(0);
    cloud.clear(); await A.d.sync();
    expect(f.files.get("mac-aaaaaaaaaa.changes")).toContain("Waits for the file");
    expect(A.d.status().waiting).toBe(0);
    void folder;
  }, T);
});

describe("B352: the carry note is written once per computer, also after it got its shared name", () => {
  it("opened as 'this-computer' (before sharing), then under its own name: one note", async () => {
    const j = JSON.parse(readFileSync(new URL("./hostile5-v143.json", import.meta.url), "utf8"));
    const be = new MemoryBackend(); for (const c of j.messages) be.changes.set(c.messageId, structuredClone(c));
    let t = Math.max(...j.messages.map((c: { at: number }) => c.at)) + 60_000;
    const carriedAt = t - 1000;
    const first = await Door.open({ backend: be, device: "this-computer", now: () => (t += 7), real: true, carriedAt });
    expect(first.messages().filter(c => isCarryNote(c)).length).toBe(1);
    const again = await Door.open({ backend: be, device: "mac-0123456789", now: () => (t += 7), real: true, carriedAt });
    expect(again.messages().filter(c => isCarryNote(c)).length).toBe(1);
  }, T);
});

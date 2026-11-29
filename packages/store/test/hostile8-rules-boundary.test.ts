// review3 (forged line): B301's shared boundary (the latest first change of this format of any computer) can be LOWERED by one kept
// forged line under the latest Mac's name; each Mac then falls back to its OWN boundary, which differ: the Macs judge the same old line
// differently again (what B301 fixed).
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { Door, MemoryBackend, FolderTransport, Accounts } from "../src";
import { tables } from "./hostile8-rules-lib";

const v143 = () => JSON.parse(readFileSync(new URL("./hostile5-v143.json", import.meta.url), "utf8"));

describe("review3 shared boundary lowered by a forged line", () => {
  for (const forge of [false, true]) it(forge ? "B331 with the forged line: the Macs still agree" : "control: Macs agree", async () => {
    const j = v143(); const I = j.ids;
    const lastOld = Math.max(...j.messages.map((c: any) => c.at));
    const w = { t: lastOld + 3 * 24 * 3600_000 };
    const files = new Map<string, string>();
    const io = (own: string) => ({ list: async () => [...files.keys()], read: async (n: string) => files.get(n)!, append: async (t: string) => { files.set(own, (files.get(own) ?? "") + t); } });
    const now = () => (w.t += 7);
    const tr = (dev: string) => new FolderTransport(io(dev + ".changes"), dev + ".changes", now);
    const bA = new MemoryBackend(); for (const c of j.messages) bA.changes.set(c.messageId, structuredClone(c));
    const tA = w.t;
    const A = await Door.open({ backend: bA, device: "mac-aaaaaaaaaa", now, real: true, legacyBefore: tA });
    await A.setTransport(tr("mac-aaaaaaaaaa"), { all: true });
    await new Accounts(A).setUp({ personId: I.mara }, "mara-pass-123", "mara-pass-123"); await A.sync();
    // the old program opened again on another computer meanwhile and carried over later (or: an old-form line in the window)
    w.t += 3600_000;
    const X = { messageId: "0ldx0000-aaaa-4bbb-8ccc-000000000001", app: "MD", device: "this-computer", at: w.t, by: I.mara, recordType: "person", recordId: I.mara, op: "set", data: { profession: "Doctor" } };
    w.t += 3600_000;
    // Mac C joins a day later
    w.t += 24 * 3600_000;
    const C = await Door.open({ backend: new MemoryBackend(), device: "mac-cccccccccc", now, real: true, transport: tr("mac-cccccccccc") });
    await C.sync(); await new Accounts(C).setUp({ personId: I.mara }, "mara-pass-456", "mara-pass-456"); await C.sync(); await A.sync();
    const lines: unknown[] = [X];
    if (forge) lines.push({ messageId: "mac-cccccccccc~f0rged-first", app: "MD", device: "mac-cccccccccc", format: 1, seen: {}, at: tA - 60_000, by: I.mara, recordType: "event", recordId: "ev-f0rged", op: "create", data: { what: "PIN being set", personId: I.mara } });
    files.set("mac-ffffffffff.changes", lines.map(l => JSON.stringify(l)).join("\n") + "\n");
    for (let k = 0; k < 3; k++) { await A.sync(); await C.sync(); }
    console.log(forge, { profA: A.get("person", I.mara)!.profession, profC: C.get("person", I.mara)!.profession, refA: A.refused().map(r => r.messageId.slice(0, 14) + ": " + r.why), refC: C.refused().map(r => r.messageId.slice(0, 14) + ": " + r.why) });
    expect(A.get("person", I.mara)!.profession).toBe(C.get("person", I.mara)!.profession);
    expect(tables(A)).toBe(tables(C));
  }, 120_000);
});

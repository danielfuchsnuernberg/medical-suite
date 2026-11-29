// Hostile round 6, fixer "rules": B276. A sync killed at every write: a change that arrived late keeps its "entered late" time, and a
// change claiming this Mac's name stays named. (After the attacker "crash"'s store test, scratchpad hunt6/crash.) Invented names only.
import { describe, it, expect } from "vitest";
import { twoMacs, now, clock, setClock, Door, MemoryBackend } from "./hostile2Helpers";
import type { Change } from "@md/core";

class Crash extends Error {}
/** A backend that dies at its K-th write after being armed (that write does not happen: one transaction, all or nothing). */
class CrashBackend extends MemoryBackend {
  n = 0; at = Infinity; dead = false;
  private gate() { if (this.dead) throw new Crash("dead"); if (++this.n >= this.at) { this.dead = true; throw new Crash("killed"); } }
  async commit(c: Change[], o: { toOutbox: boolean }) { this.gate(); return super.commit(c, o); }
  async commitWithMeta(c: Change[], o: { toOutbox: boolean; waiting?: string[] }, m: Record<string, unknown>) { this.gate(); return super.commitWithMeta(c, o, m); }
  async ackOutbox(ids: string[]) { this.gate(); return super.ackOutbox(ids); }
  async setMeta(e: Record<string, unknown>) { this.gate(); return super.setMeta(e); }
  async rewrite(c: Change[]) { this.gate(); return super.rewrite(c); }
  async replace(c: Change[], o?: { toOutbox?: boolean }) { this.gate(); return super.replace(c, o); }
}
const copy = <B extends MemoryBackend>(from: MemoryBackend, to: B): B => { to.changes = new Map([...from.changes].map(([k, v]) => [k, structuredClone(v)])); to.outbox = new Set(from.outbox); to.meta = structuredClone(from.meta); return to; };

describe("B276 arrival notes are never lost by a crash during a sync", () => {
  it("killed at each write of the sync: the late register-side note keeps its arrival time and the same-name change stays named", async () => {
    const { A, B, f } = await twoMacs();
    await A.d.sync();
    const base = copy((A.d as any).o.backend as MemoryBackend, new MemoryBackend());
    const lastA = Math.max(...A.d.messages().filter(c => c.device === "mac-aaaaaaaaaa").map(c => c.at));
    // on Mac B: a note made now, read by A only an hour later (late); and a line in another file claiming Mac A's name
    const late = await B.apply({ recordType: "event", op: "create", data: { what: "signed in", personId: A.drL }, by: A.drL });
    await B.sync();
    f.forge([{ messageId: "mac-aaaaaaaaaa~clone1", at: lastA - 1, by: A.drL, app: "MD", recordType: "event", recordId: "ev-clone1", op: "create", data: { what: "signed in", personId: A.drL }, device: "mac-aaaaaaaaaa", seen: {}, format: 1 }]);
    setClock(clock + 3_600_000);
    const open = (b: MemoryBackend) => Door.open({ backend: b, device: "mac-aaaaaaaaaa", now, real: true, transport: f.transport("mac-aaaaaaaaaa") });
    // the writes one sync makes
    const ref = copy(base, new CrashBackend()); const r = await open(ref); const n0 = ref.n; await r.sync(); const writes = ref.n - n0;
    expect(r.arrivedAt(late.messageId)).toBeGreaterThan(late.at + 10 * 60_000);
    expect(r.sameNameChanges()).toBe(1);
    expect(writes).toBeGreaterThanOrEqual(2);
    const bad: string[] = [];
    for (let k = 1; k <= writes; k++) {
      const b = copy(base, new CrashBackend()); const d = await open(b); b.at = b.n + k;
      await d.sync();   // dies at write k (sync goes offline)
      const again = await open(copy(b, new MemoryBackend())); await again.sync();
      if (again.messages().some(c => c.messageId === late.messageId) && !(Number(again.arrivedAt(late.messageId)) > late.at + 10 * 60_000)) bad.push(`K=${k}: the late note lost its arrival time`);
      if (again.sameNameChanges() !== 1) bad.push(`K=${k}: the change claiming this Mac is no longer named (${again.sameNameChanges()})`);
    }
    expect(bad).toEqual([]);
  }, 120_000);
  it("(B283, asked by the people fixer) a change of this Mac dated after its clock keeps the time it was really stored here", async () => {
    const { A } = await twoMacs();
    const ahead = clock + 3_600_000;
    // a record changed with a time an hour ahead (as from a computer whose clock was ahead): this Mac's next change rests on it (B247)
    await A.d.apply({ recordType: "person", recordId: A.anna, op: "set", data: { job: "Nurse (ahead)" }, by: A.danny });
    (A.d as any).stamps.set(A.anna, ahead);
    const before = now();
    const c = await A.d.apply({ recordType: "person", recordId: A.anna, op: "set", data: { job: "Nurse" }, by: A.danny });
    expect(c.at).toBeGreaterThan(ahead);
    expect(Number(A.d.arrivedAt(c.messageId))).toBeLessThan(ahead);
    expect(Number(A.d.arrivedAt(c.messageId))).toBeGreaterThanOrEqual(before);
    const again = await Door.open({ backend: (A.d as any).o.backend, device: "mac-aaaaaaaaaa", now, real: true });   // kept on disk
    expect(again.arrivedAt(c.messageId)).toBe(A.d.arrivedAt(c.messageId));
  });
});

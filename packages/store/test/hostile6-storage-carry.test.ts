// Hostile round 6, fixer "program": B274 (the carry-over from an older version killed at every write), B276 (the backend's
// one-transaction writes). The store is killed at every write point: each backend call is all or nothing (as an IndexedDB
// transaction is); the "program" then starts again from what was stored, as often as it takes. main.cjs's own rule for the
// carried mark (electron/carry-check.cjs) is used, unchanged. Invented names only.
import { describe, it, expect } from "vitest";
import { createRequire } from "node:module";
import { MemoryBackend, type Backend, type Loaded } from "../src";
import type { Change } from "@md/core";
// @ts-expect-error: plain JavaScript screen module (apps/desktop), no types
import { carryIn } from "../../../apps/desktop/src/state/useDoor.js";

const require = createRequire(import.meta.url);
const { oldCounts, carryOk } = require("../../../apps/desktop/electron/carry-check.cjs");

const AT = Date.UTC(2026, 5, 1);
const person = (id: string, name: string, level: string, job: string, by: string): Change => ({ messageId: "old-" + id, at: AT + Number(id.replace(/\D/g, "")), by, app: "MD", recordType: "person", recordId: id, op: "create", data: { name, job, level, office: "Clinic" }, device: "this-computer" } as unknown as Change);
const note = (i: number): Change => ({ messageId: "old-e" + i, at: AT + 1000 + i, by: "p1", app: "MD", recordType: "event", recordId: "e" + i, op: "create", data: { what: "note", text: "carried note " + i }, device: "this-computer" } as unknown as Change);
const cred = { salt: "00112233445566778899aabbccddeeff", hash: "ab".repeat(32), iterations: 600000, mustChange: false, setAt: AT, setBy: "p1" };

/** the older store as main.cjs hands it over (carry.js reads it that way) */
function oldStore(n = 30) {
  const changes = [person("p1", "Mara Example", "Manage", "", "setup"), person("p2", "Kai Testdoc", "Work", "Doctor", "p1")];
  for (let i = 0; i < n; i++) changes.push(note(i));
  const outbox = changes.slice(2).map(c => c.messageId);
  const meta: Record<string, unknown> = { schemaVersion: 2, seeded: true, "local:cred:p1": cred, "local:pin:p2": { ...cred, setBy: "p2" }, "local:stay": "p1" };
  return { changes, outbox, metaKeys: Object.keys(meta), metaVals: Object.values(meta), meta };
}

/** what survives on disk: one MemoryBackend; the program on top of it dies at write number `killAt` (that write is not stored) */
class CrashBackend implements Backend {
  writes = 0; dead = false;
  constructor(public disk: MemoryBackend, public killAt = Infinity) {}
  private async w<T>(f: () => Promise<T>): Promise<T> {
    if (this.dead || this.writes++ >= this.killAt) { this.dead = true; throw new Error("killed"); }
    return f();
  }
  load(): Promise<Loaded> { return this.disk.load(); }
  commit(c: Change[], o: { toOutbox: boolean }) { return this.w(() => this.disk.commit(c, o)); }
  ackOutbox(ids: string[]) { return this.w(() => this.disk.ackOutbox(ids)); }
  setMeta(e: Record<string, unknown>) { return this.w(() => this.disk.setMeta(e)); }
  rewrite(c: Change[]) { return this.w(() => this.disk.rewrite(c)); }
  replace(c: Change[], o?: { toOutbox?: boolean }) { return this.w(() => this.disk.replace(c, o)); }
  commitWithMeta(c: Change[], o: { toOutbox: boolean; waiting?: string[] }, m: Record<string, unknown>) { return this.w(() => this.disk.commitWithMeta(c, o, m)); }
  replaceAll(c: Change[], o: { outbox: string[]; meta: Record<string, unknown> }) { return this.w(() => this.disk.replaceAll(c, o)); }
}

/** main.cjs's side: the carried mark (kept on "disk" across restarts), the mode, and carry:done with the real rule */
function mainSide(old: ReturnType<typeof oldStore>, start: { mark?: boolean; mode?: string } = {}) {
  const s = { mark: !!start.mark, kind: "", mode: start.mode ?? "first", dead: false };
  const carry = {
    async get() { if (s.mark) return { state: "none" }; return { state: "ready", mode: s.mode, data: old, counts: oldCounts(old) }; },
    async done(r: any) {
      if (s.dead) throw new Error("killed");
      if (r && r.declined) { s.mark = true; return { ok: true }; }
      if (!carryOk(r, oldCounts(old), s.mode)) return { ok: false };
      s.mark = true; s.kind = r.kind; return { ok: true };
    },
  };
  return { s, carry };
}

const complete = async (disk: MemoryBackend, old: ReturnType<typeof oldStore>) => {
  const l = await disk.load(); const ids = new Set(l.changes.map(c => c.messageId)), out = new Set(l.outbox);
  return {
    changes: old.changes.every(c => ids.has(c.messageId)),
    outbox: old.outbox.every(id => out.has(id)),
    meta: Object.entries(old.meta).every(([k, v]) => JSON.stringify(l.meta[k]) === JSON.stringify(v)),
  };
};
const whole = (c: { changes: boolean; outbox: boolean; meta: boolean }) => c.changes && c.outbox && c.meta;

/** start the program (carryIn) until it goes on (null) with no kill; at most `n` starts */
async function startUntilDone(disk: MemoryBackend, side: ReturnType<typeof mainSide>, n = 4) {
  let r: any = null;
  for (let i = 0; i < n; i++) { r = await carryIn(new CrashBackend(disk), side.carry); if (!r) return r; if (r.offer) { const no = await r.offer.accept(); if (!no) continue; } }
  return r;
}

describe("B274 carry-over from the older version killed at every write", () => {
  it("into an empty store: whatever the moment, the mark is never written over an incomplete store, and the next start completes it", async () => {
    const old = oldStore();
    const kills: string[] = [];
    for (let K = 0; K < 8; K++) {
      const disk = new MemoryBackend(); const side = mainSide(old);
      const run = new CrashBackend(disk, K);
      await carryIn(run, side.carry).catch(() => "killed");
      const c1 = await complete(disk, old);
      if (side.s.mark) expect(whole(c1), `kill at write ${K}: marked as carried, but ${JSON.stringify(c1)}`).toBe(true);
      // the next start(s), no kill
      const r = await startUntilDone(disk, side);
      expect(r, `kill at write ${K}: the next start goes on`).toBe(null);
      const c2 = await complete(disk, old);
      expect(c2, `kill at write ${K}`).toEqual({ changes: true, outbox: true, meta: true });
      expect(side.s.mark).toBe(true);
      kills.push(`${K}:${run.dead ? "killed" : "ran through"}`);
    }
    // at least the one write of the carry was killed (and later ones ran through)
    expect(kills[0]).toBe("0:killed");
    expect(kills.some(k => k.endsWith("ran through"))).toBe(true);
  });

  it("killed in carry:done (after the store was written, before the mark): the next start marks it, complete", async () => {
    const old = oldStore();
    const disk = new MemoryBackend(); const side = mainSide(old);
    side.s.dead = true;
    await carryIn(new CrashBackend(disk), side.carry).catch(() => "killed");
    expect(side.s.mark).toBe(false);
    side.s.dead = false;
    expect(await startUntilDone(disk, side)).toBe(null);
    expect(await complete(disk, old)).toEqual({ changes: true, outbox: true, meta: true });
    expect(side.s.mark).toBe(true);
  });

  it("a store an interrupted earlier version left with the messages only (no waiting marks, no passwords, no PINs): carried again, never marked short", async () => {
    const old = oldStore();
    const disk = new MemoryBackend();
    await disk.replace(old.changes, { toOutbox: false });              // what the three-write carry left after a kill
    const side = mainSide(old);
    const r = await carryIn(new CrashBackend(disk), side.carry);
    expect(r).toBe(null);
    expect(await complete(disk, old)).toEqual({ changes: true, outbox: true, meta: true });
    expect(side.s.mark).toBe(true);
    expect(side.s.kind).toBe("fill");
  });

  it("the same left half-done (messages and waiting marks, no passwords) and killed again while carrying the rest: completed on the start after", async () => {
    const old = oldStore();
    const disk = new MemoryBackend();
    await disk.replace(old.changes, { toOutbox: false }); await disk.commit(old.changes.slice(2), { toOutbox: true });
    const side = mainSide(old);
    await carryIn(new CrashBackend(disk, 0), side.carry).catch(() => "killed");
    expect(side.s.mark).toBe(false);
    expect(await startUntilDone(disk, side)).toBe(null);
    expect(await complete(disk, old)).toEqual({ changes: true, outbox: true, meta: true });
  });

  it("repair (the folder copy of earlier versions; this store was in use): only the passwords and PINs it lacks are taken, its own values stay", async () => {
    const old = oldStore();
    const disk = new MemoryBackend();
    await disk.replace(old.changes, { toOutbox: false });
    await disk.setMeta({ schemaVersion: 3, "local:cred:p1": { ...cred, hash: "cd".repeat(32) }, "local:stay": null });   // this store's own
    const side = mainSide(old, { mode: "repair" });
    expect(await carryIn(new CrashBackend(disk), side.carry)).toBe(null);
    const l = await disk.load();
    expect((l.meta["local:cred:p1"] as any).hash).toBe("cd".repeat(32));   // its own password kept
    expect(l.meta["local:pin:p2"]).toEqual({ ...cred, setBy: "p2" });     // the PIN it lacked
    expect(l.meta["local:stay"]).toBe(null);                                // its own "signed out"
    expect(l.meta.schemaVersion).toBe(3);
    expect(old.outbox.every(id => l.outbox.includes(id))).toBe(true);
    expect(side.s.mark).toBe(true);
  });

  it("B240 newer changes of an older version opened again (merge), killed at every write: all or nothing, completed at the next start", async () => {
    const base = oldStore(10);
    for (let K = 0; K < 3; K++) {
      const disk = new MemoryBackend();
      await disk.replaceAll(base.changes, { outbox: [], meta: base.meta });        // carried before, everything sent since
      const old = oldStore(14);                                                    // the older version made 4 more, waiting
      const side = mainSide(old, { mode: "check" });
      const r = await carryIn(new CrashBackend(disk, K), side.carry);
      expect(r && r.offer && r.offer.missing).toBe(4);
      await r.offer.accept().catch(() => "killed");
      const l = await disk.load(); const newIds = old.changes.slice(-4).map(c => c.messageId);
      const there = newIds.filter(id => l.changes.some(c => c.messageId === id)).length, waiting = newIds.filter(id => l.outbox.includes(id)).length;
      expect([0, 4]).toContain(there); expect(waiting).toBe(there);               // never the messages without their waiting marks
      if (there === 0) { const again = await carryIn(new CrashBackend(disk), side.carry); expect(await again.offer.accept()).toBe(null); }
      const l2 = await disk.load();
      expect(newIds.every(id => l2.changes.some(c => c.messageId === id) && l2.outbox.includes(id))).toBe(true);
      expect(side.s.mark).toBe(true);
    }
  });

  it("main's rule: messages alone never earn the mark (only B240's merge), waiting marks and values must match too", () => {
    const old = oldStore(); const want = oldCounts(old);
    expect(carryOk({ kind: "merge", changes: want.changes }, want, "first")).toBe(false);
    expect(carryOk({ kind: "merge", changes: want.changes }, want, "repair")).toBe(false);
    expect(carryOk({ kind: "merge", changes: want.changes }, want, "check")).toBe(true);
    expect(carryOk({ kind: "all", changes: want.changes, outbox: want.outbox, meta: want.meta - 1 }, want, "first")).toBe(false);
    expect(carryOk({ kind: "all", changes: want.changes, outbox: want.outbox - 1, meta: want.meta }, want, "first")).toBe(false);
    expect(carryOk({ kind: "fill", changes: want.changes, outbox: want.outbox, meta: want.meta }, want, "first")).toBe(true);
  });
});

describe("B276 the backend writes messages, waiting marks and values in one go", () => {
  it("commitWithMeta: all or nothing; replaceAll: everything replaced", async () => {
    const b = new MemoryBackend();
    await b.commit([note(1)], { toOutbox: false });
    b.failNext = 1;
    await expect(b.commitWithMeta([note(2)], { toOutbox: false, waiting: ["old-e1"] }, { arrived: { "old-e2": 5 } })).rejects.toThrow();
    let l = await b.load();
    expect([l.changes.length, l.outbox.length, l.meta.arrived]).toEqual([1, 0, undefined]);
    await b.commitWithMeta([note(2)], { toOutbox: false, waiting: ["old-e1"] }, { arrived: { "old-e2": 5 } });
    l = await b.load();
    expect([l.changes.length, l.outbox, l.meta.arrived]).toEqual([2, ["old-e1"], { "old-e2": 5 }]);
    await b.replaceAll([note(3)], { outbox: ["old-e3"], meta: { "local:pin:p2": "x" } });
    l = await b.load();
    expect([l.changes.map(c => c.messageId), l.outbox, l.meta]).toEqual([["old-e3"], ["old-e3"], { "local:pin:p2": "x" }]);
  });
});

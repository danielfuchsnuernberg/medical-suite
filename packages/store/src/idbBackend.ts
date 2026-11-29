// The backend on a real computer: IndexedDB, through idb (8.0.4). One database per program.
import { openDB, type IDBPDatabase, type IDBPTransaction } from "idb";
import type { Change } from "@md/core";
import type { Backend, Loaded } from "./backend";

// B272/B273: every write is flushed to disk before it counts as saved (Chromium's default "relaxed" durability can lose the
// last writes when the program is closed or the computer stops right after a save: a sign-out, a register line).
const STRICT = { durability: "strict" } as const;
type Stores = "changes" | "outbox" | "meta";

/** B275: what this computer said when a write could not be stored (the disk is full, or it can't be written). */
export class StorageFailed extends Error {}

export class IdbBackend implements Backend {
  private dbp: Promise<IDBPDatabase>;
  failNext = 0; // test hook (only reachable in test mode)
  /** B275: once a write has failed, Chromium closes the database; nothing more is written in this session (and the screens
   *  must not reload: a store opened again in the same session after a failed write can come back empty at the next start).
   *  Set by the first real write failure. */
  failed: string | null = null;
  /** B275: called once, at the first real write failure (the screens show the plain "disk full" message, main.cjs refuses
   *  every reload). */
  onFailure: ((why: string) => void) | null = null;
  /** B323: why the database couldn't be opened at all (Chromium: "Internal error opening backing store for indexedDB.open." on a
   *  nearly full disk), or null. The screens ask main whether the disk is full and then say so. */
  openFailed: string | null = null;
  constructor(name = "reach-medical-suite") {
    this.dbp = openDB(name, 1, {
      upgrade(db) {
        db.createObjectStore("changes", { keyPath: "messageId" });
        db.createObjectStore("outbox");
        db.createObjectStore("meta");
      },
    });
    this.dbp.catch((e) => { this.openFailed = String((e as Error)?.message || (e as Error)?.name || e).slice(0, 160) || "it could not be opened"; });
  }
  /** B320: one per-computer value, without loading everything (undefined when there is none). */
  async getMeta(key: string): Promise<unknown> {
    const db = await this.dbp;
    return db.transaction("meta", "readonly").objectStore("meta").get(key);
  }
  async load(): Promise<Loaded> {
    const db = await this.dbp;
    const tx = db.transaction(["changes", "outbox", "meta"], "readonly");
    const [changes, outbox, metaKeys, metaVals] = await Promise.all([
      tx.objectStore("changes").getAll(), tx.objectStore("outbox").getAllKeys(), tx.objectStore("meta").getAllKeys(), tx.objectStore("meta").getAll(),
    ]);
    await tx.done;
    const meta: Record<string, unknown> = {};
    metaKeys.forEach((k, i) => { meta[String(k)] = metaVals[i]; });
    return { changes: changes as Change[], outbox: outbox.map(String), meta };
  }
  /** One readwrite transaction, all or nothing. A value that can't be stored at all (thrown while it is put) aborts the whole
   *  transaction (before, the puts made until then were committed). A failure of the transaction itself is a storage failure
   *  (B275): reported once, and every later write is refused at once. */
  private async write(stores: Stores[], fill: (tx: IDBPTransaction<unknown, Stores[], "readwrite">) => void | Promise<void>): Promise<void> {
    if (this.failed) throw new StorageFailed(`This computer couldn't store the change (${this.failed}). Nothing was changed.`);
    const db = await this.dbp;
    let tx: IDBPTransaction<unknown, Stores[], "readwrite">;
    try { tx = db.transaction(stores, "readwrite", STRICT) as unknown as IDBPTransaction<unknown, Stores[], "readwrite">; }
    catch (e) { throw this.fail(e); }   // "The database connection is closing": a failure before this one
    try { await fill(tx); }
    catch (e) { try { tx.abort(); } catch { /* already over */ } tx.done.catch(() => {}); throw e; }
    try { await tx.done; }   // throws if anything in the transaction failed: then nothing was saved
    catch (e) { throw this.fail(e); }
  }
  private fail(e: unknown): Error {
    const why = String((e as Error)?.name && (e as Error).name !== "Error" ? (e as Error).name : (e as Error)?.message || e).slice(0, 120);
    if (!this.failed) { this.failed = why || "a write failed"; try { this.onFailure?.(this.failed); } catch { /* the screens' own trouble */ } }
    return e instanceof Error ? e : new StorageFailed(String(e));
  }
  async commit(changes: Change[], opts: { toOutbox: boolean }) {
    if (this.failNext > 0) { this.failNext--; throw new Error("This computer couldn't store the change."); }
    await this.write(["changes", "outbox"], (tx) => {
      for (const c of changes) { tx.objectStore("changes").put(c); if (opts.toOutbox) tx.objectStore("outbox").put(true, c.messageId); }
    });
  }
  async ackOutbox(ids: string[]) {
    await this.write(["outbox"], (tx) => { for (const id of ids) tx.objectStore("outbox").delete(id); });
  }
  async setMeta(e: Record<string, unknown>) {
    await this.write(["meta"], (tx) => { for (const [k, v] of Object.entries(e)) tx.objectStore("meta").put(v, k); });
  }
  async replace(changes: Change[], opts: { toOutbox?: boolean } = {}) {
    if (this.failNext > 0) { this.failNext--; throw new Error("This computer couldn't store the change."); }
    await this.write(["changes", "outbox"], async (tx) => {   // one transaction: if anything fails, the old data stays
      await tx.objectStore("changes").clear(); await tx.objectStore("outbox").clear();
      for (const c of changes) { tx.objectStore("changes").put(c); if (opts.toOutbox) tx.objectStore("outbox").put(true, c.messageId); }
    });
  }
  async rewrite(changes: Change[]) {
    await this.write(["changes"], (tx) => { for (const c of changes) tx.objectStore("changes").put(c); });
  }
  /** B276: messages, waiting marks and per-computer values in one transaction. */
  async commitWithMeta(changes: Change[], opts: { toOutbox: boolean; waiting?: string[] }, meta: Record<string, unknown>) {
    if (this.failNext > 0) { this.failNext--; throw new Error("This computer couldn't store the change."); }
    await this.write(["changes", "outbox", "meta"], (tx) => {
      for (const c of changes) { tx.objectStore("changes").put(c); if (opts.toOutbox) tx.objectStore("outbox").put(true, c.messageId); }
      for (const id of opts.waiting ?? []) tx.objectStore("outbox").put(true, String(id));
      for (const [k, v] of Object.entries(meta)) tx.objectStore("meta").put(v, k);
    });
  }
  /** B274: everything replaced in one transaction (the carry-over from an older version). */
  async replaceAll(changes: Change[], opts: { outbox: string[]; meta: Record<string, unknown> }) {
    if (this.failNext > 0) { this.failNext--; throw new Error("This computer couldn't store the change."); }
    await this.write(["changes", "outbox", "meta"], async (tx) => {
      await Promise.all([tx.objectStore("changes").clear(), tx.objectStore("outbox").clear(), tx.objectStore("meta").clear()]);
      for (const c of changes) tx.objectStore("changes").put(c);
      for (const id of opts.outbox) tx.objectStore("outbox").put(true, String(id));
      for (const [k, v] of Object.entries(opts.meta)) tx.objectStore("meta").put(v, k);
    });
  }
}

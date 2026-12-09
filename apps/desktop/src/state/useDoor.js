import { useCallback, useEffect, useState } from "react";
import { Door, IdbBackend, MemoryBackend, FakeServer, FolderTransport, Accounts, SettingsStore, InventoryStore, RegisterStore, BackupStore, TrainingStore, LibraryStore } from "@md/store";
import { demoSeedChanges } from "@md/core";

// Opens the store door once. In everyday use there is no server yet (REACH SD2), so the door works on
// this computer only. In a program test (window.md.test) a stand-in server and a second "computer" are added,
// and test controls are put on window.__mdTest. Nothing else in the screens knows the difference.
let opening = null;
let lastBackend = null;   // B323: the store being opened (its open failure is looked at when opening fails)
// B79 (A10): the shared folder (real data only). main.cjs does the file work and writes only this computer's file.
export function folderTransport(info) {
  const t = new FolderTransport({ list: () => window.md.share.list(), read: (n) => window.md.share.read(n), append: (t) => window.md.share.append(t) }, `${info.device}.changes`);
  // Q67 = A: on the computer that refused a restore (apart, not settled) sending pauses: its own later changes wait in its outbox; it
  // keeps reading the folder, so it still sees the restore that settles it, and sends again by itself once settled. The refusal (and
  // a later "take it over") and everything made up to the refusal still go, so the other computer learns that they are apart.
  const push = t.push.bind(t);
  t.push = (cs) => { const a = apartHere(); return push(a ? cs.filter(c => sendWhileApart(c, a)) : cs); };
  return t;
}
/** Q67: the door whose "apart" answer pauses sending (set when it opens). */
export const opened = { door: null };
export function apartHere() { const d = opened.door; const a = d && typeof d.apartBecause === "function" ? d.apartBecause() : null; return a && a.here === "refused" ? a : null; }
export function sendWhileApart(c, a) { return c.at <= a.refusedAt || (c.recordType === "event" && c.data && (c.data.what === "refused a restore" || c.data.what === "accepted a restore")); }
/** Q67: this computer's changes that wait because the computers are apart (none when not apart). */
export function heldWhileApart(door) { const a = apartHere(); return a ? door.waiting().filter(c => !sendWhileApart(c, a)) : []; }
async function shareInfo() { try { return window.md && window.md.share ? await window.md.share.get() : null; } catch { return null; } }
/** B165: why the shared folder wasn't connected at this start (the store's own words), or null. Settings › Sharing shows it. */
export const sharing = { startProblem: null };
/** B165: at every start the saved folder is checked (door.folderProblem) before it is connected, exactly as when it is picked
 *  in Settings › Sharing. Refused: not connected, and the reason kept. Not readable right now: tried again later, never
 *  connected unchecked. */
async function connectShared(door) {
  const share = await shareInfo();
  if (!share || !share.folder || door.transport()) { if (!door.transport()) sharing.startProblem = null; return; }
  const t = folderTransport(share);
  let no;
  try { no = await door.folderProblem(t); }
  catch { sharing.startProblem = "The shared folder couldn't be read just now. This computer tries again every 15 seconds; until then it doesn't share."; setTimeout(() => connectShared(door), 15000); return; }
  if (no) { sharing.startProblem = no; return; }
  sharing.startProblem = null;
  await door.setTransport(t);
}
/** B220: on the recovery screen, “Take the data from the shared folder again”: the saved folder is checked and connected as at
 *  any start, then read. Resolves to the store's reason when it was not connected (null when it was). */
export async function refillFromFolder(door) {
  await connectShared(door);
  if (!door.transport()) return sharing.startProblem || "No shared folder is saved on this computer.";
  for (let i = 0; i < 3; i++) await door.sync();
  return null;
}
/** B237: an older version (up to 143d8e6) kept this computer's data under file://. main.cjs reads it through Chromium and hands
 *  it here; this page writes it into its own store BEFORE the door opens, reads it back and reports the counts; main writes the
 *  carried mark only when they match. A store here with nothing (or only the DEMO seed) takes the old data whole: messages,
 *  waiting-to-send marks, passwords, PINs. A store here with its own data is never overwritten: if the old one holds changes
 *  this one hasn't (B240: an older version was opened again), the screens ask first and merge by message id.
 *  Resolves to null (go on), { problem } (go no further) or { offer } (ask). */
const plainStop = (what) => `${what} Nothing was changed: the older data is still on this computer. Close the program and open it again; if this screen comes back, tell the person who looks after the program. Don't set the computer up again.`;
const metaOf = (o) => { const m = {}; o.metaKeys.forEach((k, i) => { m[String(k)] = o.metaVals[i]; }); return m; };
const same = (a, b) => { try { return JSON.stringify(a) === JSON.stringify(b); } catch { return false; } };
export async function carryIn(backend, carry = window.md && window.md.carry) {
  if (!carry) return null;
  let c;
  try { c = await carry.get(); } catch (e) { return { problem: plainStop(`The data of the older version couldn't be read (${String(e && e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, "").slice(0, 160)}).`) }; }
  if (!c || c.state === "none") return null;
  if (c.state === "busy") return { problem: plainStop("An older version of the program still has this computer's data open. Close it first.") };
  if (c.state !== "ready") return { problem: plainStop(`This computer's data from the older version of the program couldn't be read (${c.why || "no answer"}).`) };
  const old = c.data;
  const report = async (r) => { const a = await carry.done(r); return !!(a && a.ok); };
  if (old.none) { await report({ kind: "all", changes: 0, outbox: 0, meta: 0 }); return null; }
  const merging = c.mode === "check";   // B240: carried before; an older version was opened again since
  const here = await backend.load();
  const ids = new Set(here.changes.map(m => m.messageId));
  const emptyHere = here.changes.every(m => String(m.messageId).startsWith("seed-"));
  const missing = old.changes.filter(m => !ids.has(m.messageId));
  const outIds = new Set(old.outbox.map(String));
  const oldMeta = metaOf(old);
  // B274: which of the older store's per-computer values this store must hold before the mark is written. Not carried before
  // ("first"): every one (the door never opened on this store, so whatever is here came from an earlier, interrupted carry).
  // "repair" (the folder copy of earlier versions; this store was in use): passwords and PINs it has none of. B240: the same.
  const wanted = (k) => c.mode === "first" || /^local:(cred|pin):/.test(k);
  // a value this store lacks that it should take from the older one (never over a value of its own)
  const fillMeta = (have) => { const add = {}; for (const [k, v] of Object.entries(oldMeta)) if (wanted(k) && have[k] === undefined && v !== undefined) add[k] = v; return add; };
  // older messages waiting to be sent that are here but not marked waiting (an interrupted carry); B240: only the new ones
  const unmarked = (have, haveOut, only) => old.changes.filter(m => outIds.has(m.messageId) && (only ? only.has(m.messageId) : have.has(m.messageId)) && !haveOut.has(m.messageId)).map(m => m.messageId);
  const check = async (kind) => {
    const after = await backend.load();
    const have = new Set(after.changes.map(m => m.messageId)), out = new Set(after.outbox.map(String));
    const changes = old.changes.filter(m => have.has(m.messageId)).length;
    const outbox = old.changes.filter(m => outIds.has(m.messageId) && out.has(m.messageId)).length;
    // "all": every value exactly as the older store had it. "fill": every wanted value is here (this store's own value wins),
    // the others stay this store's own on purpose. "merge" (B240): messages only.
    const meta = Object.entries(oldMeta).filter(([k, v]) => kind === "all" ? same(after.meta[k], v) : !wanted(k) || v === undefined || after.meta[k] !== undefined).length;
    if (await report({ kind, changes, outbox, meta })) return null;
    return { problem: plainStop(`The data of the older version couldn't be carried over completely: ${changes} of ${old.changes.length} changes, ${outbox} of ${old.changes.filter(m => outIds.has(m.messageId)).length} waiting to be shared, ${meta} of ${old.metaKeys.length} passwords and other values on this computer arrived.`) };
  };
  if (emptyHere) {
    // B274: messages, waiting marks and per-computer values in ONE transaction: a crash leaves all of it or none of it (the
    // empty store's own values don't mix in)
    await backend.replaceAll(old.changes, { outbox: old.changes.filter(m => outIds.has(m.messageId)).map(m => m.messageId), meta: oldMeta });
    return check("all");
  }
  if (!missing.length) {
    if (merging) { await report({ kind: "merge", changes: old.changes.length }); return null; }
    // B274: not marked as carried, every message here, but waiting marks or passwords/PINs missing (a carry interrupted by an
    // earlier version): carried again, the missing part only, in one transaction
    const have = new Set(here.changes.map(m => m.messageId)), haveOut = new Set(here.outbox.map(String));
    const waiting = unmarked(have, haveOut), add = fillMeta(here.meta);
    if (waiting.length || Object.keys(add).length) await backend.commitWithMeta([], { toOutbox: false, waiting }, add);
    return check("fill");
  }
  return { offer: {
    missing: missing.length, mode: c.mode,
    async accept() {
      const latest = await backend.load();
      const have = new Set(latest.changes.map(m => m.messageId)), haveOut = new Set(latest.outbox.map(String));
      const add = {}; for (const [k, v] of Object.entries(oldMeta)) if (latest.meta[k] === undefined && /^local:(cred|pin):/.test(k)) add[k] = v;   // a password or PIN this store has none of
      const waiting = merging ? unmarked(have, haveOut, new Set(missing.map(m => m.messageId))) : unmarked(new Set([...have, ...missing.map(m => m.messageId)]), haveOut);
      const meta = merging ? add : { ...fillMeta(latest.meta), ...add };
      await backend.commitWithMeta(missing, { toOutbox: false, waiting }, meta);   // B274: one transaction
      const r = await check(merging ? "merge" : "fill");
      return r ? r.problem : null;
    },
    async decline() { await report({ declined: true }); },
  } };
}
/** B275: a write of this computer's data failed (the disk is full or can't be written). Chromium closes the database then; if
 *  the page were started again in the same session, the store could come back empty at the next start. So from the first
 *  failure on: main.cjs refuses every reload (md:storage-failed), the screens show only the plain message, and nothing in the
 *  screens reloads the page (startAgain below). */
export const DISK_FULL = "This computer's disk is full or can't be written. Quit the program, free space, then open it again.";
const storage = { failed: null, listeners: new Set() };
export function storageFailed(why) {
  if (storage.failed) return;
  storage.failed = String(why || "a write failed");
  try { if (window.md && window.md.storage) window.md.storage.failed(); } catch { /* main is told by the next try */ }
  for (const f of storage.listeners) try { f(storage.failed); } catch { /* one screen */ }
}
export const storageBroken = () => !!storage.failed;
export function onStorageFailed(f) { storage.listeners.add(f); if (storage.failed) f(storage.failed); return () => storage.listeners.delete(f); }
/** B275: the one way the screens start the program's page again: never after a failed write (then false, and the plain
 *  message shows instead). */
export function startAgain() { if (storageBroken()) { for (const f of storage.listeners) try { f(storage.failed); } catch { /* one screen */ } return false; } window.location.reload(); return true; }
/** B285: when this computer carried the older version's data over (main.cjs, from the carried mark), or undefined: the store
 *  keeps the old program's rules for its changes dated before it, and no arriving line can move that boundary. */
async function carriedWhen() { try { const t = window.md && window.md.carry && window.md.carry.when ? await window.md.carry.when() : null; return typeof t === "number" && Number.isFinite(t) ? t : undefined; } catch { return undefined; } }
/** B320: the boundary this store already keeps (meta.legacyBefore) is never moved forward by a later carry time: the earlier of
 *  the two is passed to the door (a carried mark rewritten or lost can't give later old-form lines the old program's rules). */
export async function boundaryFor(backend, carriedAt) {
  let stored; try { stored = typeof backend.getMeta === "function" ? await backend.getMeta("legacyBefore") : undefined; } catch { stored = undefined; }
  if (typeof stored === "number" && Number.isFinite(stored)) return carriedAt === undefined ? stored : Math.min(stored, carriedAt);
  return carriedAt;
}
/** B321: whether "stay signed in" may be honoured at this start (main.cjs: no sign-out mark since it was kept, no failed write
 *  at the last start). Without main (unit tests) it may. */
async function stayAllowed() { try { return window.md && window.md.session ? (await window.md.session.stayOk()) === true : true; } catch { return false; } }
/** B321: a sign-out is written down by main first, outside the database (it waits until the mark is made). */
export function markSignedOut() { try { if (window.md && window.md.session) window.md.session.signedOut(); } catch { /* the database still forgets it */ } }
/** B321: "stay signed in" was saved after a sign-in: the sign-out mark goes. */
export function markStayKept() { try { if (window.md && window.md.session) window.md.session.stayKept(); } catch { /* not honoured next start: safe */ } }
/** B323: the database couldn't be opened and the disk is (nearly) full: the plain disk message instead of a technical one.
 *  Returns true when it was taken as a full disk. */
async function diskLow() { try { return !!(window.md && window.md.storage && window.md.storage.low && await window.md.storage.low()); } catch { return false; } }
async function openTrouble(backend, e) {
  const why = String(e && e.message || e || "");
  if (!(backend && backend.openFailed) && !/backing store|QuotaExceeded|No space left|disk is full/i.test(why)) return false;
  let low = false; try { low = !!(window.md && window.md.storage && window.md.storage.low && await window.md.storage.low()); } catch { low = false; }
  if (low) storageFailed(backend && backend.openFailed || why);
  return low;
}
/** B183: whether this computer was set up before (main.cjs keeps the mark outside the database). */
async function wasInstalled() { try { return !!(window.md && window.md.installed && await window.md.installed.get()); } catch { return false; } }
async function openDoor() {
  const test = !!(window.md && window.md.test);
  const backend = new IdbBackend();
  backend.onFailure = storageFailed;   // B275
  lastBackend = backend;               // B323
  const trial = !!(window.md && window.md.trial);                        // B76: the real-data trial: no DEMO data, guesses may load
  const share = trial ? await shareInfo() : null;                          // only the real side shares (never DEMO data)
  const installed = trial ? await wasInstalled() : false;
  const stores = (door) => ({ door, backend, installed, accounts: new Accounts(door), settings: new SettingsStore(door), inventory: new InventoryStore(door, { trial }), register: new RegisterStore(door), training: new TrainingStore(door), library: new LibraryStore(door), backups: nightly(new BackupStore(door, window.md.backups)), mayStay });
  // B220: on a computer that was set up, a store found empty at opening is never refilled from the shared folder unasked:
  // the recovery screen comes first (passwords and PINs are only on this computer and are gone), the folder is one choice there
  const lostAtOpen = (door) => trial && installed && !door.records("person").length;
  const mayStay = await stayAllowed();   // B321
  const carried = await carryIn(backend).catch(async e => (await openTrouble(backend, e)) ? { problem: DISK_FULL } : ({ problem: plainStop(`The data of the older version couldn't be carried over (${String(e && e.message || e).slice(0, 160)}).`) }));   // B237: before the door opens
  // B323: a carry-over that couldn't be done on a (nearly) full disk says so (the disk words), whatever step failed
  if (carried && carried.problem && carried.problem !== DISK_FULL && await diskLow()) { storageFailed("the disk is (nearly) full"); return { carry: { problem: DISK_FULL }, backend, installed }; }
  if (carried) return { carry: carried, backend, installed };
  const carriedAt = await carriedWhen();
  const legacyBefore = await boundaryFor(backend, carriedAt);   // B285, B320
  // B330: the carrying Mac writes the shared carry note (when) even after it has shared; Door.open writes it once
  if (!test) {
    const door = await Door.open({ backend, seed: trial ? null : demoSeedChanges, device: share ? share.device : "this-computer", transport: null, real: trial, legacyBefore, carriedAt });
    opened.door = door;
    const lost = lostAtOpen(door);
    if (trial && !lost) await connectShared(door);
    return { ...stores(door), lost };
  }
  if (trial) {                                                             // program tests of the real side: the shared folder, no stand-in server
    const door = await Door.open({ backend, seed: null, device: share ? share.device : "test-mac", transport: null, real: true, legacyBefore, carriedAt });
    opened.door = door;
    const lost = lostAtOpen(door);
    if (!lost) await connectShared(door);
    const s = stores(door);
    window.__mdTest = { ...s, save: null };
    return { ...s, lost };
  }
  const seed = window.md.testEmpty ? null : demoSeedChanges;          // a computer with no data and no people (Q22 first start)
  const server = new FakeServer();
  if (seed) server.receive(seed());
  const here = server.connect();
  const there = server.connect();
  if (window.md.testOffline) here.setOnline(false);   // start with no internet (F3.1)
  const door = await Door.open({ backend, transport: here, seed, device: "test-mac", legacyBefore, carriedAt });
  const other = await Door.open({ backend: new MemoryBackend(), transport: there, device: "test-pc" });
  await door.sync(); await other.sync();
  const accounts = new Accounts(door);
  const settings = new SettingsStore(door);
  const inventory = new InventoryStore(door, { trial });
  const register = new RegisterStore(door);
  const training = new TrainingStore(door);
  const library = new LibraryStore(door);
  const backups = nightly(new BackupStore(door, window.md.backups));
  window.__mdTest = {
    door, other, server, backend, accounts, settings, inventory, register, training, library, backups,
    setOnline(v) { here.setOnline(v); return door.sync(); },
    failNextWrite(n = 1) { backend.failNext = n; },
    async otherApplies(p) { await other.apply(p); await other.sync(); },
  };
  return { door, backend, installed: false, lost: false, accounts, settings, inventory, register, training, library, backups, mayStay };
}

// F13.1: one backup a day on this computer when the program opens (and every hour after, for a program left open overnight).
function nightly(b) {
  const run = () => b.nightly().catch(() => {});
  run(); setInterval(run, 3600000);
  return b;
}

export default function useDoor() {
  const [state, setState] = useState({ door: null, backend: null, installed: false, lost: false, accounts: null, settings: null, inventory: null, register: null, training: null, library: null, backups: null, error: null, carry: null, diskFull: false, mayStay: false, tick: 0 });
  useEffect(() => onStorageFailed(() => setState(s => (s.diskFull ? s : { ...s, diskFull: true }))), []);   // B275
  useEffect(() => {
    let off = () => {}, timer;
    opening = opening || openDoor();
    opening.then(({ door, backend, installed, lost, accounts, settings, inventory, register, training, library, backups, carry, mayStay }) => {
      if (carry) { setState(s => ({ ...s, backend, installed, carry })); return; }   // B237: the carry-over goes no further, or asks first
      setState(s => ({ ...s, door, backend, installed, lost: !!lost, accounts, settings, inventory, register, training, library, backups, mayStay: mayStay === true }));
      // B183: once this computer has people (set up, or joined through the folder), main.cjs keeps the mark
      let marked = installed;
      const mark = () => { if (!marked && window.md && window.md.trial && window.md.installed && door.records("person").length) { marked = true; window.md.installed.mark().catch(() => { marked = false; }); } };
      mark();
      off = door.subscribe(() => { mark(); setState(s => ({ ...s, tick: s.tick + 1 })); });
      const sync = () => door.sync();
      timer = setInterval(sync, 15000);
      window.addEventListener("online", sync);
      window.addEventListener("offline", sync);
    }).catch(async e => { if (await openTrouble(lastBackend, e)) return; const installed = window.md && window.md.trial ? await wasInstalled() : false; setState(s => ({ ...s, installed, error: String(e && e.message || e) })); });
    return () => { off(); clearInterval(timer); };
  }, []);
  // B220: once the data came back from the shared folder (or a set-up as a new computer was chosen), the screens go on
  const found = useCallback(() => setState(s => ({ ...s, lost: false })), []);
  return { ...state, found };
}

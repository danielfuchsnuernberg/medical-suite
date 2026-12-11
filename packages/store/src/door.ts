// The store door (REACH Core R7): the only way into or out of stored data.
// - Every change becomes a message with its own ID (R8); records are worked out from the messages (fold).
// - A change is shown only after it has been saved; a failed save changes nothing and turns the light red (B22, F3.6).
// - Old saved data is carried into a new version; built-in data is only ever added to an empty store (B3, F3.7).
// - With a server, waiting messages are sent and other computers' messages fetched; each counted once (F3.2, F3.4).
import { makeChange, newRecordId, can, APP_CODE, categoryId, mayApprove, changeOrder, todayIn, formatCalendarDate, isLibraryType, type Change, type ChangeOp, type StoredRecord, type Moment } from "@md/core";
import { MemoryBackend, type Backend } from "./backend";
import type { Transport } from "./transport";
import { fold, FROZEN, step, baseCountry, saveKey, MUTUAL_DECIDED, type CountFlag, type CheckAfterLoss, type Tables, type MutualTake } from "./fold";
import { buildLog, type LogEntry } from "./log";
import { tooBigToShare } from "./folderTransport";
/** B127: a change too big for the shared folder is refused when it is made, with the reason; nothing is stored. */
function tooBig(c: Change): void { const why = tooBigToShare(c); if (why) throw new DoorError(`${why} Nothing was saved.`); }
import { shapeProblem, sortArrivals, dataProblem, isLoadEvent, isJunk, noteCountKey, MAX_TEXT, MAX_SEEN, ID_MARK, MAX_STORED, MAX_STORED_CHARS, MAX_EVENTS_PER_COMPUTER, MAX_EVENTS_FROM_OTHERS, MAX_REFUSED_STORED, MAX_REFUSED_CHARS, saveOf, hashText, deviceOfId, REPAIR_DEVICE, FORMAT, EXTRA_PART_WHY, FUTURE_MS, CARRY_NOTE, isCarryNote, isLegacy, LEGACY_DEVICE, type NewerLine } from "./incoming";
/** B158: refusals of a real kind (forgeries, copies with other contents) are kept up to this many; junk is listed up to 200.
 *  B198: the oldest and the newest are kept (never only the oldest), and one source (folder file) keeps at most its own share. */
export const MAX_REFUSALS = 10_000, MAX_JUNK_LISTED = 200, MAX_REFUSALS_PER_SOURCE = 2_000;
const KEEP_OLDEST = 0.25;
/** B205: a copy passed on by another computer waits this long (this computer's time) for its own computer's file, then is taken. */
export const RELAY_WAIT_MS = 24 * 60 * 60 * 1000;
/** B203: arrival times kept for changes that arrived more than 10 minutes after their own date (newest, at most this many). */
const MAX_ARRIVALS = 5_000, LATE_MS = 10 * 60 * 1000;
/** B403: the restore box's folds (one per later change on a record with more than one) and its time limit. */
const LOOK_FOLDS = 64, LOOK_MS = 500;
/** B197: a limit is shown to Management from this share on. */
export const CAP_WARN = 0.8;
export interface CapWarning { limit: string; used: number; max: number; device?: string; text: string }
/** B198: keeps a refusal list within its limits: per source the oldest quarter and the newest rest, then the same in all.
 *  Returns the list kept and how many were dropped. */
export function trimRefusals(list: Refusal[], max = MAX_REFUSALS, perSource = MAX_REFUSALS_PER_SOURCE): { list: Refusal[]; dropped: number } {
  const keepEnds = <T>(l: T[], n: number): T[] => { if (l.length <= n) return l; const old = Math.floor(n * KEEP_OLDEST); return l.slice(0, old).concat(l.slice(l.length - (n - old))); };
  const by = new Map<string, Refusal[]>();
  for (const r of list) { const k = r.source ?? r.device ?? "?"; const l = by.get(k); if (l) l.push(r); else by.set(k, [r]); }
  const keep = new Set<Refusal>();
  for (const l of by.values()) for (const r of keepEnds(l, perSource)) keep.add(r);
  const out = keepEnds(list.filter(r => keep.has(r)), max);
  return { list: out, dropped: list.length - out.length };
}
/** B166 (Q60 = A): a restore made on another computer waits here until someone at Manage level on this computer accepts it. */
/** B377: one of this computer's own changes that taking a waiting restore over would set back. */
/** B403: a record whose later changes weren't worked out one by one: who made how many (on which computer; mine: made here unseen by
 *  the restore), and the record now and after. */
export interface UnsureRecord { recordType: string; recordId: string; n: number; who: { by: string; device?: string; n: number; mine: boolean }[]; now?: StoredRecord; after?: StoredRecord }
export interface SetBackHere { messageId: string; recordType: string; recordId: string; op: string; by: string; at: number; device?: string; data: Record<string, unknown>; now?: StoredRecord; after?: StoredRecord }
/** Q79 = A: a change kept here now that taking a waiting restore over would make the rules refuse (`mine`: made on this computer). */
export interface RefusedAfter { messageId: string; recordType: string; recordId: string; op: string; by: string; at: number; device?: string; data: Record<string, unknown>; why: string; mine: boolean; now?: StoredRecord }
export interface WaitingRestore { save: string; by: string; at: number; device?: string; records: number; messageIds: string[] }
const isRestoreEvent = (c: Change) => isLoadEvent(c) && c.data.what === "restored a backup";
/** Q67 = A: a restore one computer refused, not settled yet: the computers are apart. */
export interface Apart { by: string; restoreOf: string; date: number; save: string; refusedOn?: string; restoredOn?: string; refusedAt: number }
/** Q67 = A: the newest refusal of a restore (a Manage person on one computer said "No") that isn't settled: settled when that computer
 *  takes the restore over later (Settings), or the restoring computer restores again after it (today's backup, undoing it). Only the
 *  changes decide, so every computer (and a new one reading the folder) finds the same. */
export function apartIn(cs: Change[]): Apart | null {
  const restores = new Map<string, Change>(); const byDevice = new Map<string, number[]>();
  for (const c of cs) if (isRestoreEvent(c)) { restores.set(saveOf(c) ?? c.messageId, c); if (typeof c.device === "string") { const l = byDevice.get(c.device); if (l) l.push(c.at); else byDevice.set(c.device, [c.at]); } }
  let out: Apart | null = null;
  for (const r of cs) {
    if (r.recordType !== "event" || r.op !== "create" || r.data?.what !== "refused a restore" || typeof r.data.save !== "string" || typeof r.device !== "string" || deviceOfId(r.messageId) !== r.device) continue;
    const e = restores.get(r.data.save); if (!e) continue;
    const taken = cs.some(a => a.recordType === "event" && a.op === "create" && a.data?.what === "accepted a restore" && a.data.save === r.data.save && a.device === r.device && a.at > r.at);
    const undone = typeof e.device === "string" && (byDevice.get(e.device) ?? []).some(at => at > e.at);
    if (taken || undone) continue;
    if (!out || r.at > out.refusedAt) out = { by: r.by, restoreOf: e.by, date: e.at, save: r.data.save as string, refusedOn: r.device, restoredOn: typeof e.device === "string" ? e.device : undefined, refusedAt: r.at };
  }
  return out;
}
/** B154: which folder file each change of the last read came from (FolderTransport reads the files in name order and counts
 *  each file's lines in `others`; its own file is the rest). Null when the transport can't tell. */
function sourcesOf(t: Transport, n: number): { from: (string | undefined)[]; files: Map<string, number | null> } | null {
  const any = t as any;
  if (Array.isArray(any.lastFrom) && any.lastFrom.length === n && any.lastFiles instanceof Map) return { from: any.lastFrom, files: any.lastFiles };
  if (!Array.isArray(any.others) || typeof any.ownFile !== "string") return null;
  const others = any.others as { file: string; messages: number; lastAt: number | null }[];
  const sum = others.reduce((a, o) => a + (Number(o.messages) || 0), 0), own = n - sum;
  if (own < 0) return null;
  const list = [...others.map(o => ({ file: String(o.file), n: Number(o.messages) || 0, lastAt: o.lastAt ?? null })), { file: any.ownFile as string, n: own, lastAt: null as number | null }]
    .sort((a, b) => a.file < b.file ? -1 : a.file > b.file ? 1 : 0);
  const from: (string | undefined)[] = []; const files = new Map<string, number | null>();
  for (const f of list) { for (let i = 0; i < f.n; i++) from.push(f.file); if (f.file !== any.ownFile) files.set(f.file, f.lastAt); }
  return from.length === n ? { from, files } : null;
}

/** Q32 = B: the fields a restore compares and sets back (stamps and bookkeeping left out; a base's own country is a field). */
const NOT_SET_BACK = new Set(["id", "createdAt", "createdBy", "changedAt", "changedBy", "state", "lastCountAt", "lastCountBy"]);
/** B89 (Q48 = A): rights are never set back by a restore; only the people allowed to change them do. */
const RIGHTS = new Set(["level", "profession", "medicalCode", "cdRight", "headDoctor", "headAt", "demo"]);
/** B123: the controlled mark is never set back by a restore either; only the Head Doctor changes it (and the register its amounts). */
const CONTROLLED = new Set(["controlled", "controlledNote", "notSameDrug"]);   // B287: "not the same drug" is the Head Doctor's answer too
function fieldsOf(type: string, r: StoredRecord): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(r)) if (!NOT_SET_BACK.has(k) && !(type === "person" && RIGHTS.has(k)) && !(type === "item" && CONTROLLED.has(k)) && !(k === "country" && type !== "settings" && type !== "country")) out[k] = v;
  return out;
}
const sameValue = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** A message, once stored, can't be changed by anyone holding it (F4.4). */
function deepFreeze<T>(o: T): T { if (o && typeof o === "object" && !Object.isFrozen(o)) { Object.freeze(o); for (const v of Object.values(o as object)) deepFreeze(v); } return o; }
function frozen(c: Change): Change { return deepFreeze(c); }

export const SCHEMA_VERSION = 2;
export type ServerState = "none" | "online" | "offline";
export interface DoorStatus { server: ServerState; waiting: number; lastSyncAt: Moment | null; error: string | null; openedOffline: boolean; version: number }
export class DoorError extends Error {}
/** B92, B128: no text longer than 2,000 characters is saved, at any depth (a register reason, for one, can never be removed
 *  again). The same check as for changes that arrive (incoming.dataProblem), so the two can never differ. */
function tooLong(d: unknown): void {
  const why = dataProblem(d ?? {});
  if (why === "text too long") throw new DoorError(`Too long: at most ${MAX_TEXT.toLocaleString("en")} characters. Nothing was saved.`);
  if (why) throw new DoorError("This can't be saved: its data is nested too deeply. Nothing was saved.");
}

// One step per version. Each step only ever adds or reshapes; it never drops a message (B3).
const MIGRATIONS: Record<number, (cs: Change[]) => Change[]> = {
  0: (cs) => cs.map(c => ({ ...c, app: c.app || APP_CODE })),
  // 1 → 2 (F5): an item's category was text; now it points to a category record by ID (R5). The category records are
  // made from the text that was there, with IDs and message IDs worked out from the name, so two computers that
  // migrate on their own make the very same messages (counted once). The text stays in the item too.
  1: (cs) => {
    const have = new Set(cs.filter(c => c.recordType === "category" && c.op === "create").map(c => c.recordId));
    const out = cs.map(c => {
      if (c.recordType !== "item" || c.op !== "create" || typeof c.data.category !== "string" || c.data.categoryId) return c;
      return { ...c, data: { ...c.data, categoryId: categoryId(c.data.category) } };
    });
    const firstAt = new Map<string, Change>();
    for (const c of cs) if (c.recordType === "item" && typeof c.data.category === "string" && c.data.category.trim()) {
      const id = categoryId(c.data.category); if (!have.has(id) && (!firstAt.has(id) || c.at < firstAt.get(id)!.at)) firstAt.set(id, c);
    }
    for (const [id, c] of firstAt) out.push({ messageId: "mig2-" + id, at: c.at, by: "system", app: APP_CODE, recordType: "category", recordId: id, op: "create", data: { name: String(c.data.category).trim() } });
    return out;
  },
};

/** B245: see Door.apply. */
export interface SaveOptions { mustKeep?: boolean }
export interface OpenOptions { backend: Backend; transport?: Transport | null; device?: string; seed?: () => Change[]; now?: () => Moment; /** B82: the real side (no DEMO mark accepted) */ real?: boolean;
  /** B285: when this computer carried the older program's data over (carried.json), if it did: the old program's changes dated
   *  before it keep the rules they were made with. */
  legacyBefore?: number;
  /** B330 (hostile round 8): when this computer really carried the older program's data over (carried.json), if it did. With old-program
   *  lines in its store, the door then writes the carry note (once), which opens the old program's window for every computer. */
  carriedAt?: number }
/** B82: a change from another computer that this one refused, with the reason (shown in Settings › Sharing). */
export interface Refusal { messageId: string; by: string; recordType: string; op: string; at: number; why: string; device?: string; /** B378: refused under Q71, settled since */ settled?: boolean; /** B198: the folder file it was read from */ source?: string }

export class Door {
  private changes = new Map<string, Change>();
  private outbox = new Set<string>();
  private meta: Record<string, unknown> = {};
  private folded = fold([]);
  private logCache: readonly LogEntry[] | null = null;
  private listeners = new Set<() => void>();
  private st: DoorStatus = { server: "none", waiting: 0, lastSyncAt: null, error: null, openedOffline: false, version: SCHEMA_VERSION };
  private constructor(private o: OpenOptions) {}

  static async open(o: OpenOptions): Promise<Door> {
    const d = new Door(o);
    const loaded = await o.backend.load();
    d.meta = loaded.meta;
    // B81: a stored message that can't be used is set aside before anything reads it (old data upgrades included)
    let changes = loaded.changes.filter(c => { if (shapeProblem(c)) { d.setAside.push(c); return false; } return true; });
    // Carry old data into this version (B3).
    let v = typeof d.meta.schemaVersion === "number" ? (d.meta.schemaVersion as number) : (changes.length ? 0 : SCHEMA_VERSION);
    if (v < SCHEMA_VERSION) {
      while (v < SCHEMA_VERSION) { const step = MIGRATIONS[v]; try { changes = step(changes); } catch { /* B149: an old message that can't be upgraded is set aside below */ } v++; }
      await o.backend.rewrite(changes);
    }
    await o.backend.setMeta({ schemaVersion: SCHEMA_VERSION });
    d.meta.schemaVersion = SCHEMA_VERSION;
    for (const c of changes) { if (shapeProblem(c)) { d.setAside.push(c); continue; } d.changes.set(c.messageId, frozen(c)); }
    for (const id of loaded.outbox) if (d.changes.has(id)) d.outbox.add(id);
    d.refusals = Array.isArray(d.meta.refusals) ? (d.meta.refusals as Refusal[]) : [];
    d.junk = Array.isArray(d.meta.junk) ? (d.meta.junk as Refusal[]) : [];
    d.junkMore = typeof d.meta.junkMore === "number" ? d.meta.junkMore : 0;
    d.refusalsMore = typeof d.meta.refusalsMore === "number" ? d.meta.refusalsMore : 0;
    // B193: what this computer itself wrote (how many, newest time). Fewer of its own changes here than it wrote: its data was
    // restored or lost, so it takes its own changes back from the folder; otherwise a change claiming it is another computer's.
    d.cloneIds = new Set(Array.isArray(d.meta.cloneIds) ? (d.meta.cloneIds as unknown[]).map(String) : []);
    if (o.device) {
      let n = 0, last = 0; for (const c of changes) if (c.device === o.device && !d.cloneIds.has(c.messageId)) { n++; if (c.at > last) last = c.at; }
      const m = d.meta.own as { n?: unknown; last?: unknown } | undefined;
      if (m && typeof m.n === "number" && typeof m.last === "number") { d.own = { n: Math.max(m.n, n), last: Math.max(m.last, last) }; d.refill = n < m.n ? "own" : null; }
      // B336 (hostile round 8): no count kept, yet changes of its own here: the store was put back from this computer's own backup (the
      // recovery screen) or lost its marks; like a computer that lost its data, it takes its own changes back from its file in the shared
      // folder (they are its own, never another computer's), until its first read is done
      else { d.own = { n, last }; d.refill = "all"; }
      try { await o.backend.setMeta({ own: d.own }); } catch { /* counted again next time */ }
    }
    d.clones = typeof d.meta.clones === "number" ? d.meta.clones : 0;
    d.foreign = new Set(Array.isArray(d.meta.foreignIds) ? (d.meta.foreignIds as unknown[]).map(String) : []);   // B294
    // B285 (hostile round 6): the old-program boundary of this computer, fixed once from its own first change of this format (or the
    // carry-over time it was given); no arriving line ever moves it. B301 (hostile round 7): the rules use the later of it and the
    // latest first change of this format of any computer (fold), so computers holding the same changes judge old lines the same
    {
      let lb = typeof d.meta.legacyBefore === "number" ? d.meta.legacyBefore : Infinity;
      if (lb === Infinity && o.device) for (const c of changes) if (typeof (c as { format?: unknown }).format === "number" && c.device === o.device && !d.cloneIds.has(c.messageId) && c.at < lb) lb = c.at;
      // B320 (hostile round 7): the carry-over time only sets the boundary when none is known yet; a later carry (the old store touched
      // again, or the carry mark written again) never raises it
      if (typeof o.legacyBefore === "number" && Number.isFinite(o.legacyBefore) && lb === Infinity) lb = o.legacyBefore;
      d.lb = lb;
      if (Number.isFinite(lb) && d.meta.legacyBefore !== lb) { try { await o.backend.setMeta({ legacyBefore: lb }); d.meta.legacyBefore = lb; } catch { /* worked out again next time */ } }
    }
    // B193: restores of other computers this one takes without asking (it had no data of its own when they came, or had them
    // before this version held restores)
    if (Array.isArray(d.meta.takenRestores)) d.taken = new Set((d.meta.takenRestores as unknown[]).map(String));
    else { for (const c of changes) if (isRestoreEvent(c) && c.device !== o.device) d.taken.add(saveOf(c) ?? c.messageId); try { await o.backend.setMeta({ takenRestores: [...d.taken] }); } catch { /* again next time */ } }
    d.arrivals = d.meta.arrived && typeof d.meta.arrived === "object" ? { ...(d.meta.arrived as Record<string, number>) } : {};
    d.relayWait = d.meta.relayWait && typeof d.meta.relayWait === "object" ? { ...(d.meta.relayWait as Record<string, number>) } : {};
    // Built-in (DEMO) data only goes into an empty store, once; never over existing data (B3).
    if (d.changes.size === 0 && !d.meta.seeded && o.seed) {
      const seed = o.seed();
      await o.backend.commit(seed, { toOutbox: false });
      for (const c of seed) d.changes.set(c.messageId, frozen(c));
      await o.backend.setMeta({ seeded: true });
    }
    d.refold();
    await d.noteCarry(loaded.meta);
    // B84/B80: a new change here always comes after everything this computer has seen, and after its own changes even if
    // they were made while its clock was ahead (so a corrected clock can't make a new edit lose to an older one)
    // B121: other computers' changes dated ahead of this clock never move it (only its own may, after a clock correction)
    for (const c of d.changes.values()) if (c.at <= d.now() || (c.device === o.device && !d.cloneIds.has(c.messageId))) d.lastAt = Math.max(d.lastAt, c.at);
    d.st.lastSyncAt = (d.meta.lastSyncAt as number) ?? null;
    d.st.server = !o.transport ? "none" : o.transport.online() ? "online" : "offline";
    d.st.openedOffline = d.st.server === "offline";
    d.st.waiting = d.outbox.size;
    return d;
  }

  /** B330 (hostile round 8): the carry note. Written once, by the program, in this computer's own name, when this store holds lines of the
   *  old program (143d8e6) that it carried over itself: the program says so (carriedAt, from carried.json), or the store has never read a
   *  shared folder (so every line in it was made or carried here). It records the carry time (the earliest this computer knows: the carry,
   *  its old-program boundary, now; never before the newest old line it holds). Never written for lines that came from the folder, and never a second time. */
  private async noteCarry(meta: Record<string, unknown>): Promise<void> {
    const dv = this.o.device;
    if (this.o.real !== true || !dv) return;
    let old = false, newest = -1;
    for (const c of this.changes.values()) {
      // B352: written once per computer, also when it was written under the name the computer had before sharing ("this-computer")
      if (isCarryNote(c) && (c.device === dv || c.device === LEGACY_DEVICE)) return;
      if (isLegacy(c)) { old = true; if (c.at > newest) newest = c.at; }
    }
    if (!old) return;
    const carried = typeof this.o.carriedAt === "number" && Number.isFinite(this.o.carriedAt) ? this.o.carriedAt : null;
    if (carried === null && (meta.lastSyncAt !== undefined || meta.cursor !== undefined)) return;
    const now = this.now();
    let at = now; for (const v of [carried, this.o.legacyBefore, this.lb]) if (typeof v === "number" && Number.isFinite(v) && v >= 0 && v < at) at = v;
    // every line it carried was made before the carry (a clock set back when it carried can't put its own old lines outside)
    if (at <= newest) at = newest + 1;
    const c = this.marked(makeChange({ recordType: "event", op: "create", data: { what: CARRY_NOTE, carriedAt: at }, by: "system", at: Math.max(this.nextAt(1), at), device: dv }));
    try { await this.commitOwn([c]); } catch { return; /* written next time */ }
    this.changes.set(c.messageId, frozen(c)); this.outbox.add(c.messageId);
    await this.ownWrote([c]);
    this.refold();
  }
  /** B285: this computer's old-program boundary (Infinity until it is known). */
  private lb = Infinity;
  /** B294: parts of a save found in another computer's file, while the save's own parts are in their own file: left out. */
  private foreign = new Set<string>();
  /** The rules' fold as this computer makes it (B285: with its own old-program boundary). */
  private ruled(cs: Change[], refuse?: Set<string>) { return fold(cs, undefined, { rules: this.o.real === true, refuse }); }   // B330: the old-program window comes from the data alone
  private refold() {
    const all = this.foreign.size ? [...this.changes.values()].filter(c => !this.foreign.has(c.messageId)) : [...this.changes.values()];
    const run = (answers: Map<string, string>) => {
      this.held = this.heldRestores(all, answers);
      const heldIds = new Set(this.held.flatMap(h => h.messageIds));
      this.folded = this.ruled(heldIds.size ? all.filter(c => !heldIds.has(c.messageId)) : all);
      this.refusedIds = new Set(this.folded.refused.map(r => r.change.messageId));
      for (const id of heldIds) this.refusedIds.add(id);   // not in the log while it waits
      for (const id of this.foreign) this.refusedIds.add(id);
      return heldIds;
    };
    // B192: the answers to restores count only when the rules kept them; checked against the fold, and folded again if that changes them
    const first = this.restoreAnswers(all), heldIds = run(first);
    const kept = this.restoreAnswers(all, heldIds);
    if ([...first].some(([k, v]) => kept.get(k) !== v) || kept.size !== first.size) run(kept);
    // B288 (hostile round 6): a restore the rules would refuse whatever the answer (made by someone not at Manage level then, holding
    // more than a restore sets back, or refused for any other reason) is never offered: it is listed as refused. Asked of the rules themselves (a fold with it taken), so
    // every computer decides it as the rules do on the computer that made it
    for (const h of this.held) {
      if (h.refused || this.o.real !== true) continue;
      const parts = h.messageIds.map(id => this.changes.get(id)).filter((c): c is Change => !!c);
      const ev = parts.find(isRestoreEvent); if (!ev) continue;
      const others = new Set(this.held.filter(x => x !== h).flatMap(x => x.messageIds));
      const r = this.ruled(all.filter(c => !others.has(c.messageId))).refused.find(x => x.change.messageId === ev.messageId);
      if (!r) continue;   // the rules keep it (perhaps to check, B116): offered
      h.refused = true; h.never = true;   // Q67: never offered, so never taken over later either
      for (const c of parts) this.folded.refused.push({ change: c, why: `${r.why}: never offered` });
    }
    this.logCache = null; this.capCache = null;
    this.seenMark = this.workOutSeen(all);
    const stamps = new Map<string, number>();   // B247: the newest change time of each record kept here, by id
    for (const t of this.folded.records.values()) for (const [id, r] of t) { const at = Number(r.changedAt ?? r.createdAt); if (Number.isFinite(at) && !((stamps.get(id) ?? -1) >= at)) stamps.set(id, at); }
    // B247, B270: and of what each record itself rests on (its item, place, line, register line, the people it names): one step
    const deps = new Map<string, number>(stamps);
    for (const t of this.folded.records.values()) for (const [id, r] of t) {
      let m = deps.get(id) ?? -1;
      for (const v of Object.values(r)) if (typeof v === "string" && v !== id) { const x = stamps.get(v); if (x !== undefined && x > m) m = x; }
      if (m >= 0) deps.set(id, m);
    }
    this.stamps = deps;
    // B309 (hostile round 7): the newest change here about each person made by someone else (kept or not): a new change by her is dated
    // after it, so the rules never take it as dated before a change it claims to have seen (B289)
    const takes = new Map<string, number>();
    const people = this.folded.records.get("person");   // B334: never a line by someone who isn't in the people list
    for (const c of this.changes.values()) if (c.recordType === "person" && c.by !== c.recordId && c.op !== "create" && people?.has(c.by) && !((takes.get(c.recordId) ?? -1) >= c.at)) takes.set(c.recordId, c.at);
    this.takesAt = takes;
    // B365 (final round 2): the newest change here made BY each person: a change about that person (an archive, a lower level) is
    // dated after it, so work this computer had already seen is never taken as made after the archive (B84: a new change is after
    // everything it has seen), even when the other computer's clock ran a few minutes ahead
    const made = new Map<string, number>();
    for (const c of this.changes.values()) if (people?.has(c.by) && !((made.get(c.by) ?? -1) >= c.at)) made.set(c.by, c.at);
    this.madeAt = made;
    let newest = -1; for (const c of this.changes.values()) if (c.at > newest) newest = c.at;
    this.heldMax = newest;   // B373
    this.olderFormat = this.workOutOlder(all);
  }
  private takesAt = new Map<string, number>();
  private madeAt = new Map<string, number>();
  /** B373: the newest change time this computer holds (any record, any author). */
  private heldMax = -1;
  private stamps = new Map<string, number>();
  /** B241: per computer, changes without a format dated after that computer's first change with one (an older program writing
   *  under its name after it was updated: suspicious, listed in versionProblems). */
  private olderFormat = new Map<string, number>();
  private workOutOlder(all: Change[]): Map<string, number> {
    const first = new Map<string, number>();
    for (const c of all) { const f = (c as { format?: unknown }).format; if (typeof f === "number" && typeof c.device === "string" && !((first.get(c.device) ?? Infinity) <= c.at)) first.set(c.device, c.at); }
    const out = new Map<string, number>();
    if (!first.size) return out;
    for (const c of all) { if ((c as { format?: unknown }).format !== undefined || typeof c.device !== "string") continue; const f = first.get(c.device); if (f !== undefined && c.at > f) out.set(c.device, (out.get(c.device) ?? 0) + 1); }
    return out;
  }
  /** B241: lines of a newer format waiting here, from the last read of the shared folder. */
  private newer: NewerLine[] = [];
  /** B241: what the screens tell: another computer runs a newer version (its changes wait here until this one is updated), or a
   *  computer that already writes the newer format also wrote older-format changes (an old copy of the program still running?). */
  versionProblems(): { kind: "newer" | "older"; device: string; count: number; text: string }[] {
    const out: { kind: "newer" | "older"; device: string; count: number; text: string }[] = [];
    const by = new Map<string, number>(); for (const n of this.newer) { const k = n.device ?? "?"; by.set(k, (by.get(k) ?? 0) + 1); }
    for (const [device, count] of by) out.push({ kind: "newer", device, count, text: `Another computer (${device}) runs a newer version of the program: ${count} of its changes wait here until this computer is updated. Update this computer.` });
    for (const [device, count] of this.olderFormat) out.push({ kind: "older", device, count, text: `${count} changes from computer ${device} were written by an older version after it was updated (an old copy of the program still in use there?). Check that computer.` });
    return out;
  }
  /** B155, B202: for each other computer, the newest time of its changes this computer has (at most 64, newest). */
  private seenMark: Record<string, number> = {};
  private workOutSeen(all: Change[]): Record<string, number> {
    const newest = new Map<string, number>();
    for (const c of all) { const dv = c.device; if (typeof dv !== "string" || dv === this.o.device) continue; if ((newest.get(dv) ?? -1) < c.at) newest.set(dv, c.at); }
    const out: Record<string, number> = {};
    for (const [dv, at] of [...newest].sort((a, b) => b[1] - a[1]).slice(0, MAX_SEEN)) out[dv] = at;
    return out;
  }
  /** B193: this computer's own writing (count and newest time), and whether it is taking its own changes back from the folder. */
  private own = { n: 0, last: 0 };
  private refill: "all" | "own" | null = null;
  private clones = 0;
  /** B244: changes claiming this computer that it never made (kept and folded like on every other computer, never taken as its own). */
  private cloneIds = new Set<string>();
  private taken = new Set<string>();
  private arrivals: Record<string, number> = {};
  private relayWait: Record<string, number> = {};
  /** B193: changes in the folder that claim this computer but that it never made (another computer with this computer's name), or 0. */
  sameNameChanges(): number { return this.clones; }
  /** B203: when this computer received the change: kept for changes that arrived more than 10 minutes after their own date (the
   *  newest 5,000); otherwise the change's own time (it arrived then, or was made here). */
  arrivedAt(messageId: string): Moment | null { const a = this.arrivals[messageId]; if (typeof a === "number") return a; const c = this.changes.get(messageId); return c ? c.at : null; }
  private async ownWrote(cs: Change[]) {
    if (!this.o.device) return;
    let last = this.own.last; for (const c of cs) if (c.at > last) last = c.at;   // B195: no spread of a long list
    this.own = { n: this.own.n + cs.length, last };
    try { await this.o.backend.setMeta({ own: this.own }); } catch { /* the count is only ever too low: never a false alarm */ }
  }
  /** B166 (Q60 = A): restores made on another computer, not yet accepted here (real side only). */
  private held: (WaitingRestore & { refused: boolean; never?: boolean })[] = [];
  /** B192: this computer's answers to restores: events made on this computer (its name in the id too), kept by the rules (which
   *  ask for Manage level). Q67 = A: the latest answer counts (a restore refused here can be taken over later in Settings).
   *  `held`: ids left out of the fold (not refused by it). */
  private restoreAnswers(all: Change[], held?: Set<string>): Map<string, string> {
    const out = new Map<string, string>(); const when = new Map<string, number>();
    if (this.o.real !== true || !this.o.device) return out;
    const mark = this.o.device + ID_MARK;
    for (const c of all) {
      if (c.recordType !== "event" || c.op !== "create" || c.device !== this.o.device || !c.messageId.startsWith(mark) || typeof c.data.save !== "string" || this.cloneIds.has(c.messageId)) continue;
      if (c.data.what !== "accepted a restore" && c.data.what !== "refused a restore") continue;
      if (held && this.refusedIds.has(c.messageId) && !held.has(c.messageId)) continue;   // refused by the rules
      const k = c.data.save, w = when.get(k);
      if (w === undefined || c.at > w || (c.at === w && c.data.what === "refused a restore")) { out.set(k, String(c.data.what)); when.set(k, c.at); }
    }
    return out;
  }
  private heldRestores(all: Change[], answers: Map<string, string>): (WaitingRestore & { refused: boolean })[] {
    if (this.o.real !== true) return [];
    // B193: every restore made on another computer, whatever its id or date, unless this computer took it when it came
    const restores = all.filter(c => isRestoreEvent(c) && (c.device !== this.o.device || this.cloneIds.has(c.messageId)) && !this.taken.has(saveOf(c) ?? c.messageId));
    if (!restores.length) return [];
    const out: (WaitingRestore & { refused: boolean })[] = [];
    for (const e of restores) {
      const key = saveOf(e) ?? e.messageId;
      if (answers.get(key) === "accepted a restore") continue;
      const parts = saveOf(e) ? all.filter(c => saveOf(c) === key && c.device === e.device && c.by === e.by) : [e];
      out.push({ save: key, by: e.by, at: e.at, device: e.device, records: Number(e.data.records) || 0, messageIds: parts.map(c => c.messageId), refused: answers.get(key) === "refused a restore" });
    }
    return out;
  }
  /** B166 (Q60 = A): restores from another computer waiting for this computer's answer (refused ones are no longer listed). */
  waitingRestores(): WaitingRestore[] { return this.held.filter(h => !h.refused).map(({ refused, never, ...h }) => ({ ...h, messageIds: [...h.messageIds] })); }
  /** B377 (final normal-use round 4): this computer's own changes, made without the restore knowing them (its seen mark didn't have
   *  them: e.g. a restock while the question waited here), that taking restore `save` over would set back (B246 design: taking it over
   *  makes those records like the backup). Worked out by the rules themselves: a fold as if this computer had taken it over (by
   *  `actorId` if at Manage level, else by the person who restored). Nothing is saved. `now`/`after`: the record as it is here now
   *  and as it would be after taking it over.
   *  B385 (final normal-use round 5): only a change whose own effect is really lost: the record after taking it over is the same with
   *  and without that change (a change that had seen newer work from the restoring computer stays after the restore, B246, and is kept:
   *  it is named by restoreKeepsHere instead, never as set back). */
  restoreSetsBackHere(save: string, actorId?: string): SetBackHere[] { return this.restoreLook(save, actorId).lost; }
  /** B385: this computer's own changes the restore didn't know that taking it over KEEPS (they stay on top of the restore), on records the
   *  restore sets back, so the box adds up ("sets back Gauze to 30" + "Pia's restock of 5 stays: it ends at 35"). */
  restoreKeepsHere(save: string, actorId?: string): SetBackHere[] { return this.restoreLook(save, actorId).kept; }
  /** B387 (final normal-use round 5): every change made after the backup (on any computer, by anyone) whose effect the restore `save`
   *  undoes: on the computer that restored (the restore preview's copy: `backupIds` = the backup's own changes) or on a computer where
   *  it waits (the changes dated after the backup was made, `backupAt` in the restore's note; this computer's own changes the restore
   *  didn't know are restoreSetsBackHere's). Each with the record now and after. Nothing is saved; restore itself is unchanged. */
  restoreUndoes(save: string, actorId?: string, backupIds?: ReadonlySet<string>): SetBackHere[] { return this.restoreLook(save, actorId, backupIds).undone; }
  /** B402 (final normal-use round 6): how many changes after the backup were too many to work out one by one (none of them is listed as
   *  undone, set back or kept: the box says it can't list every change). 0: every change was worked out. */
  restoreUnsure(save: string, actorId?: string, backupIds?: ReadonlySet<string>): number { return this.restoreLook(save, actorId, backupIds).unsure ?? 0; }
  /** B403 (final normal-use round 7): the records whose later changes weren't worked out one by one (restoreUnsure), each named with who
   *  made how many of them (on which computer) and the record now and after taking the restore over. */
  restoreUnsureRecords(save: string, actorId?: string, backupIds?: ReadonlySet<string>): UnsureRecord[] { return this.restoreLook(save, actorId, backupIds).unsureRecs ?? []; }
  /** Q79 = A (B391, B392): the changes kept here now that the rules will REFUSE once this computer takes the waiting restore `save` over
   *  (a count refused by the near-name rule because the restore lets a controlled drug count here; a move refused because B246 places
   *  this computer's own work before the restore). Worked out as restoreSetsBackHere: a fold as if it had been taken over (by `actorId`
   *  if at Manage level, else by the person who restored), compared with what is refused now. Nothing is saved; the take-over is
   *  unchanged. One entry per save (its main part: a register line before the stock change saved with it), in time order. */
  restoreRefusesHere(save: string, actorId?: string): RefusedAfter[] {
    const dv = this.o.device;
    if (!dv || this.o.real !== true) return [];
    const h = this.held.find(x => x.save === save && !x.never);
    if (!h) return [];
    const key = `${save}|${actorId ?? ""}|${this.changes.size}|${this.lastAt}`;
    if (this.refusesCache && this.refusesCache.key === key) return this.refusesCache.out;
    const all = this.foreign.size ? [...this.changes.values()].filter(c => !this.foreign.has(c.messageId)) : [...this.changes.values()];
    const actor = actorId ? this.get("person", actorId) : undefined;
    const by = actor && actor.state === "Active" && can(actor.level, "changeSettings") ? actor.id : h.by;
    const at = Math.max(this.now(), this.lastAt + 1, this.heldMax <= this.now() + FUTURE_MS ? this.heldMax + 1 : 0);
    const acc = this.marked(makeChange({ recordType: "event", op: "create", data: { what: "accepted a restore", save, from: h.device ?? null, restoredBy: h.by }, by, at, device: dv }));
    const a2 = [...all, acc];
    const held2 = new Set(this.heldRestores(a2, this.restoreAnswers(a2)).flatMap(x => x.messageIds));
    const after = this.ruled(held2.size ? a2.filter(c => !held2.has(c.messageId)) : a2).refused;
    const parts = new Set(h.messageIds);
    const fresh = after.filter(r => !this.refusedIds.has(r.change.messageId) && !parts.has(r.change.messageId) && r.change.messageId !== acc.messageId);
    const RANK: Record<string, number> = { cdline: 0, cddecision: 1, line: 2 };
    const saves = new Map<string, typeof fresh>();
    for (const r of fresh) { const k = saveOf(r.change) ?? r.change.messageId; const l = saves.get(k); if (l) l.push(r); else saves.set(k, [r]); }
    const out: RefusedAfter[] = [...saves.values()].map(g => {
      const main = [...g].sort((x, y) => (RANK[x.change.recordType] ?? 3) - (RANK[y.change.recordType] ?? 3) || x.change.at - y.change.at)[0];
      const why = (g.find(r => !/^part of one save/.test(r.why)) ?? main).why;
      const c = main.change;
      return { messageId: c.messageId, recordType: c.recordType, recordId: c.recordId, op: c.op, by: c.by, at: c.at, device: c.device, data: { ...(c.data ?? {}) }, why, mine: c.device === dv, now: this.get(c.recordType, c.recordId) };
    }).sort((x, y) => x.at - y.at);
    this.refusesCache = { key, out };
    return out;
  }
  private refusesCache: { key: string; out: RefusedAfter[] } | null = null;
  private restoreLook(save: string, actorId?: string, backupIds?: ReadonlySet<string>): { lost: SetBackHere[]; kept: SetBackHere[]; undone: SetBackHere[]; unsure?: number; unsureRecs?: UnsureRecord[] } {
    const none = { lost: [] as SetBackHere[], kept: [] as SetBackHere[], undone: [] as SetBackHere[] };
    const dv = this.o.device;
    if (!dv || this.o.real !== true) return none;
    const key = `${save}|${actorId ?? ""}|${this.changes.size}|${this.lastAt}|${backupIds ? backupIds.size : -1}`;
    if (this.setBackCache && this.setBackCache.key === key) return this.setBackCache.out;
    const out = this.workOutLook(save, dv, actorId, backupIds) ?? none;
    this.setBackCache = { key, out };
    return out;
  }
  private workOutLook(save: string, dv: string, actorId?: string, backupIds?: ReadonlySet<string>): { lost: SetBackHere[]; kept: SetBackHere[]; undone: SetBackHere[]; unsure?: number; unsureRecs?: UnsureRecord[] } | null {
    const h = this.held.find(x => x.save === save && !x.never);
    const all = this.foreign.size ? [...this.changes.values()].filter(c => !this.foreign.has(c.messageId)) : [...this.changes.values()];
    const ids = h ? new Set(h.messageIds) : null;
    const parts = ids ? all.filter(c => ids.has(c.messageId)) : all.filter(c => saveOf(c) === save);
    const ev = parts.find(isRestoreEvent);
    if (!ev || (!h && (this.refusedIds.has(ev.messageId) || this.held.some(x => x.save === save)))) return null;   // a restore that counts here, or one waiting
    const partIds = new Set(parts.map(c => c.messageId));
    const seen = (ev as { seen?: Record<string, number> }).seen;
    const recKey = (c: { recordType: string; recordId: string }) => c.recordType + "|" + c.recordId;
    const targets = new Set(parts.filter(c => c !== ev).map(recKey));
    const backupAt = Number(ev.data.backupAt);
    const OPS = new Set(["delta", "count", "set", "archive", "restore"]);
    const base = all.filter(c => !partIds.has(c.messageId) && !this.refusedIds.has(c.messageId) && c.by !== "system" && c.by !== "setup" && c.recordType !== "event"
      && OPS.has(c.op) && targets.has(recKey(c)));
    // B377: made here while the restore waited, unseen by it
    const isMine = (c: Change) => !!h && c.device === dv && deviceOfId(c.messageId) === dv && !(seen && Number(seen[dv]) >= c.at);
    const afterBackup = (c: Change) => backupIds ? !backupIds.has(c.messageId) : Number.isFinite(backupAt) && c.at > backupAt;
    const cands = base.filter(c => isMine(c) || afterBackup(c));
    if (!cands.length) return null;
    // the world after the restore counts here (taken over, or as made here) and before it (now)
    let acc: Change[] = [];
    if (h) {
      const actor = actorId ? this.get("person", actorId) : undefined;
      const by = actor && actor.state === "Active" && can(actor.level, "changeSettings") ? actor.id : h.by;
      const at = Math.max(this.now(), this.lastAt + 1, this.heldMax <= this.now() + FUTURE_MS ? this.heldMax + 1 : 0);
      acc = [this.marked(makeChange({ recordType: "event", op: "create", data: { what: "accepted a restore", save, from: h.device ?? null, restoredBy: h.by }, by, at, device: dv }))];
    }
    const world = (drop: ReadonlySet<string>): Tables => {
      const a2 = [...all, ...acc].filter(c => !drop.has(c.messageId));
      const held2 = new Set(this.heldRestores(a2, this.restoreAnswers(a2)).flatMap(x => x.messageIds));
      return this.ruled(held2.size ? a2.filter(c => !held2.has(c.messageId)) : a2).records;
    };
    const now = h ? this.folded.records : world(partIds);
    const after = h ? world(new Set()) : this.folded.records;
    const plain = (r: StoredRecord | undefined) => { if (!r) return null; const { changedAt, changedBy, ...rest } = r as StoredRecord & Record<string, unknown>; void changedAt; void changedBy; return JSON.stringify(rest); };
    const rec = (t: Tables, c: Change) => t.get(c.recordType)?.get(c.recordId);
    // a change's own effect: the fields it changes (a stock change or a count: the number; an archive: the state), never the notes it
    // leaves beside them (when the line was last counted, and by whom: a restore leaves those)
    const own = (c: Change, r: StoredRecord | undefined) => { if (!r) return null; const d = (c.data ?? {}) as Record<string, unknown>;
      const ks = c.op === "delta" ? [typeof d.field === "string" ? d.field : "qty"] : c.op === "count" ? ["qty"] : c.op === "set" ? Object.keys(d) : ["state"];
      return JSON.stringify(ks.map(k => (r as Record<string, unknown>)[k] ?? null)); };
    // a change goes with its whole save (a move is two parts): left out together, never half a save
    const bySave = new Map<string, string[]>();
    for (const c of all) { const k = saveOf(c); if (k) { const l = bySave.get(k); if (l) l.push(c.messageId); else bySave.set(k, [c.messageId]); } }
    const saveIds = (c: Change) => { const k = saveOf(c); return k ? bySave.get(k) ?? [c.messageId] : [c.messageId]; };
    const none = world(new Set(cands.flatMap(saveIds)));
    const groups = new Map<string, Change[]>();
    for (const c of cands) { const k = recKey(c); const l = groups.get(k); if (l) l.push(c); else groups.set(k, [c]); }
    // B403 (final normal-use round 7): an ordinary busy day (about 50 changes after the backup) is worked out change by change: up to
    // LOOK_FOLDS folds, records with the fewest changes first, and never past LOOK_MS (a safety valve for very large data). A record past
    // that is never guessed (B402), but still named: who made how many later changes on it, and its number now and after (unsureRecs).
    let budget = LOOK_FOLDS; const t0 = Date.now();
    const res = { lost: [] as SetBackHere[], kept: [] as SetBackHere[], undone: [] as SetBackHere[], unsure: 0, unsureRecs: [] as UnsureRecord[] };
    const order = [...groups.values()], put = new Map<Change[], { lost: SetBackHere[]; kept: SetBackHere[]; undone: SetBackHere[] }>();
    for (const g of [...order].sort((x, y) => x.length - y.length)) {
      const out = { lost: [] as SetBackHere[], kept: [] as SetBackHere[], undone: [] as SetBackHere[] }; put.set(g, out);
      const a = plain(rec(after, g[0])), n = plain(rec(now, g[0]));
      if (a === n) continue;   // the record doesn't change: nothing to tell
      if (g.length > 1 && budget >= g.length && Date.now() - t0 > LOOK_MS) budget = 0;   // B403: too slow here: the rest is named, not worked out
      if (g.length > 1 && budget < g.length) {
        const who = new Map<string, UnsureRecord["who"][number]>();
        for (const c of g) { const k = c.by + "|" + String(c.device ?? ""); const w = who.get(k); if (w) w.n++; else who.set(k, { by: c.by, device: c.device, n: 1, mine: isMine(c) }); }
        res.unsureRecs.push({ recordType: g[0].recordType, recordId: g[0].recordId, n: g.length, who: [...who.values()], now: rec(now, g[0]), after: rec(after, g[0]) });
      }
      // B402 (final normal-use round 6): beyond the budget, a record with more than one such change was judged with all of them left out
      // at once; changes that cancel out (+4 −6 +2) then made work that stays look undone, and the box told people to enter it again.
      // Now those changes are never guessed: they are counted (`unsure`) and the box says it can't list every change.
      if (g.length > 1 && budget < g.length) { res.unsure += g.length; continue; }
      for (const c of g) {
        const without = g.length > 1 ? (budget--, world(new Set(saveIds(c)))) : none;
        const lost = own(c, rec(without, c)) === own(c, rec(after, c));
        const x: SetBackHere = { messageId: c.messageId, recordType: c.recordType, recordId: c.recordId, op: c.op, by: c.by, at: c.at, device: c.device, data: { ...(c.data ?? {}) }, now: rec(now, c), after: rec(after, c) };
        if (isMine(c)) (lost ? out.lost : out.kept).push(x);
        else if (lost) out.undone.push(x);
      }
    }
    for (const g of order) { const o = put.get(g); if (o) { res.lost.push(...o.lost); res.kept.push(...o.kept); res.undone.push(...o.undone); } }   // in time order, as before
    return res;
  }
  private setBackCache: { key: string; out: { lost: SetBackHere[]; kept: SetBackHere[]; undone: SetBackHere[]; unsure?: number; unsureRecs?: UnsureRecord[] } } | null = null;
  /** B166: someone at Manage level on this computer takes the other computer's restore: from now on it counts here too. */
  acceptRestore(actor: StoredRecord, save: string) { return this.answerRestore(actor, save, "accepted a restore"); }
  /** B166: someone at Manage level on this computer refuses it: it never counts here; the refusal is logged (and reaches the other computer). */
  refuseRestore(actor: StoredRecord, save: string) { return this.answerRestore(actor, save, "refused a restore"); }
  /** Q67 = A: restores refused on this computer (Settings › Sharing offers to take each over, which settles "apart"). */
  refusedRestores(): WaitingRestore[] { return this.held.filter(h => h.refused && !h.never).map(({ refused, never, ...h }) => ({ ...h, messageIds: [...h.messageIds] })); }
  /** Q67 = A: the computers are apart because a restore was refused (and not settled): who refused, whose restore, its date. Shown on
   *  both computers' Home (and by every other computer sharing the folder). Null when not apart. */
  apartBecause(): (Apart & { text: string; here: "refused" | "restored" | "other" }) | null {
    if (this.o.real !== true) return null;
    const out = new Set(this.folded.refused.map(r => r.change.messageId));
    const a = apartIn([...this.changes.values()].filter(c => !out.has(c.messageId)));
    if (!a) return null;
    return { ...a, here: a.refusedOn === this.o.device ? "refused" : a.restoredOn === this.o.device ? "restored" : "other", text: this.apartText(a, this.folded.records) };
  }
  private apartText(a: Apart, t: Tables): string {
    const name = (id: string) => String(t.get("person")?.get(id)?.name ?? "Someone");
    const tz = String(t.get("settings")?.get("base")?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone);
    let day = ""; try { day = formatCalendarDate(todayIn(tz, a.date), "long"); } catch { day = new Date(a.date).toISOString().slice(0, 10); }
    // B381 (final normal-use round 4): one person refused their own restore (one person set up both Macs): the computers are named
    if (a.by === a.restoreOf && a.refusedOn && a.restoredOn && a.refusedOn !== a.restoredOn) {
      const on = this.computerName(a.refusedOn), from = this.computerName(a.restoredOn);
      return `${name(a.by)} refused, on ${on}, the restore of ${day} made on ${from} — the computers are apart. Settled when it is taken over on ${on} (Settings › Sharing) or today's backup is restored on ${from}.`;
    }
    return `${name(a.by)} refused ${name(a.restoreOf)}'s restore of ${day} — the computers are apart. Settled when ${name(a.by)} takes it over (Settings › Sharing) or ${name(a.restoreOf)} restores today's backup.`;
  }
  /** A computer in plain words: “this computer”, or by who set it up (failing that, who made most changes on it): “Mara Example's
   *  computer”. B381 (final normal-use round 4): when one person set up more than one computer, they are told apart: “Mara Example's
   *  other computer” (the one that isn't this one, when she set up two), else “Mara Example's second computer” (in the order they were
   *  set up). Unknown: “another computer”. */
  computerName(device?: string): string {
    if (!device) return "another computer";
    if (device === this.o.device) return "this computer";
    if (!this.owners || this.owners.size !== this.changes.size) {
      const set = new Map<string, { who: string; at: number }>(), count = new Map<string, Map<string, number>>(), first = new Map<string, number>();
      for (const c of this.changes.values()) {
        const dv = c.device; if (typeof dv !== "string" || dv === REPAIR_DEVICE || dv === LEGACY_DEVICE) continue;
        if (!((first.get(dv) ?? Infinity) <= c.at)) first.set(dv, c.at);
        if (c.recordType === "event" && c.op === "create" && c.data?.what === "this computer set up") { const who = String(c.data.personId ?? c.by); const s = set.get(dv); if (!s || c.at < s.at) set.set(dv, { who, at: c.at }); }
        if (c.by && c.by !== "system" && c.by !== "setup") { let m = count.get(dv); if (!m) count.set(dv, m = new Map()); m.set(c.by, (m.get(c.by) ?? 0) + 1); }
      }
      const own = new Map<string, { who: string; at: number }>();
      for (const dv of first.keys()) { const s = set.get(dv); const who = s ? s.who : [...(count.get(dv) ?? new Map<string, number>()).entries()].sort((a, b) => b[1] - a[1])[0]?.[0]; if (who) own.set(dv, { who, at: s ? s.at : first.get(dv)! }); }
      this.owners = { size: this.changes.size, own };
    }
    const o = this.owners.own.get(device); const p = o ? this.get("person", o.who) : undefined;
    if (!o || !p || !p.name) return "another computer";
    const name = String(p.name);
    const same = [...this.owners.own.entries()].filter(([, x]) => x.who === o.who).sort((a, b) => a[1].at - b[1].at || (a[0] < b[0] ? -1 : 1)).map(([dv]) => dv);
    if (same.length < 2) return `${name}'s computer`;
    if (same.length === 2 && this.o.device && same.includes(this.o.device)) return `${name}'s other computer`;
    const ORD = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth"];
    const i = same.indexOf(device);
    return ORD[i] ? `${name}'s ${ORD[i]} computer` : `${name}'s computer no. ${i + 1}`;
  }
  private owners: { size: number; own: Map<string, { who: string; at: number }> } | null = null;
  private async answerRestore(actor: StoredRecord, save: string, what: string): Promise<void> {
    const me = this.get("person", actor.id);
    if (!me || me.state !== "Active" || !can(me.level, "changeSettings")) throw new DoorError("Only someone at Manage level takes or refuses a restore from another computer.");
    const h = this.held.find(x => x.save === save && !x.never && (!x.refused || what === "accepted a restore"));   // Q67: a refused one can be taken over later
    if (!h) throw new DoorError("That restore isn't waiting any more.");
    await this.apply({ recordType: "event", op: "create", data: { what, save, from: h.device ?? null, restoredBy: h.by }, by: me.id });
  }
  private refusedIds = new Set<string>();
  /** B116 (Q51 = A): changes kept although the person had lost the right at that moment, until someone marks them checked. */
  toCheckAfterLoss(): CheckAfterLoss[] { return this.folded.toCheck; }
  /** Q71 = A: two people who archived (or lowered) each other while the computers were apart: neither change counts, both stay as they
   *  were. Every Manage person sees "X and Y archived each other while the computers were apart: decide" until one of them is archived,
   *  restored or given another level by someone who had both changes, or a Manage person marks it decided (settleMutual). */
  mutualArchives(): (MutualTake & { aName: string; bName: string; text: string })[] {
    return this.folded.mutual.map(m => { const aName = String(this.get("person", m.a)?.name ?? m.a), bName = String(this.get("person", m.b)?.name ?? m.b);
      return { ...m, aName, bName, text: `${aName} and ${bName} archived each other while the computers were apart: decide` }; });
  }
  /** Q71: a Manage person decides that both stay as they are (the note goes on every computer). Archiving one of them again does it too. */
  async settleMutual(actor: StoredRecord, key: string): Promise<void> {
    const me = this.get("person", actor.id);
    if (!me || me.state !== "Active" || !can(me.level, "changeSettings")) throw new DoorError("Only someone at Manage level decides this.");
    if (!this.folded.mutual.some(m => m.key === key)) throw new DoorError("That has already been decided.");
    await this.apply({ recordType: "event", op: "create", data: { what: MUTUAL_DECIDED, key }, by: me.id }, { mustKeep: true });
  }
  /** B82: what the rules left out on this computer (real side), and what arrived broken; newest last. */
  refused(): Refusal[] {
    const done = new Set(this.folded.settled ?? []);   // B378
    const r = this.folded.refused.map(({ change: c, why }) => ({ messageId: c.messageId, by: c.by, recordType: c.recordType, op: c.op, at: c.at, why, device: c.device, ...(done.has(c.messageId) ? { settled: true } : {}) }));
    const more = [...(this.refusalsMore ? [{ messageId: "refusals-more", by: "", recordType: "", op: "", at: 0, why: `${this.refusalsMore} more refused changes (not listed one by one)` }] : []),
      ...(this.junkMore ? [{ messageId: "junk-more", by: "", recordType: "", op: "", at: 0, why: `${this.junkMore} more lines in the shared folder that aren't changes or are over the limits (not listed one by one)` }] : [])];
    return [...this.refusals, ...this.junk, ...r, ...more].sort((a, b) => a.at - b.at);
  }
  /** B158: junk refusals (lines that aren't changes, or over the limits), the newest 200, and how many more there were. */
  junk: Refusal[] = [];
  junkMore = 0;
  refusalsMore = 0;
  /** B81: stored messages that could not be used (from an older bug); kept, never folded. */
  setAside: Change[] = [];
  /** B82: changes from other computers this one refused (newest last, at most 200). */
  refusals: Refusal[] = [];
  /** B84: changes from other computers dated more than FUTURE_MS (B383: 20 minutes) ahead of this clock; they wait. */
  later = 0;
  device(): string | undefined { return this.o.device; }
  isReal(): boolean { return this.o.real === true; }
  private syncing: Promise<void> | null = null;
  private again = false;
  /** The activity log, newest first (F4). Read-only: there is no way to edit or remove an entry. */
  /** B121: a refused change is not in the log: it never happened. */
  log(): readonly LogEntry[] { if (!this.logCache) this.logCache = deepFreeze(buildLog([...[...this.changes.values()].filter(c => !this.refusedIds.has(c.messageId)), ...this.folded.repairs])); return this.logCache; }   // B292: with the rules' own repairs
  private emit() { for (const f of this.listeners) f(); }
  subscribe(f: () => void): () => void { this.listeners.add(f); return () => this.listeners.delete(f); }

  status(): DoorStatus { return { ...this.st }; }

  // B37: the screens keep a save button locked while anything is queued or saving (busy), and for a moment after something
  // was really saved (saved() went up), so a double click can't save twice; a refusal (nothing saved) unlocks at once.
  private busyN = 0; private savedN = 0;
  busy(): number { return this.busyN; }
  saved(): number { return this.savedN; }
  /** Counts a queued change from the moment it is asked for; call the returned function when it is done. */
  hold(): () => void { this.busyN++; let open = true; return () => { if (open) { open = false; this.busyN--; } }; }
  private async counted<T>(fn: () => Promise<T>): Promise<T> { const done = this.hold(); try { const r = await fn(); this.savedN++; return r; } finally { done(); } }
  /** `mustKeep` (B245, B248): the change is first checked with the rules against everything here, as the other computers will
   *  check it; if they would refuse it, nothing is saved and a DoorError says why. */
  apply(p: Parameters<Door["_apply"]>[0], o: SaveOptions = {}) { return this.counted(() => this._apply(p, o)); }
  /** B506: the lines that were deleted in the same save as this item's last delete (archive), so "Bring back" returns exactly them. */
  deletedWithItem(itemId: string): string[] {
    let last: Change | undefined;
    for (const c of this.changes.values()) if (c.recordType === "item" && c.recordId === itemId && c.op === "archive" && (!last || c.at > last.at)) last = c;
    const save = (last as { save?: string } | undefined)?.save;
    if (!save) return [];
    return [...this.changes.values()].filter(c => c.recordType === "line" && c.op === "archive" && (c as { save?: string }).save === save && this.get("line", c.recordId)?.itemId === itemId).map(c => c.recordId);
  }

  applyAll(ps: Parameters<Door["_applyAll"]>[0], o: SaveOptions = {}) { return this.counted(() => this._applyAll(ps, o)); }
  /** B245: why the rules would refuse these new changes here (the first reason), or null. Real side only. */
  private ruledOut(cs: Change[]): string | null {
    if (this.o.real !== true) return null;
    const held = new Set(this.held.flatMap(h => h.messageIds));
    const all = [...this.changes.values()].filter(c => !held.has(c.messageId)); for (const c of cs) all.push(c);
    const ids = new Set(cs.map(c => c.messageId));
    const bad = fold(this.foreign.size ? all.filter(c => !this.foreign.has(c.messageId)) : all, undefined, { rules: true }).refused.find(r => ids.has(r.change.messageId));
    return bad ? bad.why : null;
  }

  /**
   * Q32 = B (B66): a restore that keeps every log entry. It works out how each record looked in the backup and adds
   * ordinary changes that set it back (fields, Active / Archived; a record deleted since is made again; a record made
   * since is archived, never deleted). Register lines, doctors' decisions and stock takes are never touched (F11.1, F12.8),
   * nor the log itself. One save, all or nothing; with a server, these changes reach every computer (Q30).
   * Returns how many records were set back. `keep` is never archived (the person restoring).
   */
  async rollBackTo(changes: Change[], fromVersion: number, by: string, note: Record<string, unknown>, keep: string[] = []): Promise<number> {
    if (!Number.isInteger(fromVersion) || fromVersion < 0 || fromVersion > SCHEMA_VERSION) throw new DoorError("This backup is damaged. Refused: nothing was changed.");
    let cs = changes;
    for (let v = fromVersion; v < SCHEMA_VERSION; v++) cs = MIGRATIONS[v](cs);
    const want = this.backupState(cs), have = this.folded.records;
    const msgs: { recordType: string; recordId?: string; op: ChangeOp; data?: Record<string, unknown>; by: string }[] = [];
    const touched = new Set<string>();
    // B123: a controlled drug's amounts and places are the register's: a restore leaves its stock lines as they are
    const cd = new Set([...(have.get("item")?.values() ?? []), ...(want.get("item")?.values() ?? [])].filter(i => i.controlled === true).map(i => i.id));
    const cdLine = (t: string, r: StoredRecord | undefined) => t === "line" && !!r && cd.has(String(r.itemId));
    for (const t of new Set([...want.keys(), ...have.keys()])) {
      // B245: what only the Head Doctor decides is never set back: import rows waiting for her, and controlled drugs (their mark,
      // their details, their state); so the rest of the restore is never refused because of them
      if (FROZEN.has(t) || t === "event" || t === "importwait" || isLibraryType(t)) continue;   // MD5: a restore leaves the Library as it is
      const W = want.get(t) ?? new Map(), H = have.get(t) ?? new Map();
      for (const [id, w] of W) {
        const h = H.get(id), wd = fieldsOf(t, w);
        if (t === "item" && cd.has(id)) continue;   // B245
        if (cdLine(t, w) || cdLine(t, h)) { if (!h) { msgs.push({ recordType: t, recordId: id, op: "create", data: { ...wd, qty: 0 }, by }); touched.add(t + id); } continue; }
        if (!h) { msgs.push({ recordType: t, recordId: id, op: "create", data: wd, by }); if (w.state === "Archived") msgs.push({ recordType: t, recordId: id, op: "archive", by }); touched.add(t + id); continue; }
        const hd = fieldsOf(t, h), diff: Record<string, unknown> = {};
        for (const k of new Set([...Object.keys(wd), ...Object.keys(hd)])) if (!sameValue(wd[k], hd[k])) diff[k] = wd[k] ?? null;
        if (Object.keys(diff).length) { msgs.push({ recordType: t, recordId: id, op: "set", data: diff, by }); touched.add(t + id); }
        if (w.state !== h.state) {
          if (t === "person" && w.state !== "Active" && mayApprove(h)) continue;   // B124: a restore never archives a doctor who may approve
          // B124: someone coming back doesn't bring the doctors' right (or the Head mark) with them
          if (t === "person" && w.state === "Active" && (h.cdRight === true || h.headDoctor === true)) msgs.push({ recordType: t, recordId: id, op: "set", data: { cdRight: false, headDoctor: false }, by });
          msgs.push({ recordType: t, recordId: id, op: w.state === "Active" ? "restore" : "archive", by }); touched.add(t + id);
        }
      }
      for (const [id, h] of H) if (!W.has(id) && h.state === "Active" && !keep.includes(id) && !cdLine(t, h) && !(t === "item" && cd.has(id)) && !(t === "person" && mayApprove(h))) { msgs.push({ recordType: t, recordId: id, op: "archive", data: { reason: "restore" }, by }); touched.add(t + id); }
    }
    msgs.push({ recordType: "event", op: "create", data: { what: "restored a backup", records: touched.size, ...note }, by });
    await this.applyAll(msgs, { mustKeep: true });   // B245: a restore the rules would refuse is never saved, and says why
    return touched.size;
  }
  /**
   * B305, B306 (hostile round 7): how the records looked in a backup, as THIS computer showed them: the rules' fold with this
   * computer's old-program boundary, without what it leaves out (changes the rules refuse here, extra parts of a save, and restores of
   * other computers it holds or refused), so a restore never brings back a refused or forged change, nor a restore this computer kept
   * apart from. Changes it doesn't hold are checked by the rules together with what it holds. Changes without a computer's name (what
   * the restore adds itself so people, controlled drugs and import rows stay as they are now, and old migration lines) are applied
   * after, in time order.
   */
  private backupState(cs: Change[]): Tables {
    // B384 (final normal-use round 4): the changes the rules refused here are no longer taken out before the fold but refused in it
    // (fold `refuse`): they took part in how the rules decided the other changes (after a lock-out race of three Managers, leaving one
    // out turned a kept archive into a refusal), so a backup made a minute ago was read differently from what this computer shows, and
    // restoring it brought back an archived doctor and archived an item that was in it. Restores kept apart and foreign parts, which
    // this computer's fold never holds, are still taken out.
    const pre = new Set(this.folded.refused.map(r => r.change.messageId));
    const out = new Set<string>([...this.refusedIds].filter(id => !pre.has(id)));
    const answers = this.restoreAnswers([...this.changes.values()], new Set(this.held.flatMap(h => h.messageIds)));
    for (const h of this.heldRestores(cs.filter(c => !shapeProblem(c)), answers)) for (const id of h.messageIds) out.add(id);
    const named = cs.filter(c => !out.has(c.messageId) && typeof c.device === "string");
    const bare = cs.filter(c => !out.has(c.messageId) && typeof c.device !== "string");
    if (this.o.real !== true) return fold([...named.filter(c => !pre.has(c.messageId)), ...bare]).records;
    // a change of the backup this computer doesn't hold: the rules decide it together with everything kept here
    const unknown = named.filter(c => !this.changes.has(c.messageId));
    if (unknown.length) {
      const ids = new Set(unknown.map(c => c.messageId));
      const kept = [...this.changes.values()].filter(c => !this.refusedIds.has(c.messageId) && !ids.has(c.messageId));
      for (const r of this.ruled([...kept, ...unknown.filter(c => !shapeProblem(c))]).refused) if (ids.has(r.change.messageId)) out.add(r.change.messageId);
    }
    const base = named.filter(c => !out.has(c.messageId));
    const t = this.ruled(base, pre).records;
    let country = ""; try { country = baseCountry([...base, ...bare]); } catch { country = ""; }
    let sortedBare: Change[] = []; try { sortedBare = bare.filter(c => !shapeProblem(c)).sort(changeOrder); } catch { sortedBare = []; }
    for (const c of sortedBare) { try { step(t, c, country); } catch { /* B149: a change that can't be used changes nothing */ } }
    return t;
  }
  /** B305 (hostile round 7): a copy of this computer's data for a dry run (the restore preview): the same changes, and the same view
   *  of them (restores taken or held here, extra parts left out, changes claiming this computer it never made, its old-program
   *  boundary), with no folder. Nothing done on the copy reaches this computer. */
  async previewCopy(backend: Backend = new MemoryBackend()): Promise<Door> {
    await backend.replaceAll([...this.changes.values()], { outbox: [], meta: { schemaVersion: SCHEMA_VERSION, seeded: true, takenRestores: [...this.taken], foreignIds: [...this.foreign], cloneIds: [...this.cloneIds], own: { ...this.own }, ...(Number.isFinite(this.lb) ? { legacyBefore: this.lb } : {}) } });
    return Door.open({ backend, transport: null, device: this.o.device, now: this.o.now, real: this.o.real });
  }
  records(type: string): StoredRecord[] { return [...(this.folded.records.get(type)?.values() ?? [])]; }
  get(type: string, id: string): StoredRecord | undefined { return this.folded.records.get(type)?.get(id); }
  flags(): CountFlag[] { return this.folded.flags; }
  messages(): Change[] { return [...this.changes.values()]; }
  waiting(): Change[] { return [...this.outbox].map(id => this.changes.get(id)!).filter(Boolean); }

  // Things that belong to this computer only (passwords' check values, "stay signed in"). Never sent to a server.
  local<T = unknown>(key: string): T | undefined { const v = this.meta["local:" + key]; return v == null ? undefined : (v as T); }
  async setLocal(key: string, value: unknown): Promise<void> {
    try { await this.o.backend.setMeta({ ["local:" + key]: value ?? null }); }
    catch { throw new DoorError("Not saved. This computer couldn't store it, so nothing was changed."); }
    this.meta["local:" + key] = value ?? null;
    this.emit();
  }
  now(): Moment { return this.o.now ? this.o.now() : Date.now(); }
  /** B80: two changes saved in the same millisecond were put in order by their random id, so “add a person” could come after
   *  “set the profession” and wipe it. Each new change here is now at least 1 ms after the last one this computer made. */
  lastAt = 0;
  private nextAt(n: number, ps: { recordType: string; recordId?: string; data?: Record<string, unknown>; by: string }[] = []): Moment {
    // B247: never before what the change builds on here (the records it changes or names, and the person making it), whatever
    // this computer's clock says: a clock a few minutes behind can't date an answer before the request it answers
    let dep = 0;
    const look = (v: unknown) => { if (typeof v === "string") { const t = this.stamps.get(v); if (t !== undefined && t > dep) dep = t; } };
    for (const p of ps) {
      look(p.by); if (p.recordId) look(p.recordId);
      const tk = this.takesAt.get(p.by); if (tk !== undefined && tk > dep && tk <= this.now() + FUTURE_MS) dep = tk;   // B309
      if (p.recordType === "person" && p.recordId && p.recordId !== p.by) { const mk = this.madeAt.get(p.recordId); if (mk !== undefined && mk > dep && mk <= this.now() + FUTURE_MS) dep = mk; }   // B365
      for (const v of Object.values(p.data ?? {})) { if (Array.isArray(v)) { for (const x of v.slice(0, 200)) look(x); } else look(v); }
    }
    // B373 (final normal-use round 3): and after the newest change this computer holds, whatever record and whoever made it (B84: a new
    // change comes after everything it has seen), as long as that change is at most FUTURE_MS (B383: 20 minutes, two clocks each up to 10
    // minutes off) ahead of this clock (B121: one further ahead never moves it). So a computer whose clock is a few minutes behind never dates a change before work it had already seen
    // (a doctor approving, the Head Doctor marking, a query, a count, who is Head Doctor), and the rules never refuse that work
    const limit = this.now() + FUTURE_MS;
    let held = this.heldMax <= limit ? this.heldMax : -1;
    if (held < 0) for (const c of this.changes.values()) if (c.at <= limit && c.at > held) held = c.at;
    if (held > dep) dep = held;
    const at = Math.max(this.now(), this.lastAt + 1, dep + 1);
    this.lastAt = at + n - 1;
    return at;
  }

  /** Saves one change. Throws DoorError if this computer couldn't store it; then nothing changed. */
  private async _apply(p: { recordType: string; recordId?: string; op: ChangeOp; data?: Record<string, unknown>; by: string }, o: SaveOptions = {}): Promise<Change> {
    tooLong(p.data);
    const c = this.marked(makeChange({ ...this.stamped(p), at: this.nextAt(1, [p]), device: this.o.device }));
    tooBig(c);
    if (o.mustKeep) { const why = this.ruledOut([c]); if (why) throw new DoorError(`Refused: ${why}. Nothing was saved.`); }
    try {
      await this.commitOwn([c]);
    } catch (e) {
      this.st.error = "Not saved. This computer couldn't store the change, so nothing was changed.";
      this.emit();
      throw new DoorError(this.st.error);
    }
    this.st.error = null;
    this.changes.set(c.messageId, frozen(c));
    this.outbox.add(c.messageId);
    await this.ownWrote([c]);
    this.st.waiting = this.outbox.size;
    this.refold();
    this.emit();
    if (this.o.transport && this.o.transport.online()) void this.sync();
    return c;
  }

  /** Stores this computer's own new changes. B285: the first one fixes the old-program boundary, if not known yet. B283 (asked by
   *  the people fixer): a change dated after this clock (it rests on something newer, B247) keeps the time it was really stored here
   *  (arrivedAt). Those marks are written in the same write as the changes, so a crash never leaves the changes without them. Throws when nothing could be stored. */
  private async commitOwn(cs: Change[]): Promise<void> {
    const meta: Record<string, unknown> = {}; const now = this.now();
    let lb = this.lb; if (lb === Infinity && this.o.device && cs.length) { lb = cs[0].at; for (const c of cs) if (c.at < lb) lb = c.at; meta.legacyBefore = lb; }
    let arrived: Record<string, number> | null = null;
    for (const c of cs) if (c.at - now > 1000) { if (!arrived) arrived = { ...this.arrivals }; arrived[c.messageId] = now; }
    if (arrived) meta.arrived = arrived;
    if (Object.keys(meta).length) await this.o.backend.commitWithMeta(cs, { toOutbox: true }, meta);   // one write
    else await this.o.backend.commit(cs, { toOutbox: true });
    this.lb = lb; if (arrived) this.arrivals = arrived;
  }

  /** B154: a new change's id names this computer; B155: it carries what this computer had seen of the others. */
  private marked(c: Change): Change {
    if (!this.o.device) return c;
    const out: Change & { seen?: Record<string, number> } = { ...c, messageId: this.o.device + ID_MARK + newRecordId() };
    out.seen = { ...this.seenMark };   // B202: always, even empty: a change with no mark saw nothing
    (out as Change & { format?: number }).format = FORMAT;   // B241
    return out;
  }

  /** B59: a new record is stamped with the base's country (Settings), once, in its own message. */
  private stamped<T extends { op: ChangeOp; data?: Record<string, unknown>; recordType: string }>(p: T): T {
    if (p.op !== "create" || p.recordType === "settings" || (p.data && typeof p.data.country === "string" && p.data.country)) return p;
    const country = String(this.get("settings", "base")?.country ?? "");
    return country ? { ...p, data: { ...(p.data ?? {}), country } } : p;
  }

  /** Saves several changes together: all of them or none (a move is a take here and an add there, F8.2). */
  private async _applyAll(ps: { recordType: string; recordId?: string; op: ChangeOp; data?: Record<string, unknown>; by: string }[], o: SaveOptions = {}): Promise<Change[]> {
    ps.forEach(p => tooLong(p.data));
    const at = this.nextAt(ps.length, ps);
    const cs: Change[] = ps.map((p, i) => this.marked(makeChange({ ...this.stamped(p), at: at + i, device: this.o.device })));     // one after the other, in this order
    // B117: every part names its save and how many parts it has, so the rules keep all of it or none of it, on every computer
    if (cs.length > 1) { const save = cs[0].messageId; for (const c of cs) Object.assign(c, { save, parts: cs.length }); }
    cs.forEach(tooBig);
    if (o.mustKeep) { const why = this.ruledOut(cs); if (why) throw new DoorError(`Refused: ${why}. Nothing was saved.`); }
    try {
      await this.commitOwn(cs);
    } catch (e) {
      this.st.error = "Not saved. This computer couldn't store the change, so nothing was changed.";
      this.emit();
      throw new DoorError(this.st.error);
    }
    this.st.error = null;
    for (const c of cs) { this.changes.set(c.messageId, frozen(c)); this.outbox.add(c.messageId); }
    await this.ownWrote(cs);
    this.st.waiting = this.outbox.size;
    this.refold();
    this.emit();
    if (this.o.transport && this.o.transport.online()) void this.sync();
    return cs;
  }

  /** B79: connect (or drop) the shared folder after opening; what this computer made before is sent on the first sync. */
  setTransport(t: Transport | null, o: { all?: boolean } = {}): Promise<void> {
    this.o.transport = t;
    // B86: a new folder gets this computer's whole history. B332 (hostile round 8): everything it holds that belongs in the shared
    // history, whatever it decided about it here: restores waiting or refused here, parts left out of a restore, and changes refused only
    // because of this computer's answers to restores (every computer reading the folder decides them again with its own answers). Left
    // out: extra parts of a save (B294), changes claiming this computer that it never made (B193: in its own file they would pass for its
    // own), and (B121) changes the rules refuse whatever the answers to restores, unless another part of their save travels (a save
    // travels whole).
    if (t && o.all) for (const id of this.historyToShare()) this.outbox.add(id);
    this.st.server = !t ? "none" : t.online() ? "online" : "offline";
    this.emit();
    return this.sync();
  }
  transport(): Transport | null { return this.o.transport ?? null; }
  /** B337 (hostile round 8): computers whose file is no longer in the folder (retired and tidied away, or lost), with how many of their
   *  changes this computer keeps; their changes are passed on from this computer's file (a computer set up later still gets them). */
  private missing: { device: string; file: string; changes: number }[] = [];
  missingFiles(): { device: string; file: string; changes: number }[] { return this.missing.map(m => ({ ...m })); }
  private relayed = new Set<string>();
  /** B337: after a read of the shared folder, the changes this computer holds that belong in the shared history but are in no file there,
   *  whose own computer's file is gone (or that have no computer's file: the old program's, the migration's), are put in this computer's
   *  waiting list once: they go into its own file as copies passed on, which every computer takes (B205, B303: the own file isn't there).
   *  Returns whether any was added. */
  private relayMissing(t: Transport, read: unknown[]): boolean {
    const ft = t as unknown as { lastListed?: unknown; lastReadWhole?: unknown };
    if (!Array.isArray(ft.lastListed) || !(ft.lastReadWhole instanceof Set)) { this.missing = []; return false; }
    const listed = new Set((ft.lastListed as unknown[]).map(String));
    const whole = [...listed].every(n => (ft.lastReadWhole as Set<string>).has(n));
    const present = new Set<string>(); for (const c of read) { const id = (c as { messageId?: unknown })?.messageId; if (typeof id === "string") present.add(id); }
    const home = (c: Change) => typeof c.device === "string" && c.device !== REPAIR_DEVICE && deviceOfId(c.messageId) === c.device ? c.device + ".changes" : null;
    const gone = new Map<string, number>();
    let want: Change[] = [];
    for (const c of this.changes.values()) {
      const h = home(c);
      if (h && !listed.has(h) && c.device !== this.o.device && !this.refusedIds.has(c.messageId) && !this.cloneIds.has(c.messageId)) gone.set(c.device!, (gone.get(c.device!) ?? 0) + 1);
      if (present.has(c.messageId) || this.relayed.has(c.messageId) || this.outbox.has(c.messageId)) continue;
      if (h ? !listed.has(h) : whole) want.push(c);
    }
    this.missing = [...gone].map(([device, changes]) => ({ device, file: device + ".changes", changes })).sort((a, b) => a.device < b.device ? -1 : 1);
    if (!want.length) return false;
    const share = new Set(this.historyToShare());
    want = want.filter(c => share.has(c.messageId));
    for (const c of want) { this.relayed.add(c.messageId); this.outbox.add(c.messageId); }
    this.st.waiting = this.outbox.size;
    return want.length > 0;
  }
  /** B333: the ids of each save this computer keeps (extra parts left out), by save key; built when first asked in a read. */
  private partsIdx: Map<string, string[]> | null = null;
  private storedParts(key: string): string[] | undefined {
    if (!this.partsIdx) { const m = new Map<string, string[]>(); for (const c of this.changes.values()) { if (this.foreign.has(c.messageId)) continue; const k = saveKey(c); if (!k) continue; const l = m.get(k); if (l) l.push(c.messageId); else m.set(k, [c.messageId]); } this.partsIdx = m; }
    return this.partsIdx.get(key);
  }
  /** B332: the ids a new folder gets (see setTransport). */
  private historyToShare(): string[] {
    const mine = [...this.changes.values()].filter(c => !this.foreign.has(c.messageId) && !this.cloneIds.has(c.messageId));
    const here = new Set(this.folded.refused.map(r => r.change.messageId));
    if (!here.size) return mine.map(c => c.messageId);
    // every restore taken: what the rules refuse then too is refused whatever the answers are
    const always = new Set(this.ruled(mine).refused.map(r => r.change.messageId));
    const travels = new Set<string>();
    for (const c of mine) if (!(here.has(c.messageId) && always.has(c.messageId))) { const k = saveKey(c); if (k) travels.add(k); }
    return mine.filter(c => !(here.has(c.messageId) && always.has(c.messageId)) || (saveKey(c) !== null && travels.has(saveKey(c)!))).map(c => c.messageId);
  }

  /** B158: the size of everything stored (kept up to date as changes come). */
  private chars(): number { return this.charsCache ?? (this.charsCache = [...this.changes.values()].reduce((a, c) => a + JSON.stringify(c).length, 0)); }
  /** B196, B197: what the limits count now: changes the rules kept (and their size), changes they refused that are stored, and
   *  per other computer the ordinary notes the rules kept ("signed in" once per person, day and computer). */
  private usage(extra: Change[] = [], fold2?: { refused: Set<string> }) {
    const refused = fold2 ? fold2.refused : new Set(this.folded.refused.map(r => r.change.messageId));
    let refusedN = 0, refusedChars = 0; const ev = new Map<string, Set<string>>(); let evAll = 0;
    const one = (c: Change) => {
      if (refused.has(c.messageId)) { refusedN++; refusedChars += JSON.stringify(c).length; return; }
      if (c.device === this.o.device) return;
      const k = noteCountKey(c); if (!k) return;
      const dv = String(c.device ?? "?"); let set = ev.get(dv); if (!set) ev.set(dv, set = new Set());
      if (!set.has(k)) { set.add(k); evAll++; }
    };
    for (const c of this.changes.values()) one(c);
    for (const c of extra) one(c);
    return { n: this.changes.size + extra.length, refusedN, refusedChars, ev, evAll };
  }
  /** B196, B197: arrivals over a limit are not kept. Only changes the rules keep count against a computer's allowance; alerts,
   *  loadings, restores and parts of a save never count. Changes the rules refuse are stored only up to their own limit. A full
   *  fold is only made when the cheap count says a limit may be reached. */
  private capArrivals(fresh: Change[]): { keep: Change[]; drop: { change: Change; why: string }[] } {
    let size = 0; for (const c of fresh) size += JSON.stringify(c).length;
    const base = this.chars();
    const quick = this.usage(fresh, { refused: new Set(this.folded.refused.map(r => r.change.messageId)) });
    let quickEv = true; for (const set of quick.ev.values()) if (set.size > MAX_EVENTS_PER_COMPUTER) quickEv = false;
    if (quick.n - quick.refusedN <= MAX_STORED && base + size <= MAX_STORED_CHARS && quick.refusedN + fresh.length <= MAX_REFUSED_STORED
      && quick.refusedChars + size <= MAX_REFUSED_CHARS && quickEv && quick.evAll <= MAX_EVENTS_FROM_OTHERS) { this.charsCache = base + size; return { keep: fresh, drop: [] }; }
    // a fold with the arrivals tells which the rules keep
    const all = [...this.changes.values()]; for (const c of fresh) all.push(c);
    const held = new Set(this.heldRestores(all, this.restoreAnswers(all)).flatMap(h => h.messageIds));
    const f = this.ruled(all.filter(c => !held.has(c.messageId) && !this.foreign.has(c.messageId)));
    const refused = new Set(f.refused.map(r => r.change.messageId));
    const u = this.usage([], { refused });
    let n = this.changes.size - u.refusedN, rn = u.refusedN, rc = u.refusedChars, chars = base, evAll = u.evAll;
    const keep: Change[] = [], drop: { change: Change; why: string }[] = [];
    for (const c of fresh) {
      const sz = JSON.stringify(c).length;
      if (refused.has(c.messageId)) {
        if (rn + 1 > MAX_REFUSED_STORED || rc + sz > MAX_REFUSED_CHARS) { drop.push({ change: c, why: "too many refused changes from other computers: not kept" }); continue; }
        rn++; rc += sz; chars += sz; keep.push(c); continue;
      }
      if (n + 1 > MAX_STORED || chars + sz > MAX_STORED_CHARS) { drop.push({ change: c, why: "the shared data is full: no more changes are kept from other computers (tell Management)" }); continue; }
      const k = c.device === this.o.device ? null : noteCountKey(c);
      if (k) {
        const dv = String(c.device ?? "?"); let set = u.ev.get(dv); if (!set) u.ev.set(dv, set = new Set());
        if (!set.has(k)) {
          if (set.size >= MAX_EVENTS_PER_COMPUTER) { drop.push({ change: c, why: "too many notes from one computer" }); continue; }
          if (evAll >= MAX_EVENTS_FROM_OTHERS) { drop.push({ change: c, why: "too many notes from other computers" }); continue; }
          set.add(k); evAll++;
        }
      }
      n++; chars += sz; keep.push(c);
    }
    this.charsCache = chars;
    return { keep, drop };
  }
  private capCache: CapWarning[] | null = null;
  /** B197: the limits that are 80 % reached or more, for Management (Home, Settings › Sharing). Empty when all is well. */
  capWarnings(): CapWarning[] {
    if (this.capCache) return this.capCache;
    const u = this.usage(), out: CapWarning[] = [];
    const pct = (a: number, b: number) => `${Math.floor(100 * a / b)} %`;
    const add = (limit: string, used: number, max: number, text: string, device?: string) => { if (used >= CAP_WARN * max) out.push({ limit, used, max, text, ...(device ? { device } : {}) }); };
    add("stored", u.n - u.refusedN, MAX_STORED, `The shared data holds ${pct(u.n - u.refusedN, MAX_STORED)} of the changes this computer can keep.`);
    add("size", this.chars(), MAX_STORED_CHARS, `The shared data is at ${pct(this.chars(), MAX_STORED_CHARS)} of the size this computer can keep.`);
    add("refused", u.refusedN, MAX_REFUSED_STORED, `Refused changes from other computers fill ${pct(u.refusedN, MAX_REFUSED_STORED)} of their limit. Look at Settings › Sharing.`);
    for (const [dv, set] of u.ev) add("notes", set.size, MAX_EVENTS_PER_COMPUTER, `Notes from computer ${dv} fill ${pct(set.size, MAX_EVENTS_PER_COMPUTER)} of its allowance.`, dv);
    add("notes from others", u.evAll, MAX_EVENTS_FROM_OTHERS, `Notes from other computers fill ${pct(u.evAll, MAX_EVENTS_FROM_OTHERS)} of their allowance.`);
    if (this.clones) out.push({ limit: "same name", used: this.clones, max: 0, text: `${this.clones} changes in the shared folder claim this computer but weren't made here: another computer uses this computer's name (a copied Mac?). They are checked like any other computer's changes, and a restore among them waits to be accepted. Give that computer its own name before it shares again.` });
    return (this.capCache = out);
  }
  private charsCache: number | null = null;

  /** B118: the first-start set-up this computer's data has (its message id), or null. */
  setupId(): string | null { for (const c of this.changes.values()) if (c.by === "setup" && c.op === "create" && c.recordType === "person" && !this.refusedIds.has(c.messageId)) return c.messageId; return null; }

  /**
   * B118: may this computer share through a folder holding these changes (`t.pull()`)? Null when it may, or why not.
   * - A computer with no data yet may always join.
   * - Its own history in the folder (from before Stop sharing) never blocks it, nor what the other computers did meanwhile.
   * - A folder holding another first-start set-up is another computer's own data: never mixed.
   * - A restore made here while not sharing would reach the other computer: refused while another computer shares the folder.
   */
  shareProblem(folder: unknown[]): string | null {
    const got = folder.filter((c): c is Change => !shapeProblem(c));
    // Q67 = A: while two computers are apart (a restore refused, not settled), a new computer can't join: it would take one side
    if (this.o.real === true) {
      const a = apartIn(got);
      if (a && a.refusedOn !== this.o.device && a.restoredOn !== this.o.device && !this.changes.size) return `This computer can't join yet. ${this.apartText(a, fold(got).records)} Joining waits until it is settled.`;
    }
    if (!this.records("person").length) return null;
    const mine = this.setupId();
    if (got.some(c => c.by === "setup" && c.op === "create" && c.messageId !== mine)) return "That folder already holds another computer's own data (it was set up on its own). The two can't be mixed: people and stock would be doubled. Pick the folder this computer shared before.";
    const inFolder = new Set(got.map(c => c.messageId));
    const others = got.some(c => c.device !== this.o.device);
    void others; void inFolder;   // B166 (Q60 = A): a restore made here may travel now: the other computer holds it until someone there accepts it
    return null;
  }
  /** B118: the same check, reading the folder first (for Settings › Sharing, before anything is written). */
  async folderProblem(t: Transport): Promise<string | null> { return this.shareProblem((await t.pull(0)).changes as unknown[]); }

  /** B48, B121: the program's own repair, saved as one save with fixed ids and times worked out from the change it undoes, so two
   *  computers making the same repair make the very same changes (kept once, never refused as a copy). */
  /** B243: the repair's own name for the computer it comes from: the same on every computer, so the ids (`repair~…`) name it and
   *  two computers repairing still make the very same changes. Only the program ("system") writes under it (incoming.shape). */
  async applyRepair(key: string, at: number, ps: { recordType: string; recordId?: string; op: ChangeOp; data?: Record<string, unknown> }[]): Promise<void> {
    const k = key.length <= 80 ? key : "h" + hashText(key);
    const cs: Change[] = ps.map((p, i) => ({ messageId: `${REPAIR_DEVICE}${ID_MARK}${k}-${i}`, at: at + i, by: "system", app: APP_CODE, recordType: p.recordType, recordId: p.recordId ?? `repair-${k}-${i}`, op: p.op, data: p.data ?? {}, device: REPAIR_DEVICE, format: FORMAT } as Change));
    if (cs.length > 1) for (const c of cs) Object.assign(c, { save: cs[0].messageId, parts: cs.length });
    const fresh = cs.filter(c => !this.changes.has(c.messageId));
    if (!fresh.length) return;
    await this.counted(async () => {
      try { await this.o.backend.commit(fresh, { toOutbox: true }); }
      catch { this.st.error = "Not saved. This computer couldn't store the change, so nothing was changed."; this.emit(); throw new DoorError(this.st.error); }
      for (const c of fresh) { this.changes.set(c.messageId, frozen(c)); this.outbox.add(c.messageId); }
      this.st.waiting = this.outbox.size; this.refold(); this.emit();
      if (this.o.transport && this.o.transport.online()) void this.sync();
    });
  }

  /** Sends what's waiting and fetches what other computers sent. Safe to call any time; does nothing without a server. */
  async sync(): Promise<void> {
    if (this.syncing) { this.again = true; return this.syncing; }            // B87: one sync at a time
    this.syncing = (async () => { do { this.again = false; await this.syncOnce(); } while (this.again); })().finally(() => { this.syncing = null; });
    return this.syncing;
  }
  private async syncOnce(): Promise<void> {
    const t = this.o.transport;
    if (!t) { this.st.server = "none"; this.emit(); return; }
    if (!t.online()) { this.st.server = "offline"; this.emit(); return; }
    try {
      const out = this.waiting();
      if (out.length) { const ok = await t.push(out); await this.o.backend.ackOutbox(ok); ok.forEach(id => this.outbox.delete(id)); }
      const cursor = Number(this.meta.cursor ?? 0);
      const got = await t.pull(cursor);
      // B81, B83, B84: what arrives is checked before it is stored; the rules are applied when folding (real side)
      const now = this.now();
      const src = Array.isArray(got.changes) ? sourcesOf(t, got.changes.length) : null;
      const mine = this.o.device;
      // B193: a change claiming this computer is taken only while it takes its own lost changes back (dated no later than the
      // newest it ever wrote, or anything when it lost everything, the count too)
      const ownOk = (c: Change) => this.refill === "all" || (this.refill === "own" && c.at <= this.own.last);
      // B205: a copy passed on by another computer waits for its own computer's file at most a day of this computer's time
      const relayOk = (c: Change) => { const since = this.relayWait[c.messageId]; return typeof since === "number" && now - since >= RELAY_WAIT_MS; };
      this.partsIdx = null;   // B333: from what is kept now
      const res = sortArrivals(got.changes as unknown[], { now, known: (id) => this.changes.get(id), setup: () => this.setupId(), from: src?.from, files: src?.files, mine, ownOk, relayOk, ownLast: this.own.last, isForeign: id => this.foreign.has(id), storedParts: key => this.storedParts(key) });
      this.newer = res.newer.slice(0, 10_000);   // B241
      let cloneAdded = false;   // B244: known before the fold (a restore among them is held)
      for (const id of res.clones) if (!this.cloneIds.has(id) && this.cloneIds.size < 50_000) { this.cloneIds.add(id); cloneAdded = true; }
      const waits: Record<string, number> = {}; let waitN = 0;
      for (const id of res.waitingRelays) if (waitN < 50_000) { waits[id] = this.relayWait[id] ?? now; waitN++; }
      const waitChanged = Object.keys(waits).length !== Object.keys(this.relayWait).length || Object.keys(waits).some(k => this.relayWait[k] !== waits[k]);
      this.relayWait = waits;
      // B196, B197: the limits, counted on what the rules keep
      const capped = res.ok.length ? this.capArrivals(res.ok) : { keep: [] as Change[], drop: [] as { change: Change; why: string }[] };
      for (const d of capped.drop) res.refused.push(d);
      const fresh = capped.keep;
      let changedMeta = waitChanged;
      // B294 (hostile round 6): parts of a save taken from another file before the save's own parts were in their own file: left out now
      let foreignAdded = false, foreignChanged = false;
      for (const id of res.foreign) if (!this.foreign.has(id) && this.foreign.size < 50_000) { this.foreign.add(id); foreignAdded = foreignChanged = true; }
      // B300 (hostile round 7): never only growing: a part left out while its save's own file was read only part-way is taken back
      // once that file, read whole, counts it among the save's parts
      for (const id of res.unforeign) if (this.foreign.delete(id)) foreignChanged = true;
      if (res.unforeign.length) { const back = new Set(res.unforeign); const n = this.refusals.length; this.refusals = this.refusals.filter(r => !(back.has(r.messageId) && r.why === EXTRA_PART_WHY)); if (this.refusals.length !== n) changedMeta = true; }
      if (fresh.length || foreignChanged) {
        // B203: arrival times of late changes (never moved by a second read)
        for (const c of fresh) if (now - c.at > LATE_MS && !(c.messageId in this.arrivals) && (c.recordType === "event" || c.recordType === "person" || c.recordType === "cdline" || c.recordType === "cddecision")) { this.arrivals[c.messageId] = now; changedMeta = true; }
        const ids = Object.keys(this.arrivals);
        if (ids.length > MAX_ARRIVALS) { const keep = ids.sort((a, b) => this.arrivals[b] - this.arrivals[a]).slice(0, MAX_ARRIVALS); const next: Record<string, number> = {}; for (const k of keep) next[k] = this.arrivals[k]; this.arrivals = next; }
        // B276 (hostile round 6): the arrival notes (late marks, changes claiming this computer's name, foreign parts) are written in
        // the SAME write as the changes they are about (one transaction): a crash never leaves a stored change without its note
        const marks = { cloneIds: [...this.cloneIds], arrived: this.arrivals, foreignIds: [...this.foreign] };
        if (fresh.length) await this.o.backend.commitWithMeta(fresh, { toOutbox: false }, marks);
        else await this.o.backend.setMeta(marks);
        for (const c of fresh) { this.changes.set(c.messageId, frozen(c)); if (c.at <= now) this.lastAt = Math.max(this.lastAt, c.at); }   // B121: the clock never moves from a change ahead of it
        if (foreignAdded) for (const id of res.foreign) { const c = this.changes.get(id); if (c) res.refused.push({ change: c, why: EXTRA_PART_WHY }); }
        this.refold();
      }
      // B193: taking its own changes back is over once this computer has as many of its own as it wrote
      if (this.refill && mine) {
        let n = 0, last = 0; for (const c of this.changes.values()) if (c.device === mine) { n++; if (c.at > last) last = c.at; }
        if (this.refill === "all" || n >= this.own.n) { this.refill = null; this.own = { n: Math.max(n, this.own.n), last: Math.max(last, this.own.last) }; await this.o.backend.setMeta({ own: this.own }); }
      }
      // B193: restores that came while this computer had no data of its own are taken (a new computer joining)
      if (this.o.real === true && this.own.n === 0) {
        let add = false; for (const c of fresh) if (isRestoreEvent(c) && c.device !== mine) { this.taken.add(saveOf(c) ?? c.messageId); add = true; }
        if (add) { await this.o.backend.setMeta({ takenRestores: [...this.taken] }); this.refold(); }
      }
      // B158: real refusals are kept (B198: oldest and newest, each source its share); junk is listed (newest 200) and the rest
      // counted, so junk can never push the evidence of a forgery out of the list
      const asRef = (r: { change: any; why: string; from?: string }): Refusal | null => { try { const c = r.change; if (!c || typeof c !== "object" || typeof c.messageId !== "string") return null;
        return { messageId: c.messageId.slice(0, 100), by: typeof c.by === "string" ? c.by.slice(0, 100) : "", recordType: typeof c.recordType === "string" ? c.recordType.slice(0, 40) : "", op: typeof c.op === "string" ? c.op.slice(0, 20) : "", at: typeof c.at === "number" && Number.isFinite(c.at) ? c.at : 0, why: r.why, device: typeof c.device === "string" ? c.device.slice(0, 100) : undefined, ...(typeof r.from === "string" ? { source: r.from.slice(0, 200) } : {}) }; } catch { return null; } };
      const known = new Set(this.refusals.map(r => r.messageId));
      const real: Refusal[] = [], junk: Refusal[] = []; let junkUnnamed = 0, clones = 0;
      // B244: changes claiming this computer that it never made: kept like any other computer's (the rules decide), named here
      clones = new Set([...res.clones, ...[...this.cloneIds].filter(id => this.changes.has(id))]).size;
      if (cloneAdded) changedMeta = true;
      for (const r of res.refused) { const x = asRef(r); if (isJunk(r.why)) { if (x) junk.push(x); else junkUnnamed++; } else if (x && !known.has(x.messageId)) { known.add(x.messageId); real.push(x); } }
      if (clones !== this.clones) { this.clones = clones; this.capCache = null; changedMeta = true; }   // the folder is read whole each time
      if (real.length) { const t2 = trimRefusals([...this.refusals, ...real]); this.refusalsMore += t2.dropped; this.refusals = t2.list; changedMeta = true; }
      if (junk.length || junkUnnamed) {
        const byId = new Map(this.junk.map(j => [j.messageId, j])); for (const j of junk) byId.set(j.messageId, j);
        const list = [...byId.values()].sort((a, b) => a.at - b.at);
        this.junk = list.slice(-MAX_JUNK_LISTED);
        this.junkMore = Math.max(this.junkMore, list.length - this.junk.length + junkUnnamed);   // a folder is read whole each time: the most found at once
        changedMeta = true;
      }
      if (changedMeta) { await this.o.backend.setMeta({ refusals: this.refusals, junk: this.junk, junkMore: this.junkMore, refusalsMore: this.refusalsMore, clones: this.clones, cloneIds: [...this.cloneIds], arrived: this.arrivals, relayWait: this.relayWait }); this.meta.refusals = this.refusals; }
      this.later = res.later;
      if (this.relayMissing(t, got.changes as unknown[])) this.again = true;   // B337: written in the next round
      this.meta.cursor = got.cursor; this.meta.lastSyncAt = now;
      await this.o.backend.setMeta({ cursor: got.cursor, lastSyncAt: now });
      this.st.server = "online"; this.st.lastSyncAt = now; this.st.waiting = this.outbox.size; this.st.openedOffline = false;
    } catch {
      this.st.server = "offline"; this.st.waiting = this.outbox.size;
    }
    this.emit();
  }

}

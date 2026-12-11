// B81–B84, B82 (Q46 = A): every change that arrives from another computer (the shared folder now, the server later) is
// checked before it is stored: its shape, and whether the person named in it was allowed to make it, with the same rules
// the screens and stores use. Refused changes are never stored or passed on; they are kept aside and shown in Settings.
// Hostile round 2 (B117–B128): the rules decide per save (all parts kept or all refused); create data, register lines and
// the loading window are checked too; the arrival check only guards frozen records (and a second first-start set-up).
import { can, mayApprove, headDoctors, mayChangeStock, APP_CODE, isLevel, categoryId, AMOUNT_LIMIT, isCalendarDate, isTimeZone, COUNTRIES, SHIFT, registerNamesPerson, registerNamesStock, LIBRARY_TYPES, isLibraryType, libraryProblem,
  type Change, type StoredRecord, type CdLine } from "@md/core";
import type { Tables } from "./fold";
/** Records that never change after they are made. `check` (B116): a "checked" mark on a change made after a right was lost. */
const FROZEN = new Set(["stocktake", "cdline", "cddecision", "check", "libedition", "libextra"]);

export const MAX_TEXT = 2000;                 // B92: any text in a change
export const MAX_NAME = 80;                   // B56, B128: a person's name (set-up too)
export const MAX_DEPTH = 12;                  // B128: data nested deeper than this is refused (no limit can be skipped by nesting)
/** B383 (final normal-use round 4): each computer's clock may be up to 10 minutes off the true time, so two honest clocks can be up to
 *  20 minutes apart (one 10 ahead, the other 10 behind). */
export const CLOCK_OFF_MS = 10 * 60 * 1000;
/** B84: a change more than this ahead of this computer waits (B383: 20 minutes, two clocks each up to 10 minutes off; was 10, so a change
 *  from an honest clock 10 ahead waited on an honest clock 10 behind). The same window dates a new change after what this computer holds
 *  (B309, B365, B373) and caps what a change can claim to have seen (B289). B121: a change further ahead never moves this clock. */
export const FUTURE_MS = 2 * CLOCK_OFF_MS;
const OPS = new Set(["create", "set", "delta", "count", "archive", "restore", "delete"]);
const TYPES = new Set(["person", "item", "line", "location", "category", "department", "course", "country", "settings", "stocktake", "cdline", "cddecision", "importwait", "training", "event", "check", ...LIBRARY_TYPES]);
/** B128: the only fields a change message has (the save mark is B117's); anything else is refused. */
const KEYS = new Set(["messageId", "at", "by", "app", "recordType", "recordId", "op", "data", "device", "save", "parts", "seen", "format"]);
/** B241: the format of the change lines this version writes (each new line carries it). A line of a newer format waits until this
 *  computer runs that version (it is never refused); lines without one are older (format 0). */
export const FORMAT = 3;                      // 2: the Medical Library (MD5); 3: a doctor books alone (B504); older versions wait for the update
export const NEWER_WHY = "made by a newer version of the program: it waits until this computer is updated";
/** B243: the name the lock-out repair (B48) writes under on every computer, so two computers repairing make the very same changes. */
export const REPAIR_DEVICE = "repair";
/** A short fixed fingerprint of a text (the same on every computer). */
export function hashText(s: string): string {
  let a = 0x811c9dc5, b = 0x01000193 ^ s.length;
  for (let i = 0; i < s.length; i++) { const k = s.charCodeAt(i); a = Math.imul(a ^ k, 0x01000193); b = Math.imul(b ^ k, 0x5bd1e995) ^ (b >>> 13); }
  return (a >>> 0).toString(16).padStart(8, "0") + (b >>> 0).toString(16).padStart(8, "0");
}
/** B239: the name every computer had in the old program (143d8e6), before computers had their own names. */
export const LEGACY_DEVICE = "this-computer";
/** B239: a change made by the old program (143d8e6): its own name "this-computer", no computer named in its id, no seen mark, no
 *  format, no save mark. The old program checked its work only in its screens, so the rules added since are not applied to it
 *  (see `legacy` in ruleProblem), as long as it is dated before the first kept change of this format (fold's legacyBefore). */
export const isLegacy = (c: Change): boolean => { const x = c as Change & { seen?: unknown; format?: unknown; save?: unknown }; return c.device === LEGACY_DEVICE && deviceOfId(c.messageId) === null && x.seen === undefined && x.format === undefined && x.save === undefined; };
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** B117: a change saved together with others carries the save's id (`save`) and how many parts it has (`parts`). */
export type Saved = Change & { save?: string; parts?: number };
export const saveOf = (c: Change): string | null => typeof (c as Saved).save === "string" ? (c as Saved).save! : null;

/** B149: keys a plain data object may never have (they change how a value turns into text or a number, or its prototype). */
const BAD_KEYS = new Set(["toString", "valueOf", "toJSON", "toLocaleString", "constructor", "__proto__", "prototype", "hasOwnProperty", "isPrototypeOf", "propertyIsEnumerable", "__defineGetter__", "__defineSetter__", "__lookupGetter__", "__lookupSetter__"]);
/** B128, B149: one check for any data, at any depth: only plain JSON values (text, finite numbers, true/false, null, lists and
 *  plain records of those, with none of the keys above), every text at most 2,000 characters, nesting at most 12 levels. */
export function dataProblem(d: unknown): string | null {
  const walk = (v: unknown, depth: number): string | null => {
    if (typeof v === "string") return v.length > MAX_TEXT ? "text too long" : null;
    if (v === null || v === undefined || typeof v === "boolean") return null;   // undefined: a missing value (never in the folder)
    if (typeof v === "number") return Number.isFinite(v) ? null : "a number that isn't a number";
    if (typeof v !== "object") return "a value that isn't plain data";
    if (depth > MAX_DEPTH) return "data nested too deeply";
    if (Array.isArray(v)) {
      if (Object.getPrototypeOf(v) !== Array.prototype) return "a value that isn't plain data";
      for (const x of v) { const w = walk(x, depth + 1); if (w) return w; }
      return null;
    }
    if (Object.getPrototypeOf(v) !== Object.prototype || Object.getOwnPropertySymbols(v).length) return "a value that isn't plain data";
    for (const k of Object.getOwnPropertyNames(v)) {
      if (BAD_KEYS.has(k)) return `a field that isn't allowed (${k})`;
      const p = Object.getOwnPropertyDescriptor(v, k)!;
      if (!("value" in p)) return "a value that isn't plain data";   // a getter
      const w = walk(p.value, depth + 1); if (w) return w;
    }
    return null;
  };
  try { return walk(d, 0); } catch { return "a value that isn't plain data"; }
}

/** B155: a change carries, for each other computer, the newest time of that computer's changes this one had when it was made. */
export const MAX_SEEN = 64;
function seenProblem(s: unknown): string | null {
  if (!isObj(s) || Object.getPrototypeOf(s) !== Object.prototype) return "a seen mark that isn't a record";
  const keys = Object.getOwnPropertyNames(s);
  if (keys.length > MAX_SEEN) return "a seen mark naming too many computers";
  for (const k of keys) { if (!k || k.length > 100 || BAD_KEYS.has(k)) return "a seen mark with a wrong computer"; const v = Object.getOwnPropertyDescriptor(s, k)!.value; if (typeof v !== "number" || !Number.isFinite(v) || v < 0) return "a seen mark without a time"; }
  return null;
}
/** B154: a change made by this program names its computer in its id (`<computer>~<random>`); a copy claiming another computer is forged. */
export const ID_MARK = "~";
export const deviceOfId = (messageId: string): string | null => { const i = messageId.indexOf(ID_MARK); return i > 0 ? messageId.slice(0, i) : null; };

/** Shape only: what every stored message must look like, so folding it can never fail (B81). Never throws (B149). */
export function shapeProblem(c: unknown): string | null {
  try { return shape(c); } catch { return "a change that can't be read"; }
}
function shape(c: unknown): string | null {
  if (!isObj(c)) return "not a change";
  if (typeof c.format === "number" && Number.isInteger(c.format) && c.format > FORMAT && c.format < 1000) return NEWER_WHY;   // B241: first (a newer line may look different)
  if (typeof c.messageId !== "string" || !c.messageId || c.messageId.length > 100) return "no message id";
  if (typeof c.recordType !== "string" || !c.recordType || c.recordType.length > 40 || typeof c.recordId !== "string" || !c.recordId || c.recordId.length > 100) return "no record";
  if (typeof c.op !== "string" || !OPS.has(c.op)) return "unknown kind of change";
  if (typeof c.at !== "number" || !Number.isFinite(c.at) || c.at < 0) return "no time";
  if (typeof c.by !== "string" || !c.by || c.by.length > 100) return "no person";
  for (const k of Object.keys(c)) if (!KEYS.has(k) && c[k] !== undefined) return `an unknown field (${k.slice(0, 40)})`;   // B128
  if (c.app !== undefined && (typeof c.app !== "string" || c.app.length > 20)) return "unknown app";
  if (c.device !== undefined && (typeof c.device !== "string" || c.device.length > 100)) return "unknown computer";
  const own = deviceOfId(c.messageId);
  if (own !== null && own !== c.device) return "a change whose id names another computer";   // B154
  if (c.device === REPAIR_DEVICE && c.by !== "system") return "a change under the repair's name not made by the program";   // B243
  if (c.format !== undefined && !(typeof c.format === "number" && Number.isInteger(c.format) && c.format >= 1 && c.format <= FORMAT)) return "a format that isn't a format";
  if (c.save !== undefined || c.parts !== undefined) {
    if (typeof c.save !== "string" || !c.save || c.save.length > 100) return "a save mark without the save";
    if (typeof c.parts !== "number" || !Number.isInteger(c.parts) || c.parts < 2 || c.parts > 100000) return "a save mark without its number of parts";
  }
  if (c.seen !== undefined) { const s = seenProblem(c.seen); if (s) return s; }
  if (c.data !== undefined && !isObj(c.data)) return "data isn't a record";
  const d = (c.data ?? {}) as Record<string, unknown>;
  const dp = dataProblem(d); if (dp) return dp;   // B149: first, so nothing below can meet a value that isn't plain
  if (c.op === "delta" && (typeof d.field !== "string" || typeof d.by !== "number")) return "a change by an amount without the amount";
  if (c.op === "count" && typeof d.qty !== "number") return "a count without a number";
  return null;
}

/** B158: limits on what is kept from other computers, far above real use (a busy year of the trial is about 20,000 changes,
 *  9 MB; the DEMO data about 100). Beyond them, arrivals are refused (and counted), so nobody can fill this computer up. */
export const MAX_STORED = 500_000;                 // changes kept in all
export const MAX_STORED_CHARS = 250_000_000;       // their size
/** B196, B197: the note allowance counts only ordinary notes the rules kept (never alerts, loadings, restores or any part of a
 *  save; "signed in" at most once per person, day and computer). Raised far above years of use. */
export const MAX_EVENTS_PER_COMPUTER = 100_000;    // counted notes from one other computer
export const MAX_EVENTS_FROM_OTHERS = 250_000;     // counted notes from all other computers together
/** B196: changes the rules refused are kept (so the result never depends on arrival order) only up to this many and this size;
 *  beyond, they are not stored (and counted). They never count against a computer's allowance. */
export const MAX_REFUSED_STORED = 50_000;
export const MAX_REFUSED_CHARS = 25_000_000;
/** B197: notes that are never capped: alerts, loadings, restores and the answers to them. */
export const UNCAPPED_EVENTS = new Set(["wrong password", "sign-in paused", "sign-in pause lifted", "wrong PIN", "PIN approval paused", "PIN reset", "PIN reset seen", "PIN set", "PIN changed", "PIN being set",
  "Head Doctor named without handover", "nobody was left at Manage level", "accepted a restore", "refused a restore", "this computer set up", "imported a stock list", "restored a backup", "the old program's data carried over"]);
/** B330 (hostile round 8): the note the program writes, in its own name, on the computer that carried the old program's (143d8e6)
 *  data over: when it carried (`carriedAt`). Only data whose first-start set-up was made by the old program, and only lines dated
 *  before the earliest such note, keep the old program's rules (fold's carryWindow). */
export const CARRY_NOTE = "the old program's data carried over";
/** B197: the key a note counts under against its computer's allowance, or null when it never counts (B196: only kept notes are
 *  asked). "signed in" counts once per person, day and computer. */
export function noteCountKey(c: Change): string | null {
  if (c.recordType !== "event" || c.op !== "create" || saveOf(c)) return null;
  const what = String(c.data?.what ?? "");
  if (UNCAPPED_EVENTS.has(what)) return null;
  if (what === "signed in") return `signed in|${String(c.device ?? "?")}|${String(c.data?.personId ?? c.by)}|${Math.floor(c.at / 86_400_000)}`;
  return c.messageId;
}
/** B158: refusals that are only junk (lines that aren't changes at all, or over the limits): listed up to 200, the rest counted. */
export const isJunk = (why: string) => JUNK.has(why) || why.startsWith("an unknown field") || why.startsWith("a field that isn't allowed") || why.startsWith("too many") || why.startsWith("the shared data is full");
/** B193: a change in the folder that claims this computer, which this computer never made (a copy of this Mac, e.g. made with
 *  Migration Assistant, writes under the same name). It is refused and named. */
export const CLONE_WHY = "a change claiming this computer that this computer never made: another computer uses this computer's name (a copied Mac?)";
/** B194: a part of a save that isn't in its own computer's file, while that file holds the save's other parts. */
export const EXTRA_PART_WHY = "an extra part of a save that isn't in its own computer's file (the save's real parts are there): ignored";
/** B333: a part of a save whose own computer's file isn't in the folder, beyond the parts this computer keeps (or reads first). */
export const LOOSE_PART_WHY = "an extra part of a save whose own computer's file isn't in the shared folder (its parts are already here): ignored";
/** B293: a note in the program's name found outside the file of the computer it names. */
export const SYSTEM_ELSEWHERE_WHY = "a note in the program's name that isn't in the file of the computer it names: ignored";
export const ANSWER_ELSEWHERE_WHY = "an answer to a restore that isn't in the file of the computer it names: ignored";
const JUNK = new Set(["not a change", "no message id", "no record", "unknown kind of change", "no time", "no person", "unknown app", "unknown computer", "a save mark without the save", "a save mark without its number of parts", "data isn't a record",
  "a change by an amount without the amount", "a count without a number", "text too long", "data nested too deeply", "a number that isn't a number", "a value that isn't plain data", "a change that can't be read",
  "a seen mark that isn't a record", "a seen mark naming too many computers", "a seen mark with a wrong computer", "a seen mark without a time", "a format that isn't a format"]);

export interface ArrivalOptions {
  now: number; known: (id: string) => Change | undefined; createdHere?: (type: string, id: string) => boolean; setup?: () => string | null;
  /** B154: the folder file each change was read from (same order), and the files in the folder with the newest time in each. */
  from?: (string | undefined)[]; files?: Map<string, number | null>;
  /** B158: why a change can't be kept any more (a limit reached), or null; told about each one kept. */
  limit?: (c: Change, size: number) => string | null; kept?: (c: Change, size: number) => void;
  /** B193: this computer's name; a change claiming it that isn't known here is refused unless `ownOk` says this computer is
   *  taking its own lost changes back (its data was restored or lost). */
  mine?: string; ownOk?: (c: Change) => boolean;
  /** B205: a copy passed on by another computer, while its own computer's file is behind, is taken once this says the wait is
   *  over (the door times it); without it, it waits. */
  relayOk?: (c: Change) => boolean;
  /** B244: the newest time of this computer's own changes: a change claiming this computer found in another file waits for it
   *  like any relayed copy (as every other computer does). */
  ownLast?: number;
  /** B300: the ids this computer leaves out now as extra parts (foreignIds); one that turns out to be a real part of its save (among
   *  the first `parts` lines of the save in its own computer's file) is named in `unforeign`, so the door takes it back. */
  isForeign?: (id: string) => boolean;
  /** B333 (hostile round 8): the ids this computer keeps of the save with this key (save|computer|person; extra parts left out). */
  storedParts?: (key: string) => string[] | undefined;
}
/** B241: a line of a newer format, held (not stored, not refused). */
export interface NewerLine { messageId: string; device?: string; format: number; from?: string }
/** What arrives from another computer, before it is stored: shape (B81), the same id with other contents (B83), a time
 *  from the future (B84: waits until this clock catches up). B119: beyond that, only frozen records are guarded here (a
 *  second “create” of a register line, a decision or a stock take this computer already has), and B118: a second
 *  first-start set-up is never accepted into data that already has one. Everything else is decided by the rules in time
 *  order (fold.ts), so every computer ends up the same whatever order the changes arrived in.
 *  B154: a change is taken from its own computer's file when that computer shares the folder (each computer writes only its
 *  own file); a differing copy in another file is refused, and a copy there waits while the computer's own file hasn't caught
 *  up. So the same copy wins on every computer, whatever the files are called. Never throws (B149). */
export function sortArrivals(changes: unknown[], o: ArrivalOptions): { ok: Change[]; refused: { change: any; why: string; from?: string }[]; later: number; waitingRelays: string[]; newer: NewerLine[]; clones: string[]; foreign: string[]; unforeign: string[] } {
  const ok: Change[] = [], refused: { change: any; why: string; from?: string }[] = [], waitingRelays: string[] = [], newer: NewerLine[] = [], clones: string[] = [], foreign: string[] = [], unforeign: string[] = []; let later = 0;
  const seen = new Map<string, string>();
  let mySetup: string | null = null; try { mySetup = o.setup ? o.setup() : null; } catch { /* none */ }
  const ownFile = (c: Change) => typeof c.device === "string" && c.device ? c.device + ".changes" : undefined;
  const attributed = !!o.from && !!o.files && o.from.length === changes.length;
  const shapes = changes.map(c => shapeProblem(c));
  // B154: copies in their own computer's file first, so they win over any copy elsewhere
  const home = (i: number) => { const c = changes[i] as Change; return attributed && !shapes[i] && o.from![i] !== undefined && o.from![i] === ownFile(c); };
  // B195: built with a loop (a spread of 125,000+ items into one call overflows the stack)
  const order: number[] = [];
  if (attributed) { const rest: number[] = []; for (let i = 0; i < changes.length; i++) (home(i) ? order : rest).push(i); for (const i of rest) order.push(i); }
  else for (let i = 0; i < changes.length; i++) order.push(i);
  const homeIds = new Set<string>();
  /** B333: the files this read holds (the computers whose own file is here). */
  const homeRead = new Set<string>(); if (attributed) for (const f of o.from!) if (f !== undefined) homeRead.add(f);
  const partKey = (c: Change) => `${saveOf(c)}|${String(c.device ?? "")}|${c.by}`;
  // B300, B308 (hostile round 7): a save is exactly its first `parts` lines in its own computer's file (in file order). Only when the
  // file holds that many (it has been read whole, not part-way while still downloading) are the save's parts known: any other line
  // with that save, in that file or another, is an extra part. A file read part-way names no extra part.
  const homeSave = new Map<string, { parts: number; ids: string[] }>();
  if (attributed) for (const i of order) if (home(i)) {
    const c = changes[i] as Change; homeIds.add(c.messageId);
    if (!saveOf(c)) continue;
    const k = partKey(c); let e = homeSave.get(k);
    if (!e) homeSave.set(k, e = { parts: Number((c as Saved).parts) || 0, ids: [] });
    if (!e.ids.includes(c.messageId) && e.ids.length <= e.parts) e.ids.push(c.messageId);
  }
  /** null: the save's parts aren't known (not a save, or its own file doesn't hold it whole); else whether `c` is one of them. */
  const realPart = (c: Change): boolean | null => {
    if (!attributed || !saveOf(c)) return null;
    const e = homeSave.get(partKey(c)); if (!e || e.ids.length < e.parts) return null;
    return e.ids.indexOf(c.messageId) >= 0 && e.ids.indexOf(c.messageId) < e.parts;
  };
  // B333 (hostile round 8): a save whose own computer's file isn't here whole (retired and tidied away, moved, over the size limit). Its
  // parts are the ones this computer already keeps when it keeps them all (a part arriving later is an extra part, so no forged line can
  // undo a save kept here). Otherwise, from this read: the parts this computer keeps, then the first copies of the first file (in the
  // order they are read: file name, then line) that holds the whole save, then the rest in read order; copies dated as the save's
  // parts are (from its first part, one millisecond apart) come before others. Any further copy is an extra part.
  const looseSave = new Map<string, Set<string> | null>();
  let byKey: Map<string, { f: string; c: Change }[]> | null = null;   // built once, on first need (B195: one pass)
  const looseParts = (key: string, parts: number): Set<string> | null => {
    if (looseSave.has(key)) return looseSave.get(key)!;
    let out: Set<string> | null = null;
    const kept = (o.storedParts ? o.storedParts(key) : undefined) ?? [];
    if (kept.length >= parts) out = new Set(kept.slice(0, parts));
    else {
      if (!byKey) {
        byKey = new Map();
        for (const i of order) { if (shapes[i]) continue; const c = changes[i] as Change; if (!saveOf(c)) continue; const k = partKey(c); const l = byKey.get(k); const e = { f: String(o.from![i]), c }; if (l) { if (l.length < 4 * 100_000) l.push(e); } else byKey.set(k, [e]); }
      }
      const files = new Map<string, { l: Change[]; ids: Set<string> }>(); const all: Change[] = []; const inAll = new Set<string>();
      for (const { f, c } of byKey.get(key) ?? []) {
        if ((c as Saved).parts !== parts) continue;
        let e = files.get(f); if (!e) files.set(f, e = { l: [], ids: new Set() });
        if (!e.ids.has(c.messageId)) { e.ids.add(c.messageId); e.l.push(c); }
        if (!inAll.has(c.messageId)) { inAll.add(c.messageId); all.push(c); }
      }
      const first = all.find(c => c.messageId === saveOf(c));
      const fits = (c: Change) => !first || (c.at >= first.at && c.at <= first.at + parts - 1);
      const rank = (l: Change[]) => [...l.filter(fits), ...l.filter(c => !fits(c))].map(c => c.messageId);
      const whole = [...files.values()].find(e => e.l.length >= parts)?.l;
      const ids: string[] = [...kept]; const has = new Set(ids);
      for (const id of [...(whole ? rank(whole) : []), ...rank(all)]) { if (ids.length >= parts) break; if (!has.has(id)) { has.add(id); ids.push(id); } }
      out = ids.length >= parts ? has : null;
    }
    looseSave.set(key, out);
    return out;
  };
  /** B333: whether `c` is an extra part of a save whose own file isn't here whole (null: not such a save, or not yet whole). */
  const loosePart = (c: Change): boolean | null => {
    if (!attributed || !saveOf(c) || realPart(c) !== null) return null;
    const f = ownFile(c); if (f && homeRead.has(f)) return null;   // its own file is here (read whole): the rule above decides
    const ids = looseParts(partKey(c), Number((c as Saved).parts) || 0);
    return ids ? !ids.has(c.messageId) : null;
  };
  const mineFile = o.mine ? o.mine + ".changes" : undefined;
  const isMine = (c: Change) => !!o.mine && (c.device === o.mine || deviceOfId(c.messageId) === o.mine);
  for (const i of order) {
    const c = changes[i];
    const from = attributed ? o.from![i] : undefined;
    const refuse = (why: string) => { refused.push(from === undefined ? { change: c, why } : { change: c, why, from }); };
    try {
      const shape = shapes[i];
      if (shape === NEWER_WHY) { const x = c as Record<string, unknown>; newer.push({ messageId: String(x.messageId ?? "").slice(0, 100), format: Number(x.format), ...(typeof x.device === "string" ? { device: x.device.slice(0, 100) } : {}), ...(from !== undefined ? { from } : {}) }); continue; }   // B241
      if (shape) { refuse(shape); continue; }
      const ch = c as Change;
      const body = JSON.stringify({ ...ch, device: undefined });
      const had = o.known(ch.messageId);
      if (had) {
        if (JSON.stringify({ ...had, device: undefined }) !== body) refuse("a copy of an existing change with other contents");
        else {
          // B294 (hostile round 6), B300, B308 (hostile round 7): a stored part of a save that its own file, read whole, doesn't count
          // among the save's parts is named, and the door leaves it out (as every computer that reads them together does); one the
          // door left out that IS among them (it was named while that file was only part-way here) is taken back
          const real = realPart(ch);
          if (real === false) foreign.push(ch.messageId);
          else if (real === true && o.isForeign && o.isForeign(ch.messageId)) unforeign.push(ch.messageId);
        }
        continue;
      }
      const twin = seen.get(ch.messageId);
      if (twin !== undefined) { if (twin !== body) refuse(homeIds.has(ch.messageId) ? "a copy in another computer's file that differs from the one in its own computer's file" : "two different changes with the same id"); continue; }
      // B194, B308: an extra part of a save whose parts its own file holds (in that file too): never taken
      if (realPart(ch) === false) { seen.set(ch.messageId, body); refuse(EXTRA_PART_WHY); continue; }
      if (loosePart(ch) === true) { seen.set(ch.messageId, body); refuse(LOOSE_PART_WHY); continue; }   // B333
      // B193, B244: a change claiming this computer that it never made is named (another computer with this computer's name), and
      // otherwise read exactly as every other computer reads it (the rules decide), so all computers end up the same
      // B340 (hostile round 8): while it takes its own changes back, only from its own file when that file is there (a copy claiming it
      // in another file stays another computer's, e.g. a forged answer to a restore)
      const clone = isMine(ch) && !(o.ownOk && o.ownOk(ch) && (!attributed || home(i) || !mineFile || !homeRead.has(mineFile)));
      if (clone) clones.push(ch.messageId);
      if (clone && attributed && !home(i) && typeof o.ownLast === "number" && ch.at > o.ownLast && !(o.relayOk && o.relayOk(ch))) { later++; waitingRelays.push(ch.messageId); continue; }
      // B293 (hostile round 6): a note in the program's own name (a wrong password, a sign-in pause) is only taken from the file of the
      // computer it names (the program writes it only there); every computer reads the same files, so all decide the same
      // (the same for a computer's answer to a restore, B192/B246: it speaks for the computer it names)
      // B303 (hostile round 7): only while that computer's file is in the folder; otherwise it is a relayed copy like any other
      const ownThere = (f: string | undefined) => !!f && (o.files!.has(f) || f === mineFile);
      if (attributed && !home(i) && ownThere(ownFile(ch)) && ch.recordType === "event" && ch.device !== REPAIR_DEVICE && (ch.by === "system" || ch.data?.what === "accepted a restore" || ch.data?.what === "refused a restore")) { refuse(ch.by === "system" ? SYSTEM_ELSEWHERE_WHY : ANSWER_ELSEWHERE_WHY); continue; }
      if (attributed && !home(i)) {   // B154: a copy passed on by another computer (or forged)
        const f = ownFile(ch);
        if (f && o.files!.has(f)) {
          // B205: an own file with nothing in it can't catch up (the copy is taken); one that is behind is waited for, until the
          // door says the wait is over
          const last = o.files!.get(f);
          if (last !== null && last !== undefined && ch.at > last && !(o.relayOk && o.relayOk(ch))) { later++; waitingRelays.push(ch.messageId); continue; }
        }
      }
      seen.set(ch.messageId, body);
      if (ch.at > o.now + FUTURE_MS) { later++; continue; }
      // B284 (hostile round 6): a second "create" of a frozen record (a register line, a decision, a stock take) is no longer refused
      // here because of what this computer happens to hold: the rules decide it in time order (fold), the same on every computer
      if (ch.by === "setup" && mySetup && mySetup !== ch.messageId) { refuse("a second first-start set-up: this computer's data already has one, and two sets of data are never mixed"); continue; }   // B118
      const lim = o.limit ? o.limit(ch, body.length) : null;   // B158
      if (lim) { refuse(lim); continue; }
      if (o.kept) o.kept(ch, body.length);
      ok.push(ch);
    } catch { refuse("a change that can't be read"); }
  }
  return { ok, refused, later, waitingRelays, newer, clones, foreign, unforeign };
}

const LOAD_WHATS = new Set(["imported a stock list", "restored a backup"]);
export const isLoadEvent = (c: Change) => c.recordType === "event" && c.op === "create" && LOAD_WHATS.has(String(c.data?.what));

/** What the rules may ask about the whole data while checking one change (fold.ts builds it once, with indexes). */
export interface RuleCtx {
  /** B120: `c` is part of a real loading (Q45 = A) or restore (Q48) save by the same person: Management may change stock there. */
  load(c: Change): boolean;   // (for old data: never a change by an amount, which no loading or restore ever made)
  /** B126: this person has made a change that was kept. */
  made(personId: string): boolean;
  /** A register line with this id is made somewhere in the data (a booking names its register line). */
  cdCreated(id: string): boolean;
  /** B151: the parts of the save `c` belongs to (for old data without a save mark: the unbroken run it was saved in). */
  group?(c: Change): Change[];
  /** B176: who made the change (or save) with this id. */
  author?(key: string): string | undefined;
  /** B190: who was the Head Doctor (who may approve) when the save `c` belongs to began, before any of its parts. */
  headBefore?(c: Change): string | undefined;
  /** B239: old-program changes are checked as the old program did only when dated before this (the first kept change of this format). */
  legacyBefore?: number;
  /** B287: the controlled drug this ordinary item may be (core sameOrNearDrugOf, as the Head Doctor's list shows it), or null. */
  sameDrug?(itemId: string): { name: string; how: "same" | "near" } | null;
  /** B286: a stock change naming this register line was already kept (each register line moves the shelf once). */
  cdUsed?(cdlineId: string): boolean;
  /** B293: this person has a password on this computer, as its own lines show, before this time. */
  pwOn?(device: string, personId: string, at: number): boolean;
  /** B335 (hostile round 8): this person was at Manage level right before the restore with this save was checked. */
  managerBefore?(save: string, personId: string): boolean;
}

/** B179, B190: the Head Doctor now: the one marked Head who still may approve (undefined when there is none). */
export function currentHead(t: Tables): string | undefined {
  const people = [...(t.get("person")?.values() ?? [])];
  return people.some(p => p.headDoctor === true && mayApprove(p)) ? headDoctors(people)[0]?.id : undefined;
}

/** Old data (made before saves carried a mark, B117): the loading window is the unbroken run of changes by the same person
 *  from the same computer, one millisecond apart (as one save made them), that ends in the loading event. A loading event
 *  on its own gives no rights (B120). Indexed, so thousands of events never make a click slow (B121). */
export function legacyLoadRuns(sorted: Change[], before = Infinity): Set<string> {
  // B290 (hostile round 6): only the old program's own lines (isLegacy, dated before the old-program boundary) form such runs;
  // anything newer gives the loading right only as a marked save
  const old = (c: Change) => !saveOf(c) && isLegacy(c) && c.at < before;
  const key = (c: Change, at: number) => `${String(c.device)}|${c.by}|${at}`;
  const byKey = new Map<string, string[]>();
  for (const c of sorted) if (old(c)) { const k = key(c, c.at); const l = byKey.get(k); if (l) l.push(c.messageId); else byKey.set(k, [c.messageId]); }
  const out = new Set<string>();
  for (const e of sorted) {
    if (!old(e) || !isLoadEvent(e)) continue;
    for (let at = e.at; at > e.at - 200000; at--) { const ids = byKey.get(key(e, at)); if (!ids || (at !== e.at && ids.every(id => out.has(id)))) break; for (const id of ids) out.add(id); }
  }
  return out;
}

const DANGEROUS = new Set(["level", "profession", "medicalCode", "cdRight", "headDoctor", "headAt", "demo", "state", "id", "createdAt", "createdBy", "changedAt", "changedBy"]);
/** B151: bookkeeping fields no "set" ever changes, for any record (state changes only by archive and restore). */
const STAMPS = ["state", "id", "createdAt", "createdBy", "changedAt", "changedBy", "lastCountAt", "lastCountBy"];
const SETUP_KEYS = new Set(["name", "job", "level", "staffNo", "office", "country"]);
const CD_KINDS = new Set(["out", "in", "moved", "correction", "opening"]);
const PROFESSION_NAMES = new Set(["Doctor", "Nurse", "Other"]);
/** B150: the only fields a change "by an amount" (or a count) may change, per kind of record. */
const AMOUNT_FIELDS: Record<string, string[]> = { line: ["qty"] };
const wholeAtLeast = (v: unknown, min: number) => typeof v === "number" && Number.isInteger(v) && v >= min && v <= AMOUNT_LIMIT;
/** B157: a whole number within the amount limit (from `min`). */
const whole = (v: unknown, min: number) => typeof v === "number" && Number.isInteger(v) && v >= min && v <= AMOUNT_LIMIT;
const textUpTo = (v: unknown, n: number) => typeof v === "string" && v.length <= n;
const orNull = (v: unknown, ok: (v: unknown) => boolean) => v === null || v === undefined || ok(v);
const dateOrNone = (v: unknown) => v === null || v === undefined || v === "" || isCalendarDate(v);

/** B156, B157: the values a change brings must be the kind of value the screens make (a real date, a whole amount in range,
 *  a time zone that exists), so no forged or damaged value can break a screen or show “Infinity”. */
function valueProblem(t: Tables, c: Change, d: Record<string, unknown>, x: RuleCtx): string | null {
  const has = (k: string) => k in d && d[k] !== undefined;
  const r = c.recordType;
  if ((c.op === "create" || c.op === "set") && has("name") && r !== "person" && !textUpTo(d.name, 200)) return "a name of at most 200 characters";
  if (r === "line" && (c.op === "create" || c.op === "set")) {
    if (has("qty") && !whole(d.qty, x.load(c) ? -AMOUNT_LIMIT : 0)) return `an amount is a whole number from 0 to ${AMOUNT_LIMIT.toLocaleString("en")}`;
    if (has("required") && !orNull(d.required, v => whole(v, 0))) return "a required amount is a whole number, or none";
    if (has("expiry") && !dateOrNone(d.expiry)) return "an expiry that isn't a real date";
    if (has("lot") && !orNull(d.lot, v => textUpTo(v, 200))) return "a lot is a short text";
  }
  if (r === "line" && c.op === "count" && !whole(d.qty, 0)) return `a count is a whole number from 0 to ${AMOUNT_LIMIT.toLocaleString("en")}`;
  if (r === "line" && c.op === "delta") {
    if (typeof d.by !== "number" || !Number.isInteger(d.by) || Math.abs(d.by) > AMOUNT_LIMIT) return `a change by an amount is a whole number up to ${AMOUNT_LIMIT.toLocaleString("en")}`;
    const now = Number(t.get("line")?.get(c.recordId)?.qty ?? 0) || 0;
    if (Math.abs(now + d.by) > AMOUNT_LIMIT) return `more than one line can hold (${AMOUNT_LIMIT.toLocaleString("en")})`;
  }
  if (r === "importwait" && c.op === "create") {
    if (!whole(d.qty, 0)) return "a waiting row's amount is a whole number";
    if (has("required") && !orNull(d.required, v => whole(v, 0))) return "a required amount is a whole number, or none";
    if (has("expiry") && !dateOrNone(d.expiry)) return "an expiry that isn't a real date";
  }
  if (r === "training" && (c.op === "create" || c.op === "set")) for (const k of ["completedOn", "expires"]) if (has(k) && !dateOrNone(d[k])) return "a training date that isn't a real date";
  if (r === "course" && (c.op === "create" || c.op === "set") && has("validMonths") && !(typeof d.validMonths === "number" && Number.isInteger(d.validMonths) && d.validMonths >= 1 && d.validMonths <= 120)) return "a course is valid for 1 to 120 months";
  if (r === "country" && c.op === "create") {
    if (typeof d.code !== "string" || !/^[A-Z]{2}$/.test(d.code)) return "a country code is two letters";
    if (!isTimeZone(d.timeZone)) return "a country's time zone that doesn't exist";
  }
  if (r === "country" && c.op === "set" && has("timeZone") && !isTimeZone(d.timeZone)) return "a country's time zone that doesn't exist";
  if (r === "settings" && (c.op === "create" || c.op === "set")) {
    if (has("timeZone") && !isTimeZone(d.timeZone)) return "a time zone that doesn't exist";
    if (has("country")) {
      const codes = new Set([...COUNTRIES.map(k => k.code), ...[...(t.get("country")?.values() ?? [])].map(k => String(k.code))]);
      if (typeof d.country !== "string" || !codes.has(d.country)) return "a country that isn't in the list";
    }
    if (has("baseName") && !textUpTo(d.baseName, 200)) return "a base name is a short text";
    if (has("programName") && !textUpTo(d.programName, 60)) return "the program's name: at most 60 letters";
    if (has("dateStyle") && d.dateStyle !== "long" && d.dateStyle !== "short") return "a date style is long or short";
    for (const k of ["dayShift", "nightShift"]) if (has(k) && !(typeof d[k] === "string" && SHIFT.test((d[k] as string).replace(/\s/g, "")))) return "a shift is written like 07:00–19:00";
  }
  return null;
}

/** B118, B121: the program's own changes ("system"): only the repairs it really makes. */
function systemProblem(people: Map<string, StoredRecord>, c: Change, d: Record<string, unknown>, x: RuleCtx): string | null {
  if (c.recordType === "category" && c.op === "create" && c.messageId === "mig2-" + c.recordId && c.recordId === categoryId(String(d.name ?? ""))) return null;   // migration 2
  // B292 (hostile round 6): the lock-out repair (B48) is made by the rules themselves (fold), the same on every computer; a stored
  // line in the program's name that changes a person, or claims to be the repair's note, is never trusted
  if (c.recordType === "event" && c.op === "create" && SYSTEM_EVENTS.has(String(d.what))) {   // gate 3, gate 9 (B167): sign-in tries on a computer
    // B293 (hostile round 6): about a person in the list, written on a computer where that person has a password (its own lines say so)
    const p = typeof d.personId === "string" ? people.get(d.personId) : undefined;
    if (!p || p.state !== "Active") return "a sign-in note about someone who isn't an active person in the list";
    const dev = typeof c.device === "string" ? c.device : "";
    if (!dev || deviceOfId(c.messageId) !== dev || !(x.pwOn ? x.pwOn(dev, p.id, c.at) : true)) return "a sign-in note from a computer where that person has no password";
    return null;
  }
  // B330 (hostile round 8): the carry note, written by the program on the computer it names (its name in the id), dated when it was
  // written or later than the carry it records
  if (c.recordType === "event" && c.op === "create" && d.what === CARRY_NOTE) return isCarryNote(c) ? null : "a note about carrying the old program's data that doesn't fit";
  return "the program's own repair, when it wasn't needed";
}
/** B330: a carry note as the program writes it (see CARRY_NOTE). */
export function isCarryNote(c: Change): boolean {
  const d = (c.data ?? {}) as Record<string, unknown>;
  return c.recordType === "event" && c.op === "create" && c.by === "system" && d.what === CARRY_NOTE && typeof c.device === "string" && c.device !== REPAIR_DEVICE
    && deviceOfId(c.messageId) === c.device && typeof (c as { format?: unknown }).format === "number" && !saveOf(c)
    && typeof d.carriedAt === "number" && Number.isFinite(d.carriedAt) && d.carriedAt >= 0 && d.carriedAt <= c.at;
}
/** Q80: a nurse's request to a doctor to mark a drug controlled or not, and a doctor's answer to it. */
export const MARK_ASKED = "asked a doctor to mark a drug controlled", MARK_ANSWERED = "answered a request to mark a drug controlled";
/** Notes the program writes itself about sign-in on a computer (gate 3, B167). */
const SYSTEM_EVENTS = new Set(["sign-in paused", "wrong password", "signed in", "sign-in pause lifted"]);
/** B293: the notes a person writes, and what each needs (`group`: the parts of the save it is in). */
function noteProblem(t: Tables, c: Change, d: Record<string, unknown>, by: StoredRecord, manage: boolean, groupOf: () => Change[]): string | null {
  const what = String(d.what ?? "");
  const about = typeof d.personId === "string" ? t.get("person")?.get(d.personId) : undefined;
  const self = d.personId === c.by;
  const inSave = (f: (p: Change) => boolean) => groupOf().some(p => p !== c && p.by === c.by && f(p));
  switch (what) {
    case "signed in": case "own password chosen": case "this computer set up": case "PIN set": case "PIN changed": case "PIN reset seen": case "PIN being set":   // B325: written by the doctor herself before her PIN is stored
   
      return self ? null : "a note about someone else that only they write about themselves";
    case "one-time password given": case "sign-in pause lifted":
      return manage && about ? null : "only Management gives a one-time password or lifts a sign-in pause";
    case "PIN reset":
      return about && !self && (mayApprove(by) || manage) ? null : "only another doctor (or Management) resets a doctor's PIN";
    case "wrong PIN": case "PIN approval paused":
      return about && can(by.level, "changeStock") ? null : "a note about a PIN typed by someone who can't use one";
    case "Head Doctor named without handover":
      return about && inSave(p => p.recordType === "person" && p.recordId === about.id && p.op === "set" && p.data.headDoctor === true) ? null : "a note about the Head Doctor without naming one in the same save";
    case "Head Doctor's right removed with the Head Doctor's PIN":
      return about && inSave(p => p.recordType === "person" && p.recordId === about.id && p.op === "set" && p.data.cdRight === false) ? null : "a note about the Head Doctor's right without removing it in the same save";
    case "imported a stock list":
      return manage ? null : "only Management loads a stock list";
    case "restored a backup": {   // B288 (hostile round 6): from Manage level only, holding only what a restore holds
      if (!manage) return "only Management restores a backup";
      return groupOf().every(p => p === c || restorePart(p)) ? null : "a save labelled as a restore that holds more than a restore sets back";
    }
    case "accepted a restore": case "refused a restore":
      return manage ? null : "only Management takes or refuses a restore from another computer";
    case "printed the controlled-drug register": {   // Q73 = A: who printed or saved the register (any active person, about herself)
      const dates = (v: unknown) => v === null || v === undefined || isCalendarDate(v);
      const ok = (d.personId === undefined || self) && Array.isArray(d.itemIds) && d.itemIds.length <= 10_000 && d.itemIds.every(x => typeof x === "string")
        && dates(d.from) && dates(d.to) && (d.how === "pdf" || d.how === "print" || d.how === "csv") && typeof d.lines === "number" && Number.isInteger(d.lines) && d.lines >= 0;
      return ok ? null : "a note about printing the register that only its printer writes, about herself";
    }
    case "archived each other: decided":   // Q71 = A
      return manage && typeof d.key === "string" ? null : "only Management decides about two people who archived each other";
    // Q80 (1 Dec 2026): a nurse asks a doctor to make a drug controlled or not controlled; a doctor approves (her mark of that drug
    // in the same save) or declines, once
    case MARK_ASKED: {
      if (by.profession !== "Nurse" || !mayChangeStock(by)) return "only a nurse at Work level or above asks a doctor to mark a drug controlled";
      const it = typeof d.itemId === "string" ? t.get("item")?.get(d.itemId) : undefined;
      if (!it) return "a request about an item that isn't there";
      if (typeof d.on !== "boolean" || !orNull(d.reason, v => textUpTo(v, 500))) return "a request to make a drug controlled or not, with a short reason";
      return null;
    }
    case MARK_ANSWERED: {
      if (!mayApprove(by)) return "only a doctor answers a request to mark a drug controlled";
      const req = typeof d.requestId === "string" ? t.get("event")?.get(d.requestId) : undefined;
      if (!req || req.what !== MARK_ASKED) return "an answer to a request that isn't there";
      if (d.answer !== "approved" && d.answer !== "declined") return "a request is approved or declined";
      if ([...(t.get("event")?.values() ?? [])].some(e => e.what === MARK_ANSWERED && e.requestId === d.requestId)) return "this request has already been answered";
      if (d.answer === "approved" && !inSave(p => p.recordType === "item" && p.op === "set" && p.recordId === String(req.itemId) && p.data?.controlled === req.on)) return "an approval without the doctor's mark of that drug in the same save";
      return null;
    }
    case "witness confirmed": {   // Q74 = A: the witness confirms a register line later, herself
      const l = typeof d.cdlineId === "string" ? t.get("cdline")?.get(d.cdlineId) : undefined;
      return self && l && l.witness === c.by ? null : "only the witness of a register line confirms it, herself";
    }
    default:
      return "a note of a kind the program doesn't write";
  }
}
/** B288: what a restore (Door.rollBackTo) holds: records made again, set back, archived or brought back; never a change by an amount,
 *  a count, a deletion, a frozen record, a note, an import row, a right (only the doctors' right and the Head mark taken away from
 *  someone coming back) or a controlled mark. */
export function restorePart(p: Change): boolean {
  if (!["create", "set", "archive", "restore"].includes(p.op)) return false;
  if (["stocktake", "cdline", "cddecision", "check", "event", "importwait"].includes(p.recordType)) return false;
  const d = (p.data ?? {}) as Record<string, unknown>;
  if (p.recordType === "person") for (const k of Object.keys(d)) {
    if (k === "cdRight" || k === "headDoctor") { if (d[k] !== false || p.op !== "set") return false; continue; }
    if (DANGEROUS.has(k)) return false;
  }
  if (p.recordType === "item" && ("controlled" in d && d.controlled !== false || "controlledNote" in d || "notSameDrug" in d)) return false;
  return true;
}

/** B262: why this person may not change stock, naming the real cause (View level, no medical code yet, not a doctor or nurse). */
export function stockWhy(by: StoredRecord, what = "change stock"): string {
  if (!can(by.level, "changeStock")) return `made by ${String(by.name ?? "someone")} at View level, which can't ${what}`;
  if (by.profession === "Doctor") return `made by ${String(by.name ?? "a doctor")} before typing the medical code, so not yet able to ${what}`;
  return `only doctors and nurses ${what}`;
}

/** F12, B120: what a register line says must fit who wrote it. B239: an old program's line (legacy) is checked as it checked it. */
function cdlineProblem(t: Tables, c: Change, d: Record<string, unknown>, by: StoredRecord, legacy = false, groupOf: () => Change[] = () => [c]): string | null {
  const person = (id: unknown) => typeof id === "string" ? t.get("person")?.get(id) : undefined;
  const kind = String(d.kind);
  if (!CD_KINDS.has(kind)) return "a register line of an unknown kind";
  const item = t.get("item")?.get(String(d.itemId));
  // B251 (Q72 = A): a drug no longer controlled keeps taking register lines made on a computer that still showed it controlled (a
  // take-out given in an emergency while the Head Doctor unticked it elsewhere): the amp really went, so it stays in its register
  if (!item || (item.controlled !== true && ![...(t.get("cdline")?.values() ?? [])].some(l => String(l.itemId) === item.id))) return "a register line for something that isn't a controlled drug";
  const w = person(d.witness);
  // Q80 (1 Dec 2026): a doctor marking a drug controlled opens (or corrects) its register at what the shelves hold alone: no witness.
  // Only her own opening or correction line, in the same save as her mark of that drug (never a confirmed import row: that is stock
  // coming in, witnessed as every booking)
  const marking = (kind === "opening" || kind === "correction") && (d.witness === undefined || d.witness === null) && d.doctor === c.by && mayApprove(by)
    && groupOf().some(p => p.recordType === "item" && (p.op === "set" || p.op === "create") && p.by === c.by && p.recordId === String(d.itemId) && p.data?.controlled === true)
    && !groupOf().some(p => p.recordType === "importwait");
  if (marking) {
    if (kind === "correction") return typeof d.qty === "number" && Number.isInteger(d.qty) && d.qty !== 0 && Math.abs(d.qty) <= AMOUNT_LIMIT ? null : "a correction without a whole number";
    return wholeAtLeast(d.qty, 0) ? null : "a register line without a whole number";
  }
  // B504 (Q122 = A, 11 Dec 2026): a doctor writes every register line alone: no witness named, none asked for
  const alone = (d.witness === undefined || d.witness === null) && mayApprove(by) && (d.doctor === undefined || d.doctor === null || d.doctor === c.by) && !d.askedDoctor;
  if (w && !legacy && !((w.level === "Work" || w.level === "Manage") && (w.profession === "Doctor" || w.profession === "Nurse"))) return "a witness is a doctor or a nurse at Work or Manage level";   // B180 (Q65 = A)
  if (!alone && (!w || w.state !== "Active" || d.witness === c.by || (d.doctor && d.witness === d.doctor) || (d.askedDoctor && d.witness === d.askedDoctor))) return "a register line without a proper witness";
  if (kind === "correction") { if (!(typeof d.qty === "number" && Number.isInteger(d.qty) && d.qty !== 0 && Math.abs(d.qty) <= AMOUNT_LIMIT)) return "a correction without a whole number"; }
  else if (!wholeAtLeast(d.qty, kind === "opening" ? 0 : 1)) return "a register line without a whole number";
  if (kind === "opening" || kind === "correction") return d.doctor === c.by && mayApprove(by) ? null : "only a doctor writes an opening or correction line, in their own name";
  if (kind === "out") {
    if (d.how === "self") return d.doctor === c.by && mayApprove(by) ? null : "only a doctor takes out on their own approval";
    if (d.how === "pin") return !mayChangeStock(by) ? stockWhy(by, "book controlled drugs") : d.doctor !== c.by && mayApprove(person(d.doctor)) ? null : "a take-out approved by someone who isn't a doctor";
    if (d.how === "request") return !mayChangeStock(by) ? stockWhy(by, "book controlled drugs") : d.askedDoctor !== c.by && mayApprove(person(d.askedDoctor)) ? null : "a request to someone who isn't a doctor";
    if (d.how === "emergency") return mayChangeStock(by) ? null : stockWhy(by, "book controlled drugs");
    return "a take-out without how it was approved";
  }
  return mayChangeStock(by) ? null : stockWhy(by, "book controlled drugs");   // in, moved
}

/** B151: a change of a controlled drug's stock by an amount must be the register's own: it names a register line made in the
 *  same save (or a request a doctor approves in this save, or a doctor's confirmed import row, Q80), and its amount and stock
 *  line are exactly what that register line says. */
function registerDeltaProblem(t: Tables, c: Change, d: Record<string, unknown>, cur: StoredRecord, x: RuleCtx, isDoc: () => boolean): string | null {
  const NO = "a controlled drug's stock changes only through the controlled-drug register (the amount and place must be the register line's)";
  const id = d.cdline;
  if (typeof id !== "string") return NO;
  const parts = x.group ? x.group(c) : [c];
  const by = d.by as number;
  const line = t.get("cdline")?.get(id);
  // B286 (hostile round 6): one register line moves the shelf exactly once (a move: once off its place, once onto the other)
  const naming = parts.filter(p => p.recordType === "line" && p.op === "delta" && p.data?.cdline === id);
  // a doctor's confirmed import row (B134, Q80): the shelf is set to the counted number, naming the register line
  const wait = parts.find(p => p.recordType === "importwait" && p.op === "archive" && p.by === c.by);
  if (wait) {
    const w = t.get("importwait")?.get(wait.recordId);
    if (w && w.state !== "Active") return "that waiting row has already been decided (perhaps on another computer)";   // B339: the plain reason
    if (!w || !isDoc()) return NO;
    // B354/B355 (30 Nov 2026): a row the list named for an ordinary item may go into a controlled drug's register (the same drug)
    if (String(w.locationId) !== String(cur.locationId) || (w.itemId && String(w.itemId) !== String(cur.itemId) && t.get("item")?.get(String(w.itemId))?.controlled === true)) return NO;
    if ((Number(cur.qty) || 0) + by !== Number(w.qty)) return NO;
    if (!line || String(line.itemId) !== String(cur.itemId)) return NO;
    // B298 (S5): one stock change in the save, naming the register line the save makes (or, when the register already agrees, its newest)
    if (parts.filter(p => p.recordType === "line" && p.op === "delta").length !== 1) return NO;
    const made = parts.find(p => p.recordType === "cdline" && p.op === "create" && p.by === c.by);
    if (made && made.recordId !== id) return NO;
    return null;
  }
  if (!line || String(line.itemId) !== String(cur.itemId)) return NO;
  const inSave = parts.some(p => p.recordType === "cdline" && p.op === "create" && p.recordId === id && p.by === c.by);
  const here = c.recordId, qty = Number(line.qty);
  if (inSave) {
    switch (String(line.kind)) {
      case "out": return line.how !== "request" && line.lineId === here && by === -qty && naming.length === 1 ? null : NO;
      case "in": case "correction": return line.lineId === here && by === qty && naming.length === 1 ? null : NO;
      case "moved": return ((line.fromLineId === here && by === -qty) || (line.toLineId === here && by === qty)) && naming.length === 2
        && naming.filter(p => p.recordId === here && Number(p.data.by) === by).length === 1 ? null : NO;
      default: return NO;
    }
  }
  if (naming.length !== 1 || (x.cdUsed && x.cdUsed(id))) return NO;
  // a doctor approves a request in this save: it comes off now, once
  const approves = parts.some(p => p.recordType === "cddecision" && p.op === "create" && p.by === c.by && p.data.cdlineId === id && p.data.decision === "approve");
  if (!approves || line.kind !== "out" || line.how !== "request" || line.lineId !== here || by !== -qty) return NO;
  const approvals = [...(t.get("cddecision")?.values() ?? [])].filter(k => k.cdlineId === id && k.decision === "approve").length;
  return approvals <= 1 ? null : "this request was approved already";
}

/** B123, B120, B151: a controlled drug's stock changes only through the register (a booking that names its register line). */
function controlledLineProblem(t: Tables, c: Change, d: Record<string, unknown>, cur: StoredRecord | undefined, x: RuleCtx, isDoc: () => boolean): string | null {
  const itemId = c.op === "create" ? d.itemId : cur?.itemId;
  const NO = "a controlled drug's stock changes only through the controlled-drug register";
  if (c.op === "set" && "itemId" in d && t.get("item")?.get(String(d.itemId))?.controlled === true) return NO;   // a line moved onto a controlled drug
  if (t.get("item")?.get(String(itemId))?.controlled !== true) return null;
  if (c.op === "create") return Number(d.qty ?? 0) === 0 ? null : NO;
  if (c.op === "set") return ["qty", "itemId", "locationId", "state"].some(k => k in d) ? NO : null;
  if (c.op === "count") return NO;
  if (c.op === "delta") return cur ? registerDeltaProblem(t, c, d, cur, x, isDoc) : NO;
  return Number(cur?.qty ?? 0) === 0 ? null : NO;   // archive, restore, delete: only an empty line
}

/** Whether the person named in `c` may make it, given the records `t` as they are now here. */
export function ruleProblem(t: Tables, c: Change, real: boolean, x: RuleCtx): string | null {
  const people = t.get("person") ?? new Map<string, StoredRecord>();
  if (c.app && c.app !== APP_CODE) return TYPES.has(c.recordType) ? "another app can't change this app's records" : null;   // F4.1: other REACH apps' own records
  const shape = shapeProblem(c); if (shape) return shape;
  if (!TYPES.has(c.recordType)) return `unknown kind of record (${c.recordType}): made by a newer program?`;
  const d = (c.data ?? {}) as Record<string, unknown>;
  if (real && "demo" in d) return "the DEMO mark doesn't travel on the real side";                              // B82
  const cur = t.get(c.recordType)?.get(c.recordId);
  if (c.op === "create" && cur) return "a second “create” for a record that already exists";                     // B83
  if (FROZEN.has(c.recordType) && c.op !== "create") return "a frozen record never changes";
  if (c.recordType === "event" && c.op !== "create") return "a note in the log never changes and is never removed";   // B168
  // B150: a change by an amount (or a count) only for amounts; the rules for that field below apply to it as to a "set"
  if (c.op === "delta" && !(AMOUNT_FIELDS[c.recordType] ?? []).includes(String(d.field))) return "a change by an amount is only for amounts";
  if (c.op === "count" && !AMOUNT_FIELDS[c.recordType]) return "a count is only for stock lines";
  if (c.op === "set" && c.recordType !== "person") for (const k of STAMPS) if (k in d) return `“${k}” is never set directly`;   // B151
  const vp = valueProblem(t, c, d, x); if (vp) return vp;   // B156, B157
  if (c.by === "system") return systemProblem(people, c, d, x);
  if (!real && c.by === "demo" && c.messageId.startsWith("seed-")) return null;
  if (c.by === "setup") {   // B118: the first Management person, once, into data with nobody at Manage level and no set-up before
    if (!(c.recordType === "person" && c.op === "create" && d.level === "Manage")) return "a first-start set-up can only add the first Management person";
    if ([...people.values()].some(p => p.level === "Manage" || p.createdBy === "setup")) return "a first-start set-up on a computer that already has Management";
    for (const k of Object.keys(d)) if (!SETUP_KEYS.has(k)) return `“${k}” can't be set at the first start`;
    return orNull(d.name, v => textUpTo(v, MAX_NAME)) ? null : `a name of at most ${MAX_NAME} letters`;
  }
  const by = people.get(c.by);
  if (!by) return "made by someone who isn't in the people list";
  /** B239: a change of the old format: the rules added since (own profession, witness's level and profession, Head Doctor handover) don't apply */
  const legacy = isLegacy(c) && c.at < (x.legacyBefore ?? Infinity);
  if (by.state !== "Active") return `made by ${String(by.name)} while archived`;
  if (c.op === "set" && !Object.keys(d).length && !legacy) return "a change that changes nothing";   // B297 (hostile round 6)
  const manage = can(by.level, "changeSettings");
  const stock = mayChangeStock(by) || (manage && x.load(c));
  const isHead = () => headDoctors([...people.values()]).some(h => h.id === c.by);
  const isDoc = () => mayApprove(by);   // Q80: any doctor marks a drug controlled or not, answers the same-drug question and decides import rows
  const cdLines = () => [...(t.get("cdline")?.values() ?? [])] as unknown as Partial<CdLine>[];
  switch (c.recordType) {
    case "event":   // B192: only someone at Manage level takes or refuses a restore made on another computer
      // B307 (hostile round 7): the old program's notes get the same allow-list, with one difference: its restore (a run, not a marked
      // save, and its own parts) is checked as it wrote it, by Management. The other kinds it wrote (own password chosen, this computer
      // set up, one-time password given, PIN approval paused, imported a stock list) have the same writers today.
      if (legacy && d.what === "restored a backup") return manage ? null : "only Management restores a backup";
      // B335 (hostile round 8): an answer to a restore is judged as the computer that gave it saw it, without that restore: someone at
      // Manage level right before the restore may answer it, even when the restore itself (bringing someone back who then wins a
      // lock-out race) leaves her below Manage level afterwards. Otherwise taking it would refuse its own acceptance, and the computers
      // would disagree for good
      if ((d.what === "accepted a restore" || d.what === "refused a restore") && !manage && typeof d.save === "string" && x.managerBefore && x.managerBefore(d.save, c.by)) return null;
      return noteProblem(t, c, d, by, manage, () => x.group ? x.group(c) : [c]);   // B293, B288 (hostile round 6)
    case "check": {   // B116
      if (typeof d.save !== "string" || c.recordId !== "chk-" + d.save) return "a check mark that names no change";
      if (!(manage || isHead())) return "only Management or the Head Doctor marks a change as checked";
      return x.author && x.author(d.save) === c.by ? "nobody marks their own work as checked" : null;   // B176
    }
    case "person": {
      const doctors = [...people.values()].filter(p => mayApprove(p));
      if (c.op === "create") {   // B120: a new person comes with no rights; they are given one by one, each by whoever may
        if (!manage) return "only Management adds, archives or removes people";
        for (const k of Object.keys(d)) if (DANGEROUS.has(k) && k !== "level") return `“${k}” can't be set when a person is added`;
        if ("level" in d && !isLevel(d.level)) return "a level is View, Work or Manage";
        return orNull(d.name, v => textUpTo(v, MAX_NAME)) ? null : `a name of at most ${MAX_NAME} letters`;
      }
      if (c.op === "archive" || c.op === "delete") {
        if (!manage) return "only Management adds, archives or removes people";
        if (cur && mayApprove(cur) && doctors.length <= 1) return "the only doctor who can approve controlled drugs can't be archived or deleted";   // B124
        if (c.op === "delete" && cur) {   // B126 (Q55 = A)
          if (cur.level === "Manage") return "a Management person is archived, never deleted";
          if (x.made(cur.id)) return "someone who has made changes is archived, never deleted";
          // B178: named in the register (wrote, witnessed, approved, was asked, decided): never deleted
          if (registerNamesPerson(cdLines() as any, [...(t.get("cddecision")?.values() ?? [])] as any, cur.id)) return "someone named in the controlled-drug register is archived, never deleted";
        }
        return null;
      }
      if (c.op === "restore") return manage ? null : "only Management adds, archives or removes people";
      const self = c.recordId === c.by;
      for (const k of Object.keys(d)) {
        if (!DANGEROUS.has(k)) { if (!manage) return "only Management changes people's details"; if (k === "name" && !orNull(d.name, v => textUpTo(v, MAX_NAME))) return `a name of at most ${MAX_NAME} letters`; continue; }
        if (k === "level") {
          if (!manage) return "only Management changes levels"; if (!isLevel(d.level)) return "a level is View, Work or Manage";
          // B152, B96: the only doctor who may approve is never lowered to View (the same check as the store's)
          if (d.level === "View" && cur && cur.state === "Active" && cur.cdRight === true && cur.profession === "Doctor"
            && [...people.values()].filter(p => p.state === "Active" && p.cdRight === true && p.profession === "Doctor" && p.level !== "View").length <= 1) return "the only doctor who can approve controlled drugs can't be lowered to View";
          // B191: the Head Doctor who may approve is never lowered to View: she hands the mark over first (the same as core checkLevelChange)
          if (d.level === "View" && cur && currentHead(t) === cur.id && !(d.headDoctor === false && c.by === cur.id)) return "the Head Doctor hands the Head Doctor mark over before she is lowered to View";
        }
        else if (k === "profession") {
          if (!manage || (self && !legacy)) return self ? "nobody changes their own profession" : "only Management sets a profession";   // B239: the old program let Management set their own
          if (!PROFESSION_NAMES.has(String(d.profession))) return "a profession is Doctor, Nurse or Other";
          if (cur && d.profession !== cur.profession && mayApprove(cur)) return "someone on the doctors' list keeps the profession Doctor until a doctor removes them";   // B152, Q31
        }
        else if (k === "medicalCode") {
          if (!self) return "only the doctor types their own medical code";
          if (!legacy && ("profession" in d ? d.profession : cur?.profession) !== "Doctor") return "only a doctor has a medical code";   // B291 (hostile round 6)
          const code = typeof d.medicalCode === "string" ? d.medicalCode.trim() : "";
          if (code.length < 3 || code.length > 40) return "a medical code is 3 to 40 characters";   // B152: a doctor's code is never emptied this way
          const norm = (s: string) => s.trim().replace(/\s+/g, " ").toUpperCase();
          if ([...people.values()].some(p => p.id !== c.recordId && typeof p.medicalCode === "string" && norm(p.medicalCode) === norm(code))) return "that medical code belongs to someone else";
        }
        else if (k === "cdRight") {
          if (typeof d.cdRight !== "boolean") return "the doctors' right is on or off";
          if (d.cdRight === true) { if (self) return "nobody gives the doctors' right to themselves"; if (!(mayApprove(by) || (manage && doctors.length === 0))) return "only a doctor (or Management for the first doctor) gives the doctors' right"; }
          else {
            if (!mayApprove(by) && !(manage && (!cur || !mayApprove(cur)))) return "only a doctor removes the doctors' right";
            // B260: taking the right from the Head Doctor who may approve takes her Head mark: a handover, so only her own change does it
            if (cur && !self && currentHead(t) === cur.id) return "the Head Doctor's own right is removed only by the Head Doctor (who hands the Head Doctor mark over first)";
          }
        }
        else if (k === "headDoctor" || k === "headAt") {
          if (k === "headDoctor" && typeof d.headDoctor !== "boolean") return "the Head Doctor mark is on or off";
          if (k === "headAt" && !(typeof d.headAt === "number")) return "a time is a number";
          if (d.headDoctor === true && !mayApprove(cur)) return "only a doctor on the doctors' list can be Head Doctor";
          // losing the doctors' list, View level or the profession Doctor takes the Head mark with it (those keys' own rules apply)
          if (d.headDoctor === false && !("headAt" in d) && (d.cdRight === false || d.level === "View" || ("profession" in d && d.profession !== "Doctor"))) continue;
          // B179 (Q64 = A): the Head Doctor hands the mark over; Management names one only when there is no Head Doctor who still may approve
          const current = currentHead(t);
          // B190: a handover is a save made by the person who was the Head Doctor when the save began, who takes her own mark off
          // in it (checked first); anyone else's "handover" counts for nothing
          const startHead = x.headBefore ? x.headBefore(c) : current;
          const handing = !!startHead && startHead === c.by && (x.group ? x.group(c) : [c]).some(p => p.recordType === "person" && p.recordId === c.by && p.by === c.by && p.op === "set" && p.data.headDoctor === false);
          if (legacy && (manage || current === c.by)) continue;   // B239: the old program let Management name the Head Doctor
          // B347 (hostile round 8, asked by the people fixer: SELF_HEAD_RULE): the only doctor is the Head Doctor without a mark; when she
          // gives a second doctor the right, she marks herself Head in the same save (so the Head Doctor doesn't silently end)
          if (d.headDoctor !== false && self && !current && doctors.length === 1 && doctors[0].id === c.by
            && (x.group ? x.group(c) : [c]).some(p => p.recordType === "person" && p.recordId !== c.by && p.by === c.by && p.op === "set" && p.data?.cdRight === true)) continue;
          if (current ? current !== c.by : !(manage || handing)) return current ? "only the Head Doctor hands the Head Doctor mark over" : "only Management names the Head Doctor";
        }
        else return `“${k}” can't be set`;
      }
      return null;
    }
    case "item": {
      // B120, B123, Q80 (1 Dec 2026): only a doctor (on the doctors' list, medical code typed, Work level or above) marks a drug
      // controlled or not controlled, in a create too; a loading or a restore gives no exception. A nurse asks a doctor (a request note).
      if ((c.op === "set" || c.op === "create") && "controlled" in d && typeof d.controlled !== "boolean") return "the controlled mark is on or off";
      // B287 (hostile round 6), Q80: "not the same drug" (and the controlled note) only by a doctor, when an item is made too
      if ((c.op === "set" && ("controlled" in d || "controlledNote" in d || "notSameDrug" in d)) || (c.op === "create" && (d.controlled === true || "controlledNote" in d || "notSameDrug" in d))) return isDoc() ? null : "only a doctor marks a drug controlled or not controlled";
      if (c.op === "create") for (const k of ["lastCountAt", "lastCountBy"]) if (k in d) return `“${k}” is never set directly`;   // B298 (S9)
      if (c.op === "delete" && cur && registerNamesStock(cdLines() as any, "item", cur.id)) return "a drug with a controlled-drug register is never deleted";   // B178
      // B199: a controlled drug (its name, unit, state, anything) is changed only by the Head Doctor; Q80: its mark alone (no longer
      // controlled, with the reason) by any doctor
      // B417 (Q83 = A, 3 Dec 2026): its name, unit and category by any doctor too (the screen asks her PIN)
      if (c.op === "archive" && cur?.controlled === true && !isHead() && [...(t.get("line")?.values() ?? [])].some(l => l.itemId === cur.id && l.state === "Active" && Number(l.qty) !== 0)) return "a controlled drug's stock is taken out in the register before it is deleted";
      if ((c.op === "archive" || c.op === "restore") && cur?.controlled === true && isDoc()) return stock ? null : stockWhy(by);   // B506
      if (c.op !== "create" && cur?.controlled === true && !isHead()) {
        const details = c.op === "set" && Object.keys(d).every(k => CD_MARK.has(k) || CD_DETAILS.has(k));
        if (!details) return "only the Head Doctor changes a controlled drug";
        if (!isDoc()) return "only a doctor changes a controlled drug";
      }
      if (c.op === "set") for (const k of Object.keys(d)) if (!ITEM_FIELDS.has(k)) return `“${k.slice(0, 40)}” can't be set on an item`;
      return stock ? null : stockWhy(by);
    }
    case "line": {
      if (c.op === "set" && ("locationId" in d || "itemId" in d)) return "a line's item and place change only by moving its stock";   // B151
      if (c.op === "delete" && cur && registerNamesStock(cdLines() as any, "line", cur.id)) return "a stock line the controlled-drug register names is never deleted";   // B178
      if (c.op === "create") for (const k of ["lastCountAt", "lastCountBy"]) if (k in d) return `“${k}” is never set directly`;   // B298 (S9)
      const cl = controlledLineProblem(t, c, d, cur, x, isDoc); if (cl) return cl;
      // B366 (final round 2): Management restoring a bag brings back its lines that still hold stock, in the same save as the bag
      const bagBack = c.op === "restore" && manage && !!cur && (x.group ? x.group(c) : [c]).some(p => p.recordType === "location" && p.op === "restore" && p.recordId === String(cur.locationId) && p.by === c.by);
      if (!stock && !bagBack) return stockWhy(by);
      // B287 (hostile round 6): an ordinary item that may be a controlled drug (the Head Doctor's list) changes no stock until she answers
      if (!legacy && x.sameDrug) {
        const itemId = String(c.op === "create" ? d.itemId : cur?.itemId);
        // a new item with its first line, saved together, is taken as it comes (made on a computer that may not have known the drug
        // was controlled, or loaded before; the store lets it in the same way) and is frozen from then on
        const newItem = () => (x.group ? x.group(c) : [c]).some(p => p.recordType === "item" && p.op === "create" && p.recordId === itemId && p.by === c.by);
        const moves = c.op === "delta" || c.op === "count" || (c.op === "create" && Number(d.qty ?? 0) !== 0 && !newItem())
          || (c.op === "set" && "qty" in d && Number(d.qty) !== Number(cur?.qty ?? 0))
          || ((c.op === "archive" || c.op === "restore" || c.op === "delete") && Number(cur?.qty ?? 0) !== 0);
        const w = moves ? x.sameDrug(itemId) : null;
        if (w) return `${String(t.get("item")?.get(itemId)?.name ?? "this item")} has ${w.how === "same" ? "the same name as" : "a name close to"} the controlled drug ${w.name}: its stock changes only after a doctor decides whether it is that drug`;
      }
      return null;
    }
    case "stocktake": {
      if (!can(by.level, "changeStock")) return "View level can't freeze a stock take";
      // B298 (S6): a stock take is a label and a list of lines with whole amounts (what the store copies); its numbers can't be
      // checked against the shelves, as another computer may have changed them meanwhile
      if (c.op === "create" && !legacy) {
        if (!textUpTo(d.name, 200) || !Array.isArray(d.lines) || d.lines.length > 100_000) return "a stock take is a label and a list of lines";
        for (const l of d.lines as unknown[]) { const r = l as Record<string, unknown>; if (!isObj(r) || typeof r.lineId !== "string" || !(typeof r.qty === "number" && Number.isInteger(r.qty) && Math.abs(r.qty) <= AMOUNT_LIMIT)) return "a stock take line without its line or a whole amount"; }
      }
      return null;
    }
    case "cdline": return cdlineProblem(t, c, d, by, legacy, () => x.group ? x.group(c) : [c]);
    case "cddecision": {
      if (!mayApprove(by)) return "only a doctor decides on a controlled-drug request";
      const line = t.get("cdline")?.get(String(d.cdlineId));
      if (!line) return "a decision on a register line that isn't there";
      if (line.createdBy === c.by || line.witness === c.by) return "a doctor can't decide on a line they wrote or witnessed";
      if (!["approve", "refuse", "query"].includes(String(d.decision))) return "an unknown decision";
      if (d.decision === "refuse" && line.how !== "request") return "only a request can be refused";
      // Q75 = A: a request sent to a named doctor is answered only by that doctor or the Head Doctor
      if (!legacy && line.how === "request" && typeof line.askedDoctor === "string" && line.askedDoctor !== c.by && !isHead()) return "a request sent to a doctor is answered only by that doctor or the Head Doctor";
      if (!legacy) {   // B298 (S4): a line is answered once (approve or refuse); a request's approval takes it off the shelf in the same save
        const decided = [...(t.get("cddecision")?.values() ?? [])].some(k => k.cdlineId === line.id && (k.decision === "approve" || k.decision === "refuse"));
        if (decided) return "this line has already been answered";
        if (d.decision === "approve" && line.how === "request") {
          const g = x.group ? x.group(c) : [c];
          const takes = g.filter(p => p.recordType === "line" && p.op === "delta" && p.data.cdline === line.id && p.by === c.by);
          if (takes.length !== 1) return "an approved request comes off the shelf in the same save, once";
        }
        if (d.decision === "approve" && line.how !== "request" && line.how !== "emergency") return "only a request or an emergency is approved";
      }
      return null;
    }
    case "importwait":
      if (c.op === "create") return manage ? null : "only Management loads a stock list";
      // B200, Q80: a waiting row (a drug that may be controlled) is decided only by a doctor, by confirming it; it is never rewritten
      if (c.op !== "archive") return "a waiting import row is only decided by a doctor, never changed";
      if (cur?.state === "Archived") return "that waiting row has already been decided";   // B117, B134: confirming twice changes nothing
      return isDoc() ? null : "only a doctor decides on a waiting import row";
    case "training": return can(by.level, "manageTraining") ? null : "only Management records training";
    case "libfolder": case "libitem": case "libedition": case "libextra": case "libstar":   // MD5 (F20.9)
      return libraryProblem({ get: (type, id) => t.get(type)?.get(id), all: type => [...(t.get(type)?.values() ?? [])] }, c, by);
    default: {       // location, category, department, course, country, settings
      if (!manage) return "only Management changes settings";
      return listProblem(t, c, d, cur);
    }
  }
}

/** Q80: the fields of a drug's controlled mark (a doctor changes these alone, on a controlled drug too). */
const CD_MARK = new Set(["controlled", "controlledNote", "notSameDrug"]);
/** B417 (Q83 = A): a controlled drug's details any doctor changes (its name, unit, category). */
const CD_DETAILS = new Set(["name", "unit", "categoryId"]);
/** B199: the fields an item "set" may carry (the controlled mark has its own rule above; restores set the others back). */
const ITEM_FIELDS = new Set(["name", "unit", "categoryId", "category", "itemNo", "controlled", "controlledNote", "notSameDrug", "toCheck", "country", "notes", "note"]);
/** B206: the fields the base's settings and a country have (what the Settings screen saves; restores set the same back). */
const SETTINGS_FIELDS = new Set(["programName", "baseName", "country", "timeZone", "dateStyle", "dayShift", "nightShift"]);
const COUNTRY_FIELDS = new Set(["code", "name", "timeZone", "country"]);
/** B204, B206: places and the other lists, settings and countries. */
function listProblem(t: Tables, c: Change, d: Record<string, unknown>, cur: StoredRecord | undefined): string | null {
  const r = c.recordType;
  if (r === "location") {
    // B204: a place that holds stock lines (in use or archived) is never deleted; a place's kind (Store or bag) never changes
    if (c.op === "delete" && [...(t.get("line")?.values() ?? [])].some(l => String(l.locationId) === c.recordId)) return "a place that holds stock lines is never deleted (archive it once it is empty)";
    if (c.op === "set" && "kind" in d && (!cur || d.kind !== cur.kind)) return "a place's kind (Store or bag) never changes";
    if (c.op === "create" && "kind" in d && d.kind !== "bag" && d.kind !== "store") return "a place is the Store or a bag";
    if (c.op === "create" && d.kind === "store" && [...(t.get("location")?.values() ?? [])].some(l => l.kind === "store")) return "a base has one Store";
  }
  if (r === "settings" && (c.op === "create" || c.op === "set")) {
    if (c.recordId !== "base") return "the settings are the base's settings";
    for (const k of Object.keys(d)) if (!SETTINGS_FIELDS.has(k)) return `“${k.slice(0, 40)}” isn't a setting`;
  }
  if (r === "country" && (c.op === "create" || c.op === "set")) {
    for (const k of Object.keys(d)) if (!COUNTRY_FIELDS.has(k)) return `“${k.slice(0, 40)}” isn't part of a country`;
    for (const k of ["code", "country"]) if (k in d && !(typeof d[k] === "string" && /^[A-Z]{2}$/.test(d[k] as string))) return "a country code is two capital letters";
  }
  return null;
}

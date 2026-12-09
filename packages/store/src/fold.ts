// Work out the records from the change messages (event folding). Every computer folds the same messages in the
// same order, so every computer ends up with the same records. The activity log (F4) uses the same steps, so the
// log and the records can never disagree.
import { changeOrder, can, isLevel, LEVELS, mayApprove, mayChangeStock, sameOrNearDrugOf, sameDrugKey, cdItemId, APP_CODE, type Change, type StoredRecord } from "@md/core";
import { CdShelves } from "./cdShelves";
import { ruleProblem, shapeProblem, saveOf, isLoadEvent, isLegacy, isCarryNote, legacyLoadRuns, deviceOfId, currentHead, restorePart, hashText, REPAIR_DEVICE, ID_MARK, FUTURE_MS, FORMAT, type RuleCtx, type Saved } from "./incoming";

export interface CountFlag { recordType: string; recordId: string; counts: { messageId: string; qty: number; by: string; at: number }[]; used: number }
/** B116 (Q51 = A): a real-world change (stock, counts, register, stock take) made by someone who had lost the right at that moment:
 *  kept, and listed for Management and the Head Doctor until one of them marks it checked. */
export interface CheckAfterLoss { key: string; messageIds: string[]; by: string; at: number; why: string; recordTypes: string[];
  /** Q68 = A: how many whole days after the right was lost it was made (0: the same day) */
  daysLate: number }
/** Q71 = A (B155): two people archived (or lowered) each other on two computers while apart (neither change had the other): neither
 *  counts, both stay as they were, and every Manage person is asked to decide. Open until one of them is archived, restored or has
 *  her level changed again by someone who had both changes, or a Manage person marks it decided. */
export interface MutualTake { key: string; a: string; b: string; at: number; messageIds: string[] }
export const MUTUAL_WHY = "two people archived (or lowered) each other while the computers were apart: neither counts, Management decides";
export const MUTUAL_DECIDED = "archived each other: decided";
export interface Folded { records: Map<string, Map<string, StoredRecord>>; flags: CountFlag[]; refused: { change: Change; why: string }[]; toCheck: CheckAfterLoss[]; mutual: MutualTake[];
  /** B292: the lock-out repairs the rules made themselves (not stored; shown in the log). */
  repairs: Change[];
  /** B378 (final normal-use round 4): ids of changes refused under Q71 (archived each other) whose pair is settled since (“Keep both as
   *  they are”, or a later change by someone who had both): still refused, but no longer a “do it again” note. */
  settled?: string[] }
export type Tables = Map<string, Map<string, StoredRecord>>;
/** Records that can never change after they are made (F11.1). B168: notes in the log (events) too. */
export const FROZEN = new Set(["stocktake", "cdline", "cddecision", "check", "event", "libedition", "libextra"]);   // F11.1; F12.8: register lines and doctors' decisions never change

/** Applies one message. Returns the record before and after (undefined = didn't exist / was removed). */
export function step(records: Tables, c: Change, country = ""): { before?: StoredRecord; after?: StoredRecord } {
  let t = records.get(c.recordType);
  if (!t) { t = new Map(); records.set(c.recordType, t); }
  const cur = t.get(c.recordId);
  // F11.1: a stock take is frozen when it is made. Nothing after its first message changes it — from this computer or any other.
  if (FROZEN.has(c.recordType) && c.op !== "create") return { before: cur, after: cur };
  const touch = (r: StoredRecord): StoredRecord => ({ ...r, changedAt: c.at, changedBy: c.by });
  let next: StoredRecord | undefined = cur;
  switch (c.op) {
    case "create":
      if (!cur) next = { ...(c.data as object), id: c.recordId, createdAt: c.at, createdBy: c.by, changedAt: c.at, changedBy: c.by, country: (c.data.country as string) || country, state: "Active" } as StoredRecord;
      break;
    case "set":
      if (cur) { const { id, createdAt, createdBy, ...rest } = c.data as any; next = touch({ ...cur, ...rest }); }
      break;
    case "delta":
      if (cur) { const f = String(c.data.field); const by = Number(c.data.by) || 0; next = touch({ ...cur, [f]: (Number(cur[f]) || 0) + by }); }
      break;
    case "count":
      if (cur) next = touch({ ...cur, qty: Number(c.data.qty), lastCountAt: c.at, lastCountBy: c.by });
      break;
    case "archive": if (cur) next = touch({ ...cur, state: "Archived" }); break;
    case "restore": if (cur) next = touch({ ...cur, state: "Active" }); break;
    case "delete": next = undefined; break;
  }
  if (next) t.set(c.recordId, next); else t.delete(c.recordId);
  return { before: cur, after: next };
}

/**
 * B59: the base's country as its settings say (the latest settings/base message with a country), for records whose own
 * message carries none (made before B59). New records carry it themselves (the door stamps it), so it never moves later.
 */
export function baseCountry(changes: Change[]): string {
  let country = "";
  for (const c of [...changes].sort(changeOrder)) if (c.recordType === "settings" && c.recordId === "base" && typeof (c.data as any)?.country === "string") country = (c.data as any).country;
  return country;
}

/** B116: the kinds of change that record something that really happened (kept, marked, when the person had just lost the right).
 *  B163: a doctor's decision (an approval takes the drug off the shelf in the same save) too. */
const REAL_WORLD = new Set(["line", "cdline", "stocktake", "event", "item", "cddecision"]);
/** B177 (Q66 = A): such work is kept and listed only when made within 3 days after the right was lost; later work is refused.
 *  Q68 = A: a controlled-drug register line (or a doctor's decision on one) is always kept and listed, however late. */
export const KEEP_AFTER_LOSS_MS = 72 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
/** How much a person may do, to keep the most able version of them before a right was taken away (B116). */
const ability = (p: StoredRecord) => (p.state === "Active" ? 1 : 0) + (mayChangeStock(p) ? 2 : 0) + (mayApprove(p) ? 4 : 0) + (can(p.level, "changeSettings") ? 8 : 0);
const LOSS_FIELDS = ["level", "cdRight", "profession", "medicalCode", "state"];

/** B153: the parts of one save: the same save id, made on the same computer by the same person. A part claiming the save from
 *  another computer or person is a save of its own (and refused alone, as it can never be whole). */
export const saveKey = (c: Change): string | null => { const s = saveOf(c); return s ? `${s}|${String(c.device ?? "")}|${c.by}` : null; };
/** B155, B202: the newest time of each other computer's changes the computer making `c` had then. A change made by this version
 *  (its id names its computer) without a mark had seen nothing; null only for older changes. */
/** B298 (S2): a change without a mark from a computer that already wrote marked changes before it saw nothing either. */
const seenWith = (firstFmt: Map<string, number>) => (c: Change): Record<string, number> | null => {
  const s = (c as { seen?: unknown }).seen; if (s && typeof s === "object") return s as Record<string, number>;
  if (deviceOfId(c.messageId) !== null) return {};
  return typeof c.device === "string" && (firstFmt.get(c.device) ?? Infinity) < c.at ? {} : null;
};
const saw = (seen: Record<string, number> | null, dv: unknown, at: number) => !!seen && typeof dv === "string" && Number(seen[dv]) >= at;
const sameValue = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
/** B209: notes about a sign-in try only (they name a person without her having done anything). */
const ATTEMPT_ONLY = new Set(["wrong password", "sign-in paused", "sign-in pause lifted"]);
/** B193: what a real stock-list loading save holds (InventoryStore.loadImport): new bags, items, lines, waiting rows and its note,
 *  counts of lines already there and their "to check" note. A save labelled as a loading that holds anything else gives no right. */
const loadingPart = (c: Change) => (c.op === "create" && ["item", "line", "importwait", "category", "event"].includes(c.recordType))
  || (c.op === "create" && c.recordType === "location" && c.data.kind === "bag")
  || (c.recordType === "line" && c.op === "count")
  || (c.recordType === "line" && c.op === "set" && Object.keys(c.data).every(k => k === "toCheck"));
/** B155: a change that may take a right away from the person it names (an archive, a delete, or a change of level or rights). */
const mayTakeRight = (c: Change) => c.recordType === "person" && c.by !== c.recordId && typeof c.device === "string" && (c.op === "archive" || c.op === "delete"
  || (c.op === "set" && (c.data.cdRight === false || ("level" in c.data && c.data.level !== "Manage") || ("profession" in c.data && c.data.profession !== "Doctor") || c.data.state !== undefined)));   // never a change that only gives a right

/**
 * B82 (Q46 = A): on the real side every change is checked against the rules at the moment it was made, in time order,
 * so every computer with the same changes ends up with the same records; a change that breaks a rule is left out (refused).
 * B117: the parts of one save are checked as one, at the place of its first part: all kept, or all refused.
 * B119: the result depends only on which changes there are, never on the order they arrived in.
 * B155: a change carrying a "seen" mark is checked after every change that could take its maker's right away and that its
 * computer hadn't seen yet, whatever time its (perhaps wrong) clock gave it. So a Mac with its clock set back can't act before
 * an archive it never saw; work in the real world made that way is still kept and listed to check (B116).
 * B149: never throws; a change that would make folding fail is left out (refused).
 */
/** `refuse` (B384, final normal-use round 4): ids of changes this computer's own fold refused: a save made only of them is refused again
 *  without being tried, while they still take part in everything worked out before (who took whose right, what each computer had seen),
 *  as they did in that fold. So the fold of a backup made now gives what this computer shows now (backupState). */
export function fold(changes: Change[], country?: string, o: { rules?: boolean; legacyBefore?: number; refuse?: Set<string> } = {}): Folded {
  let sorted: Change[];
  try { sorted = changes.filter(c => !shapeProblem(c)).sort(changeOrder); } catch { sorted = []; }
  if (country === undefined) { try { country = baseCountry(sorted); } catch { country = ""; } }
  if (!o.rules) return foldPass(sorted, country, false, null);
  // B244: a change the rules refuse never takes part in anything (the order of checking, B155 moves, who is named, who wrote a
  // save, a restore's acceptance): folded again without the refused changes' influence until no refused change has any. Only the
  // set of changes decides, so every computer gets the same result whatever it holds aside.
  let infl: Set<Change> | null = null;
  let res = foldPass(sorted, country, true, null, o.legacyBefore, o.refuse);
  for (let k = 0; k < MAX_PASSES; k++) {
    const out = new Set(res.refused.map(r => r.change));
    if (!out.size || (infl !== null && ![...out].some(c => infl!.has(c)))) break;
    infl = new Set(sorted.filter(c => !out.has(c)));
    res = foldPass(sorted, country, true, infl, o.legacyBefore, o.refuse);
  }
  return res;
}
/** B330, B331 (hostile round 8): the end of the old program's window: lines of the old form dated before it keep the rules the old
 *  program made them with. Only the set of kept changes decides it, so every computer holding them gets the same, and a computer joining
 *  never moves it:
 *  - there is a window only when the data's first-start set-up was itself made by the old program (data begun with this version never
 *    held old-program lines, so none gets the old rules, whatever a line says);
 *  - it ends at the EARLIEST carry note (the program writes one on the computer that carried the old data over): a note added can only
 *    close the window further, never open it; no carry note anywhere: no window. -Infinity when there is none. */
export function carryWindow(sorted: Change[], I: (c: Change) => boolean = () => true): number {
  let setup: Change | undefined;
  for (const c of sorted) if (I(c) && c.by === "setup" && c.recordType === "person" && c.op === "create") { setup = c; break; }
  if (!setup || !isLegacy(setup)) return -Infinity;
  let end = Infinity;
  for (const c of sorted) if (I(c) && c.by === "system" && c.recordType === "event" && isCarryNote(c)) { const at = Math.min(Number(c.data.carriedAt), c.at); if (at < end) end = at; }
  return end === Infinity ? -Infinity : end;
}
/** B292: the repair notes' kind (written by the rules themselves). */
export const LOCKOUT_NOTE = "nobody was left at Manage level";
/** B244: the most folds made to leave the refused changes' influence out (in practice two at most). */
const MAX_PASSES = 4;
const isRestoreEv = (c: Change) => isLoadEvent(c) && c.data.what === "restored a backup";
/** B246: a part of a restore the rules refuse because only the Head Doctor or the register changes it (a controlled drug, its
 *  stock lines, an import row) is left out; the rest of the restore still counts. */
function headOnlyPart(t: Tables, c: Change, sameDrug?: (itemId: string) => unknown): boolean {
  if (c.recordType === "importwait") return true;
  const items = t.get("item");
  if (c.recordType === "item") return items?.get(c.recordId)?.controlled === true || "controlled" in (c.data ?? {}) || "controlledNote" in (c.data ?? {}) || "notSameDrug" in (c.data ?? {});
  if (c.recordType === "line") { const l = t.get("line")?.get(c.recordId); const itemId = l ? l.itemId : c.data?.itemId; return items?.get(String(itemId))?.controlled === true || !!(sameDrug && sameDrug(String(itemId))); }   // B287: or waiting for the Head Doctor's answer
  return false;
}

function foldPass(sorted: Change[], country: string, rules: boolean, infl: Set<Change> | null, legacyBeforeOpt?: number, refuse?: Set<string>): Folded {
  const repairs: Change[] = [];
  const I = (c: Change) => infl === null || infl.has(c);   // B244: may this change influence others
  const refused: { change: Change; why: string }[] = [];
  const toCheck: CheckAfterLoss[] = [];
  const records: Tables = new Map();
  let mutualPairs: [Change, Change][] = []; const mutualGroups = new Map<string, string[]>(); /* B378: each pair change's whole save */ let seenOfAll: (c: Change) => Record<string, number> | null = () => null;
  const shelves = new CdShelves(records);   // Q72 = A: a controlled drug's shelves come from its register
  const countsByBase = new Map<string, Change[]>(); // key: type|id|basedOn
  const counted = (c: Change, before: StoredRecord | undefined) => {
    if (c.op !== "count" || !before) return;
    const key = `${c.recordType}|${c.recordId}|${String(c.data.basedOn ?? "")}`;
    const list = countsByBase.get(key) || []; list.push(c); countsByBase.set(key, list);
  };
  if (!rules) {
    for (const c of sorted) { try { const { before, after } = step(records, c, country); counted(c, before); if (before !== after && !(c.op === "create" && before)) shelves.after([c]); } catch { refused.push({ change: c, why: "a change that can't be used" }); } }
  } else {
    // B209: a person named anywhere in the data (she made a change, signed in, is a register line's witness or doctor) is never
    // deleted. The rules refuse a delete when that is known before it; when it only comes later in time (two computers apart),
    // the delete counts as an archive, so the result never depends on the order the changes arrived in
    // B298 (S2): when each computer first wrote a marked change (a change of its own name after that, without a mark, saw nothing)
    const firstFmt = new Map<string, number>();
    for (const c of sorted) if (typeof (c as { format?: unknown }).format === "number" && typeof c.device === "string" && deviceOfId(c.messageId) === c.device && !((firstFmt.get(c.device) ?? Infinity) <= c.at)) firstFmt.set(c.device, c.at);
    const seenOf = seenWith(firstFmt); seenOfAll = seenOf;
    const named = new Set<string>();
    for (const c of sorted) {
      if (!I(c)) continue;
      named.add(c.by);
      const d = c.data ?? {};
      if (c.recordType === "cdline") for (const k of ["witness", "doctor", "askedDoctor"]) if (typeof d[k] === "string") named.add(d[k] as string);
      if (c.recordType === "event" && typeof d.personId === "string" && !ATTEMPT_ONLY.has(String(d.what))) named.add(d.personId);
    }
    // B364 (final round, 30 Nov 2026): a stock line deleted on one computer while, apart, another computer wrote a register line
    // for its drug (marked it controlled: the opening counted that line's stock) counts as an archive, as B209 does for people.
    // The line stays (archived), so the register's opening lands on it and register = shelves; a deleted line would leave the
    // register holding stock that no shelf shows. Only when neither change had seen the other; the same on every computer.
    // (k had x: made after it on the same computer, or its seen mark says its computer had x)
    const had = (k: Change, x: Change) => (typeof k.device === "string" && k.device === x.device && k.at >= x.at) || saw(seenOf(k), x.device, x.at);
    const lineGone = new Set<Change>();
    { const lineItem = new Map<string, string>(), cdOf = new Map<string, Change[]>();
      for (const c of sorted) {
        if (!I(c)) continue;
        if (c.recordType === "line" && c.op === "create" && typeof c.data?.itemId === "string") lineItem.set(c.recordId, c.data.itemId);
        if (c.recordType === "cdline" && c.op === "create" && typeof c.data?.itemId === "string") { const l = cdOf.get(c.data.itemId); if (l) l.push(c); else cdOf.set(c.data.itemId, [c]); }
      }
      for (const c of sorted) if (c.recordType === "line" && c.op === "delete") {
        const item = lineItem.get(c.recordId);
        if (item && (cdOf.get(item) ?? []).some(k => !had(k, c) && !had(c, k))) lineGone.add(c);
      } }
    // B366 (final round 2, 30 Nov 2026): an archive of a stock line made without seeing a change that put stock on that line (a restock
    // or a move into it made on another computer while the two were apart: neither had the other) does not count. The line stays in use
    // with its stock, so the stock is never hidden in an archived line; the same on every computer (only the seen marks decide). Changes
    // without a seen mark (older data) never take part. An archive that had seen the stock change, or an empty line's, counts as before.
    const staleArchive = new Set<Change>();
    { const puts = new Map<string, Change[]>();
      for (const c of sorted) {
        if (!I(c) || c.recordType !== "line" || seenOf(c) === null) continue;
        const d = c.data ?? {};
        const put = (c.op === "delta" && d.field === "qty" && Number(d.by) > 0) || (c.op === "count" && Number(d.qty) > 0) || (c.op === "set" && "qty" in d && Number(d.qty) > 0);
        if (put) { const l = puts.get(c.recordId); if (l) l.push(c); else puts.set(c.recordId, [c]); }
      }
      if (puts.size) for (const c of sorted) if (c.recordType === "line" && c.op === "archive" && seenOf(c) !== null && (puts.get(c.recordId) ?? []).some(k => !had(c, k) && !had(k, c))) staleArchive.add(c); }
    // B375 (final normal-use round 3): the same for an item. An archive of an item (by hand, or by a restore) made without seeing a change
    // that put stock on one of its lines (a new line with stock, a move into it, a restock, a count; made on another computer while
    // they were apart, or while the restore waited there) does not count, unless that line is archived in the same save (and that
    // archive counts): the item stays in use, so the stock is never on a line in use of an archived item (in no total, no warning).
    // Only the seen marks decide, the same on every computer; changes without a seen mark never take part.
    const itemPuts = new Map<string, { k: Change; line: string }[]>();
    { const lineOf = new Map<string, string>();
      for (const c of sorted) if (I(c) && c.recordType === "line" && c.op === "create" && typeof c.data?.itemId === "string") lineOf.set(c.recordId, c.data.itemId);
      for (const c of sorted) {
        if (!I(c) || c.recordType !== "line" || seenOf(c) === null) continue;
        const d = c.data ?? {};
        const put = (c.op === "create" && Number(d.qty) > 0) || (c.op === "delta" && d.field === "qty" && Number(d.by) > 0) || (c.op === "count" && Number(d.qty) > 0) || (c.op === "set" && "qty" in d && Number(d.qty) > 0);
        const item = lineOf.get(c.recordId);
        if (put && item) { const l = itemPuts.get(item); if (l) l.push({ k: c, line: c.recordId }); else itemPuts.set(item, [{ k: c, line: c.recordId }]); }
      } }
    const staleItemArchive = (c: Change, group: Change[]) => {
      if (c.recordType !== "item" || c.op !== "archive" || seenOf(c) === null) return false;
      const puts = itemPuts.get(c.recordId); if (!puts) return false;
      const gone = new Set(group.filter(m => m.recordType === "line" && m.op === "archive" && !staleArchive.has(m)).map(m => m.recordId));
      return puts.some(p => !gone.has(p.line) && !had(c, p.k));
    };
    // B389 (final normal-use round 5): nor does an item archive (with a seen mark) count when, at its turn, a line of that item is in use
    // here with stock and the same save doesn't archive it. Its maker can't have seen that line in use with stock (the program archives an
    // item only once none of its lines is in use): typically a restore that archived the line on the maker's computer is still waiting (or
    // was refused) here. The item stays in use with that stock; once the restore is taken, it archives the line first and the item
    // archive counts. Only the changes held decide, the same on every computer holding them.
    const liveStock = (c: Change, group: Change[]) => {
      if (c.recordType !== "item" || c.op !== "archive" || seenOf(c) === null) return false;
      // B400 (final normal-use round 6): a line archive in the same save counts here only if it will count: a controlled drug's line
      // with stock is never archived by a save (only the register changes it), so a restore leaves that part out and the line stays in use
      const stays = (m: Change) => { const l = records.get("line")?.get(m.recordId); return !!l && Number(l.qty) !== 0 && headOnlyPart(records, m, ctx.sameDrug); };
      const gone = new Set(group.filter(m => m.recordType === "line" && (m.op === "archive" || m.op === "delete") && !staleArchive.has(m) && !stays(m)).map(m => m.recordId));
      for (const l of records.get("line")?.values() ?? []) if (l.itemId === c.recordId && l.state === "Active" && Number(l.qty) > 0 && !gone.has(l.id)) return true;
      return false;
    };
    // B390 (final normal-use round 5): putting a line back in use (with a seen mark) doesn't count when, at its turn, its item is archived
    // and the same save doesn't put the item back too. Its maker saw the item in use (the program says "Restore the item first"):
    // typically a restore that archived the item waited on its computer. The line stays archived with its stock (the restore's set-back),
    // never a line in use of an archived item (in no total). The same on every computer holding the same changes.
    const backUnderArchived = (c: Change, group: Change[]) => {
      if (c.recordType !== "line" || c.op !== "restore" || seenOf(c) === null) return false;
      const l = records.get("line")?.get(c.recordId); if (!l || l.state === "Active") return false;
      const it = records.get("item")?.get(String(l.itemId)); if (!it || it.state === "Active") return false;
      return !group.some(p => p.recordType === "item" && p.op === "restore" && p.recordId === it.id);
    };
    // B400 (final normal-use round 6), reworked by B406 and B407 (final normal-use round 7): marking an item controlled (with a seen mark)
    // where, at its turn, the item is archived and the same save doesn't put it back. The program never marks an archived item, so its
    // maker saw the item in use. What counts depends on who archived it:
    // - "restore": a restore that hadn't been taken over on the mark's computer when the mark was made (it waited there; B246 may place
    //   the mark after it, e.g. once that computer had seen newer work). The mark is valid as made: the restore's archive of that item
    //   and of the lines that same restore archived is undone at the mark's turn, just as a restore leaves out the archive of a controlled
    //   drug, so the mark, its register opening and the witnessed register work after it count (B406);
    // - "apart": archived by hand on another computer while neither had seen the other. For the item the Head Doctor marked herself
    //   the whole save is refused in plain words (never lost without a word); for an alike item she answered "the same drug" for, only
    //   that answer (its set and register opening) is left out and listed as refused, and her own mark counts (B407);
    // - "seen": archived as its maker saw it (not made by this program): the whole save is passed over, as before (B400). The messages
    //   stay in the log. The same on every computer holding the same changes.
    const lastArch = new Map<string, { c: Change; restore: string | null }>();   // B406: the change that archived an item or line here
    const archivedOnMark = (c: Change, group: Change[]): null | "restore" | "apart" | "seen" => {
      if (c.recordType !== "item" || c.op !== "set" || c.data?.controlled !== true || seenOf(c) === null) return null;
      const it = records.get("item")?.get(c.recordId); if (!it || it.state === "Active") return null;
      if (group.some(p => p.recordType === "item" && p.op === "restore" && p.recordId === c.recordId)) return null;
      const a = lastArch.get("item|" + c.recordId);
      if (!a) return "seen";
      if (a.restore) { const t = accepts.get(a.restore)?.get(String(c.device)); return a.c.device !== c.device && !(t !== undefined && t <= c.at) ? "restore" : "seen"; }
      return had(c, a.c) ? "seen" : "apart";
    };
    const isAnswer = (c: Change) => typeof c.data?.controlledNote === "string" && c.data.controlledNote !== "";   // B407: an alike item's mark
    // B374 (final normal-use round 3): the places a stock line was made in (a new line, a move or a load into it)
    const stocked = new Set<string>();
    for (const c of sorted) if (I(c) && c.recordType === "line" && c.op === "create" && typeof c.data?.locationId === "string") stocked.add(c.data.locationId);
    // indexes, built once (B121: a click never walks every message per change)
    const groups = new Map<string, Change[]>();
    for (const c of sorted) { const s = saveKey(c); if (s) { const g = groups.get(s); if (g) g.push(c); else groups.set(s, [c]); } }
    const loadSaves = new Set<string>();
    for (const [s, g] of groups) {
      const loads = g.filter(isLoadEvent);
      if (loads.length !== 1) continue;
      // B193: a save labelled as a stock-list loading gives the loading right only when it holds what a loading holds
      if (loads[0].data.what === "imported a stock list" && !g.every(loadingPart)) continue;
      // B288 (hostile round 6): a save labelled as a restore gives the right only when it holds what a restore holds
      if (loads[0].data.what === "restored a backup" && !g.every(p => p === loads[0] || restorePart(p))) continue;
      loadSaves.add(s);
    }
    // B285, B301, B330, B331: the old-program boundary comes from the data alone (carryWindow: the earliest carry note, and only for data
    // the old program began), the same on every computer; a bare fold may still be given one (tests)
    const legacyBefore = legacyBeforeOpt === undefined ? carryWindow(sorted, I) : legacyBeforeOpt;
    // B290 (hostile round 6): the run-based loading right only for the old program's own lines, and an import's only for its loading parts
    const oldLines = sorted.filter(c => isLegacy(c) && c.at < legacyBefore);
    const legacyImports = oldLines.length ? legacyLoadRuns(oldLines.filter(c => !isLoadEvent(c) || c.data.what === "imported a stock list"), legacyBefore) : new Set<string>();
    const legacyRestores = oldLines.length ? legacyLoadRuns(oldLines.filter(c => !isLoadEvent(c) || c.data.what === "restored a backup"), legacyBefore) : new Set<string>();
    const cdCreated = new Set(sorted.filter(c => I(c) && c.recordType === "cdline" && c.op === "create").map(c => c.recordId));
    const made = new Set<string>();
    const authors = new Map<string, string>();   // B176: who made each change and save
    for (const c of sorted) { if (!I(c)) continue; authors.set(c.messageId, c.by); const s = saveOf(c); if (s && !authors.has(s)) authors.set(s, c.by); }
    // old data without save marks: one save is the unbroken run of changes by one person on one computer, 1 ms apart (B117)
    const runKey = (c: Change, at: number) => `${String(c.device)}|${c.by}|${at}`;
    const runs = new Map<string, Change[]>();
    for (const c of sorted) if (!saveOf(c)) { const k = runKey(c, c.at); const l = runs.get(k); if (l) l.push(c); else runs.set(k, [c]); }
    let saveHead: string | undefined;   // B190: the Head Doctor when the save being checked began
    let itemsVer = 0, sdVer = -1; const sdCache = new Map<string, { name: string; how: "same" | "near" } | null>();   // B287
    const mgrBefore = new Map<string, Set<string>>();   // B335: who was at Manage level right before each restore was checked
    const cdUsed = new Set<string>();   // B286: register lines a kept stock change named
    // B293: since when each person has a password on each computer, as that computer's own lines say (a change she made there, or a
    // note that she signed in, chose a password, was given one or set the computer up)
    const PW_NOTES = new Set(["signed in", "own password chosen", "one-time password given", "this computer set up"]);
    const pwSince = new Map<string, number>();
    for (const c of sorted) {
      if (!I(c) || typeof c.device !== "string" || deviceOfId(c.messageId) !== c.device) continue;
      const who = c.by !== "system" && c.by !== "setup" && c.by !== "demo" ? [c.by] : [];
      if (c.recordType === "event" && c.op === "create" && PW_NOTES.has(String(c.data?.what)) && typeof c.data?.personId === "string") who.push(c.data.personId as string);
      for (const p of who) { const k = c.device + "|" + p; if (!((pwSince.get(k) ?? Infinity) <= c.at)) pwSince.set(k, c.at); }
    }
    const ctx: RuleCtx = {
      load: c => { const s = saveKey(c); return s ? loadSaves.has(s) : c.op !== "delta" && (legacyRestores.has(c.messageId) || (legacyImports.has(c.messageId) && loadingPart(c))); },   // B120: old loadings and restores never changed stock by an amount
      made: id => made.has(id),
      cdCreated: id => cdCreated.has(id),
      group: c => {
        const s = saveKey(c); if (s) return groups.get(s) ?? [c];
        // hostile round 7 (found with B310): a change of this version without a save mark was saved alone (a run of neighbours 1 ms
        // apart is only the old program's way of saving); otherwise a restore with nothing to set back, saved right after another
        // change of the same person, counted that change as its part and was refused
        if (deviceOfId(c.messageId) !== null || (c as { format?: unknown }).format !== undefined) return [c];
        const before: Change[][] = [], after: Change[][] = [];
        for (let at = c.at, n = 0; n < 1000; at--, n++) { const l = runs.get(runKey(c, at)); if (!l) break; before.push(l); }
        for (let at = c.at + 1, n = 0; n < 1000; at++, n++) { const l = runs.get(runKey(c, at)); if (!l) break; after.push(l); }
        const out: Change[] = [];
        for (let i = before.length - 1; i >= 0; i--) for (const m of before[i]) out.push(m);
        for (const l of after) for (const m of l) out.push(m);
        return out.length ? out : [c];
      },
      author: key => authors.get(key),
      headBefore: () => saveHead,
      legacyBefore,   // B239, B285
      sameDrug: itemId => {   // B287: cached until a change of the items could change the answer
        if (sdVer !== itemsVer) { sdCache.clear(); sdVer = itemsVer; }
        if (sdCache.has(itemId)) return sdCache.get(itemId)!;
        const items = [...(records.get("item")?.values() ?? [])];
        const it = records.get("item")?.get(itemId);
        const w = it && items.some(i => i.controlled === true && i.state === "Active") ? sameOrNearDrugOf(it, items) : null;
        const out = w ? { name: String(w.drug.name ?? ""), how: w.how } : null;
        if (it) sdCache.set(itemId, out); return out;
      },
      cdUsed: id => cdUsed.has(id),
      pwOn: (device, personId, at) => (pwSince.get(device + "|" + personId) ?? Infinity) < at,
      managerBefore: (save, personId) => !!mgrBefore.get(save)?.has(personId),
    };
    // B155, B202: a change by a person (c) dated before a change taking a right away from her (x) on another computer, when
    // neither had the other ("saw": seen marks; a change of this version with no mark saw nothing), is checked after x, so a
    // clock set back never wins. Work that x had seen stays before it. (B203, the other way round, is in the keeping below.)
    // B334 (hostile round 8): only a change by someone who could ever have taken a right away (a person in the data who had Manage level
    // or the doctors' right at some point) moves anything: a refused line by nobody, or by someone who never had such a right, never
    // decides who wins a lock-out race (the B244 passes alone can stop at the wrong answer: the work it moved is refused, and so loses its
    // own influence too)
    const couldTake = new Set<string>(); const persons = new Set<string>();
    for (const c of sorted) {
      if (!I(c) || c.recordType !== "person") continue;
      const d = c.data ?? {};
      if (c.op === "create") { persons.add(c.recordId); if (d.level === "Manage" || c.by === "setup") couldTake.add(c.recordId); }
      else if (c.op === "set" && (d.level === "Manage" || d.cdRight === true || d.headDoctor === true)) couldTake.add(c.recordId);
    }
    const takes = new Map<string, Change[]>();
    for (const c of sorted) if (mayTakeRight(c) && persons.has(c.by) && couldTake.has(c.by)) { const l = takes.get(c.recordId); if (l) l.push(c); else takes.set(c.recordId, [c]); }
    const checkAt = new Map<Change, { at: number; after: Change }>();   // B155
    const impossible = new Map<Change, Change>();   // B289
    // what the computer of each such change had seen: the most its computer had claimed by then (a computer only ever sees more),
    // so one forged change can't claim to have seen less than its computer already had. Null: an older change (moves nothing).
    const xSeen = new Map<Change, Record<string, number> | null>();
    if (takes.size) {
      const byDev = new Map<string, Change[]>();
      for (const l of takes.values()) for (const x of l) { if (seenOf(x) === null) { xSeen.set(x, null); continue; } const k = String(x.device); if (!byDev.has(k)) byDev.set(k, []); }
      const isX = new Set<Change>(); for (const l of takes.values()) for (const x of l) isX.add(x);
      for (const c of sorted) { if (!I(c) && !isX.has(c)) continue; const l = byDev.get(String(c.device)); if (l) l.push(c); }   // B335: a change taking a right keeps what its computer had seen
      for (const [dv, list] of byDev) {
        const run: Record<string, number> = {};
        for (const c of list) {   // in time order
          // B289 (hostile round 6): only the computer's own lines (its name in the id, made by a person) raise what it had seen, and none
          // by more than it could have had when it was made (a change more than FUTURE_MS, 20 minutes, ahead of a computer waits there)
          const own = deviceOfId(c.messageId) === dv && c.by !== "system" && c.by !== "setup" && c.by !== "demo";
          const s = own ? seenOf(c) : null; if (s) for (const k of Object.keys(s)) { const v = Math.min(Number(s[k]), c.at + FUTURE_MS); if (!(run[k] >= v)) run[k] = v; }
          if (c.device === dv && mayTakeRight(c) && seenOf(c) !== null) xSeen.set(c, { ...run });
        }
      }
    }
    if (takes.size) {
      for (const c of sorted) {
        const seen = seenOf(c); if (seen === null || typeof c.device !== "string") continue;
        const l = takes.get(c.by); if (!l) continue;
        for (const x of l) {
          if (x.device === c.device || !(x.at > c.at)) continue;
          // B289 (hostile round 6): dated before a change that took the maker's right away, yet claiming to have seen it: impossible
          // (a new change is always dated after what it rests on, B247), so its clock was set back: refused
          if (saw(seen, x.device, x.at)) { if (!impossible.has(c)) impossible.set(c, x); continue; }
          const xs_ = xSeen.get(x) ?? null;
          if (xs_ === null || saw(xs_, c.device, c.at)) continue;   // the change taking the right had this one: it really came first (an older change moves nothing)
          const at = x.at;
          if (!checkAt.has(c) || at > checkAt.get(c)!.at) checkAt.set(c, { at, after: x });
        }
      }
    }
    // Q71 = A: two people archiving (or lowering) each other on two computers while apart (neither change had the other): both left out
    const mutualOf = new Map<Change, Change>();
    const lowers = (x: Change) => x.op === "archive" || x.op === "delete" || (x.op === "set" && "level" in x.data && x.data.level !== "Manage");
    for (const l of takes.values()) for (const x1 of l) {
      if (!lowers(x1) || mutualOf.has(x1)) continue;
      const xs1 = xSeen.get(x1); if (!xs1) continue;
      for (const x2 of takes.get(x1.by) ?? []) {
        if (x2.by !== x1.recordId || x2.device === x1.device || !lowers(x2)) continue;
        const xs2 = xSeen.get(x2); if (!xs2) continue;
        if (saw(xs1, x2.device, x2.at) || saw(xs2, x1.device, x1.at)) continue;
        mutualOf.set(x1, x2); mutualOf.set(x2, x1); mutualPairs.push([x1, x2]);
      }
    }
    // B116, B201: what each person had before a right was taken away: per field, the value before the FIRST loss still in force
    // and when (a later small loss never restarts the 3 days; a right given back ends it), and the most able version (for names)
    const losses = new Map<string, Map<string, { prev: unknown; at: number; x: Change }>>();
    const lost = new Map<string, StoredRecord>();
    /** B382 (final normal-use round 4): the right lost in field `f` (value `prev` before the loss) is back when the field has that
     *  value again, or (level) one at least as high: raised above the old level counts as back, so later work is judged by the right the person has now, never by an older, lower one */
    const regained = (after: StoredRecord, f: string, prev: unknown) => {
      if (sameValue(after[f], prev)) return true;
      if (f === "level") return isLevel(after.level) && isLevel(prev) && LEVELS.indexOf(after.level) >= LEVELS.indexOf(prev);
      return false;
    };
    const noteLoss = (c: Change, b: StoredRecord) => {
      const after = records.get("person")?.get(c.recordId);
      // a right taken from someone already archived counts too (archive and the rights go in one save): compared as if active
      const asActive = (p: StoredRecord) => ability({ ...p, state: "Active" });
      const dropped = !after || ability(after) < ability(b) || asActive(after) < asActive(b);
      if (dropped && b.state === "Active") { const had = lost.get(c.recordId); if (!had || ability(b) >= ability(had)) lost.set(c.recordId, b); }
      const fields = c.op === "set" ? LOSS_FIELDS.filter(k => k in c.data) : c.op === "delete" ? LOSS_FIELDS : ["state"];
      let m = losses.get(c.recordId);
      for (const f of fields) {
        const e = m?.get(f);
        if (e) { if (after && regained(after, f, e.prev)) m!.delete(f); }   // the right is back (B382: or more than it)
        else if (dropped && (!after || !sameValue(after[f], b[f]))) { if (!m) losses.set(c.recordId, m = new Map()); m.set(f, { prev: b[f], at: c.at, x: c }); }
      }
    };
    /** B203: neither change had the other, and the one taking the right knew the work's computer (so it could have seen it). */
    const unseenBoth = (x: Change, w: Change) => {
      const xs = xSeen.has(x) ? xSeen.get(x)! : null;
      return !!xs && typeof w.device === "string" && w.device !== x.device && w.device in xs && w.at > x.at && !saw(xs, w.device, w.at) && seenOf(w) !== null && !saw(seenOf(w), x.device, x.at);
    };
    /** B354 (30 Nov 2026): two computers confirmed import rows of the same new controlled drug while apart: both made it under the id
     *  of its same-drug key (core cdItemId). The later "create" has nothing left to do and is passed over, so the rest of its save
     *  (its stock line and its register line) goes into the ONE register, never a refusal and never a second drug. */
    const sameNewDrug = (c: Change, group: Change[]) => {
      if (c.recordType !== "item" || c.op !== "create" || c.data?.controlled !== true || typeof c.data.name !== "string") return false;
      const k = sameDrugKey(c.data.name); if (!k || c.recordId !== cdItemId(k)) return false;
      const ex = records.get("item")?.get(c.recordId);
      return !!ex && ex.controlled === true && ex.state === "Active" && sameDrugKey(String(ex.name)) === k
        && group.some(p => p.recordType === "importwait" && p.op === "archive" && p.by === c.by);
    };
    /** Checks and applies the parts in order; on the first refusal everything is undone. `dry`: always undone (a check only). */
    const attempt = (group: Change[], dry = false): { at: Change; why: string } | null => {
      const undo: { type: string; id: string; before?: StoredRecord }[] = [];
      const befores: (StoredRecord | undefined)[] = [];
      const restoring = group.length > 1 && group.some(isRestoreEv) && ctx.load(group[0]);   // B246: a real restore save
      const left: { change: Change; why: string }[] = [];
      const quiet = new Set<Change>();   // B306: parts of a restore with nothing left to do
      // B306 (hostile round 7): a restore is checked at its own time like any save. A part of it that makes a record again which exists
      // by then (another restore, accepted here meanwhile, made it again first) has nothing to do: it is passed over, never refusing
      // the rest of the restore. So accepting another computer's restore never undoes a restore made here, nor the other way round.
      const back = () => { for (const u of undo.reverse()) { const t = records.get(u.type)!; if (u.before) t.set(u.id, u.before); else t.delete(u.id); if (u.type === "item") itemsVer++; } };
      saveHead = currentHead(records);
      // B400, B406, B407: a controlled mark on an item archived at its turn (see archivedOnMark)
      let passOver = false, apartMain: Change | null = null; const goneAlike = new Set<string>(), bringBack: string[] = [];
      if (!restoring) for (const c of group) { const k = archivedOnMark(c, group); if (!k) continue;
        if (k === "restore") bringBack.push(c.recordId); else if (k === "apart" && isAnswer(c)) goneAlike.add(c.recordId); else if (k === "apart") apartMain = apartMain ?? c; else passOver = true; }
      if (!passOver && apartMain) { const nm = String(records.get("item")?.get(apartMain.recordId)?.name ?? "This item");
        return { at: apartMain, why: `${nm} was archived on another computer meanwhile, so it wasn't made a controlled drug: put it back and mark it again` }; }
      if (!passOver) for (const id of bringBack) {   // B406: the waiting restore's archive of this item (and of the lines it archived) is undone
        const r = lastArch.get("item|" + id)!.restore, m = group.find(p => p.recordType === "item" && p.recordId === id)!;
        const ids = [id, ...[...(records.get("line")?.values() ?? [])].filter(l => l.itemId === id && l.state !== "Active" && lastArch.get("line|" + l.id)?.restore === r).map(l => l.id)];
        ids.forEach((rid, i) => { const { before } = step(records, { ...m, recordType: i ? "line" : "item", recordId: rid, op: "restore", data: {} }, country); undo.push({ type: i ? "line" : "item", id: rid, before }); if (!i) itemsVer++; });
      }
      for (const c of group) {
        if (passOver) { quiet.add(c); befores.push(undefined); continue; }
        if (goneAlike.size && (c.recordType === "item" || c.recordType === "cdline") && goneAlike.has(c.recordType === "item" ? c.recordId : String(c.data?.itemId))) {   // B407
          const nm = String(records.get("item")?.get(c.recordType === "item" ? c.recordId : String(c.data?.itemId))?.name ?? "an item");
          left.push({ change: c, why: `the doctor's answer “the same drug” for ${nm}: left out, because ${nm} was archived on another computer meanwhile (the controlled mark itself counts)` }); befores.push(undefined); continue;
        }
        let why: string | null;
        if (restoring && c.op === "create" && !isRestoreEv(c) && c.recordType !== "event" && records.get(c.recordType)?.has(c.recordId)) { quiet.add(c); befores.push(undefined); continue; }
        if (sameNewDrug(c, group)) { quiet.add(c); befores.push(undefined); continue; }   // B354
        if (staleArchive.has(c)) { quiet.add(c); befores.push(undefined); continue; }   // B366
        if (staleItemArchive(c, group)) { quiet.add(c); befores.push(undefined); continue; }   // B375
        if (liveStock(c, group)) { quiet.add(c); befores.push(undefined); continue; }   // B389
        if (backUnderArchived(c, group)) { quiet.add(c); befores.push(undefined); continue; }   // B390
        try {
          why = ruleProblem(records, c, true, ctx);
          let use = c;
          if (!why && c.recordType === "person" && c.op === "delete" && named.has(c.recordId)) { use = { ...c, op: "archive" }; why = ruleProblem(records, use, true, ctx); }   // B209
          if (!why && lineGone.has(c)) { use = { ...c, op: "archive" }; why = ruleProblem(records, use, true, ctx); }   // B364
          if (!why) { const { before } = step(records, use, country); undo.push({ type: c.recordType, id: c.recordId, before }); befores.push(before); if (c.recordType === "item" && !(c.op === "create" && c.data.controlled !== true)) itemsVer++; }
        } catch { why = "a change that can't be used"; }   // B149
        if (why && restoring && !isRestoreEv(c) && headOnlyPart(records, c, ctx.sameDrug)) { left.push({ change: c, why: `left out of the restore (${why})` }); befores.push(undefined); continue; }
        if (why) { back(); return { at: c, why }; }
      }
      if (dry) { back(); return null; }
      for (const l of left) refused.push(l);
      const skip = new Set([...left.map(l => l.change), ...quiet]);
      shelves.after(group.filter(c => !skip.has(c)));   // Q72 = A
      group.forEach((c, i) => {
        if (skip.has(c)) return;
        made.add(c.by); counted(c, befores[i]);
        if (c.recordType === "line" && c.op === "delta" && typeof c.data.cdline === "string") cdUsed.add(c.data.cdline);   // B286
        const b = befores[i];
        if ((c.recordType === "item" || c.recordType === "line") && b && b.state === "Active" && records.get(c.recordType)?.get(c.recordId)?.state !== "Active") lastArch.set(c.recordType + "|" + c.recordId, { c, restore: restoring ? (saveOf(c) ?? c.messageId) : null });   // B406
        if (c.recordType === "person" && b && (c.op === "archive" || c.op === "restore" || c.op === "delete" || (c.op === "set" && LOSS_FIELDS.some(k => k in c.data)))) noteLoss(c, b);
      });
      return null;
    };
    // B246: a restore made on another computer and accepted later on computer D: D's work made while the restore waited there
    // (in time order, as long as it had seen nothing newer from elsewhere) is checked just before the restore, so taking the
    // restore never turns that work into refusals; work made after the acceptance, and the other computers' work, stays after it
    const moveBefore = new Map<Change, number>();
    const accepts = new Map<string, Map<string, number>>();
    for (const c of sorted) if (I(c) && c.recordType === "event" && c.op === "create" && c.data.what === "accepted a restore" && typeof c.data.save === "string" && typeof c.device === "string" && deviceOfId(c.messageId) === c.device) {
      let m = accepts.get(c.data.save as string); if (!m) accepts.set(c.data.save as string, m = new Map());
      if (!((m.get(c.device) ?? Infinity) <= c.at)) m.set(c.device, c.at);
    }
    if (accepts.size) {
      const byDevice = new Map<string, Change[]>();
      for (const c of sorted) if (typeof c.device === "string") { const l = byDevice.get(c.device); if (l) l.push(c); else byDevice.set(c.device, [c]); }
      for (const c of sorted) {
        if (!isRestoreEv(c) || !I(c) || typeof c.device !== "string") continue;
        const key = saveOf(c) ?? c.messageId, acc = accepts.get(key); if (!acc) continue;
        const g = saveKey(c) ? groups.get(saveKey(c)!) ?? [c] : [c];
        let first = Infinity, last = -Infinity; for (const m of g) { if (m.at < first) first = m.at; if (m.at > last) last = m.at; }
        const members = new Set(g);
        for (const [dv, until] of acc) {
          if (dv === c.device) continue;
          for (const w of byDevice.get(dv) ?? []) {
            if (w.at <= first || members.has(w)) continue;
            if (w.at >= until) break;
            const seen = seenOf(w); if (seen === null) break;
            // B310 (hostile round 7): never past a change of people (a level, an archive, a right: perhaps a lock-out race and its repair):
            // it and everything after it stays after the restore, so taking a restore never changes who was at Manage level when the
            // acceptance itself was made (which would refuse the acceptance and put the restore back to waiting, differently per Mac)
            if (w.recordType === "person") break;
            // B339, B340 (hostile round 8): only work made while the restore waited THERE: its computer had the whole restore (its seen mark
            // says so). Work dated after the restore only by a clock ahead (a controlled mark, a confirmed import row made before the restore
            // arrived) stays at its own time, so it never jumps over other computers' work (a nurse's count, the other confirmation)
            if (!(Number(seen[c.device]) >= last)) continue;
            if (Object.keys(seen).some(k => k !== dv && (k === c.device ? Number(seen[k]) > last : Number(seen[k]) >= first))) break;   // it had seen newer work: stays
            if (!((moveBefore.get(w) ?? Infinity) <= first)) moveBefore.set(w, first);
          }
        }
      }
    }
    // the order of checking: by time, except that a save is checked at its first part, and the moves above
    const units: { group: Change[]; key: string | null; at: number; rank: number; late: Change | null; first: Change; ord?: Change; sub?: number; tries?: number }[] = [];
    const done = new Set<string>();
    // B285 follow-up (hostile round 6): changes of the old format (no save mark, no computer in the id, no format, no seen mark) carry
    // no save, and the old program's times inside one action can run backwards (a controlled mark dated a millisecond before the
    // stock line it follows). Such an unbroken run by one person on one computer (B117) is checked together, in time order; a part
    // that the rules would refuse there (or that changes a record not made yet) is checked again after the run's later parts, as long
    // as that changes something. Each part is still kept or refused on its own. The same on every computer (only the set of changes
    // decides).
    // B302 (hostile round 7): a part waits for at most this many of the run's later parts (one action of the old program); a run's
    // length never switches the waiting off, and the runs are made only of changes that may influence (B244), so refused (forged) lines
    // never shape them
    const MAX_OLD_RUN = 50;
    const oldForm = (c: Change) => !saveOf(c) && deviceOfId(c.messageId) === null && (c as { format?: unknown }).format === undefined && (c as { seen?: unknown }).seen === undefined;
    const inRun = new Set<Change>();
    const runOf = new Map<Change, Change[]>();
    { const byKey = new Map<string, Change[]>();
      for (const c of sorted) if (I(c) && oldForm(c) && !checkAt.has(c) && !moveBefore.has(c)) { const k = String(c.device) + "|" + c.by; const l = byKey.get(k); if (l) l.push(c); else byKey.set(k, [c]); }
      for (const l of byKey.values()) { let cur: Change[] = []; const flush = () => { if (cur.length > 1) for (const m of cur) runOf.set(m, cur); cur = []; };
        for (const c of l) { if (cur.length && c.at - cur[cur.length - 1].at > 1) flush(); cur.push(c); } flush(); } }
    for (const c of sorted) {
      const s = saveKey(c);
      if (s) { if (done.has(s)) continue; done.add(s); }
      if (inRun.has(c)) continue;
      const run = s ? undefined : runOf.get(c);
      if (run) {
        let at = Infinity; for (const m of run) { inRun.add(m); if (m.at < at) at = m.at; }
        run.forEach((m, i) => units.push({ group: [m], key: null, at, rank: 0, late: null, first: m, ord: c, sub: i }));
        continue;
      }
      const group = s ? groups.get(s)! : [c];
      let at = c.at, rank = 0, late: Change | null = null;
      for (const m of group) { const k = checkAt.get(m); if (k && k.at >= at) { at = k.at; rank = 2; late = k.after; } }
      if (!late) for (const m of group) { const b = moveBefore.get(m); if (b !== undefined && (rank !== -1 || b < at)) { at = b; rank = -1; } }   // B246 (never against a B155 move)
      units.push({ group, key: s, at, rank, late, first: c });
    }
    units.sort((a, b) => a.at - b.at || a.rank - b.rank || ((a.ord ?? a.first) === (b.ord ?? b.first) ? (a.sub ?? 0) - (b.sub ?? 0) : changeOrder(a.ord ?? a.first, b.ord ?? b.first)));
    // B292 (hostile round 6): the lock-out repair (B48) is made here, by the rules, the same on every computer: right after the change
    // that left nobody at Manage level, that change is undone (the person restored, or put back at Manage) and a note says so. A stored
    // line in the program's name that is exactly such a repair (written by Accounts.repairLockout or an older version) counts as it,
    // once; any other is refused, so no planted line or extra part can block the repair or raise anyone else.
    const repairKeys = new Set<string>();
    const repKey = (c: Change) => `${c.recordType}|${c.recordId}|${c.op}|${c.at}|${JSON.stringify(c.data ?? {})}`;
    const managersNow = () => { const out = new Set<string>(); for (const p of records.get("person")?.values() ?? []) if (p.state === "Active" && p.level === "Manage") out.add(p.id); return out; };
    const repairAfter = (group: Change[], before: Set<string>) => {
      const cands = group.filter(m => m.recordType === "person" && before.has(m.recordId) && (m.op === "archive" || (m.op === "set" && "level" in m.data && m.data.level !== "Manage")))
        .sort((a, b) => b.at - a.at || (a.messageId < b.messageId ? 1 : -1));
      for (const m of cands) {
        if (managersNow().size) return;
        const p = records.get("person")?.get(m.recordId); if (!p) continue;
        const tookArchive = m.op === "archive" && p.state !== "Active" && p.level === "Manage";
        const tookLevel = m.op === "set" && p.state === "Active" && p.level !== "Manage";
        if (!tookArchive && !tookLevel) continue;
        const k = m.messageId.length <= 80 ? m.messageId : "h" + hashText(m.messageId);
        const ps = [tookArchive ? { recordType: "person", recordId: p.id, op: "restore", data: {} } : { recordType: "person", recordId: p.id, op: "set", data: { level: "Manage" } },
          { recordType: "event", recordId: "repair-" + m.messageId, op: "create", data: { what: LOCKOUT_NOTE, personId: p.id, undone: tookArchive ? "archive" : "level" } }];
        const id0 = `${REPAIR_DEVICE}${ID_MARK}${k}-0`;
        ps.forEach((q, i) => {
          const r = { messageId: `${REPAIR_DEVICE}${ID_MARK}${k}-${i}`, at: m.at + 1 + i, by: "system", app: APP_CODE, ...q, device: REPAIR_DEVICE, format: FORMAT, save: id0, parts: ps.length } as unknown as Change;
          step(records, r, country); repairs.push(r); repairKeys.add(repKey(r));
        });
      }
    };
    // (old-format runs) a part that can't be used yet waits for the run's later parts: it is checked again right after the unit at
    // `last` (B302: at most MAX_OLD_RUN units on, at most 3 times), kept in a list per position (never moved inside `units`, so a
    // long run costs no more than a short one)
    type Unit = (typeof units)[number];
    const deferred = new Map<number, Unit[]>();
    const one = (u: Unit, ui: number): void => {
      const { group, key, late, first: c } = u;
      const s = saveOf(c);
      let last = -1;
      const canWait = () => {
        if (!u.ord) return false;
        last = -1; for (let j = ui + 1; j < units.length && j <= ui + MAX_OLD_RUN && units[j].ord === u.ord; j++) last = j;
        return last > ui && (u.tries ?? 0) < Math.min(3, last - ui + 1);
      };
      const wait = () => { u.tries = (u.tries ?? 0) + 1; const l = deferred.get(last); if (l) l.push(u); else deferred.set(last, [u]); };
      if (u.ord && c.op !== "create" && !records.get(c.recordType)?.has(c.recordId) && canWait()) { wait(); return; }
      try {
        if (group.every(m => m.by === "system" && repairKeys.has(repKey(m)))) return;   // B292: the very repair made above
        if (refuse && group.every(m => refuse.has(m.messageId))) { for (const m of group) refused.push({ change: m, why: "refused on this computer" }); return; }   // B384
        if (key && group.some(m => (m as Saved).parts !== group.length)) { for (const m of group) refused.push({ change: m, why: "one save whose parts aren't all here (or more than it had)" }); return; }
        const mu = group.find(m => mutualOf.has(m));   // Q71 = A
        if (mu) { mutualGroups.set(mu.messageId, group.map(m => m.messageId)); for (const m of group) refused.push({ change: m, why: m === mu || group.length === 1 ? MUTUAL_WHY : `part of one save with a refused change (${MUTUAL_WHY})` }); return; }
        const imp = group.find(m => impossible.has(m));   // B289
        if (imp) { for (const m of group) refused.push({ change: m, why: m === imp || group.length === 1 ? "dated before a change it claims to have seen (a right taken away): made on a computer whose clock was set back" : "part of one save with a refused change (dated before a change it claims to have seen)" }); return; }
        { const ev = group.find(isRestoreEv); if (ev) { const k = saveOf(ev) ?? ev.messageId; if (!mgrBefore.has(k)) mgrBefore.set(k, managersNow()); } }   // B335
        const mBefore = group.some(m => m.recordType === "person") ? managersNow() : null;
        const bad = attempt(group);
        if (!bad) { if (mBefore && mBefore.size) repairAfter(group, mBefore); return; }
        if (canWait()) { wait(); return; }
        let why = late ? `${bad.why}: made on a computer that hadn't yet seen that change, so its clock isn't trusted` : bad.why;
        // B116 (Q51 = A): something that really happened, by someone who had just lost the right: kept, marked “check”.
        // B208: the same when the witness of a register line lost the right to witness.
        const who = group[0].by, people = records.get("person");
        // B374 (final normal-use round 3): so is a new place (a bag) that stock was put into: kept and listed the same way, so that stock is
        // never on a line in a place that doesn't exist (in no total, no warning)
        if (people && group.every(m => m.by === who && (REAL_WORLD.has(m.recordType) || (m.recordType === "location" && m.op === "create" && stocked.has(m.recordId))) && !(m.recordType === "item" && ("controlled" in m.data || "controlledNote" in m.data)))) {
          const subjects = new Set<string>([who]);
          for (const m of group) if (m.recordType === "cdline" && m.op === "create" && typeof m.data.witness === "string") subjects.add(m.data.witness);
          const recent = new Map<string, StoredRecord>(), full = new Map<string, StoredRecord>();
          // Q68 = A: a controlled-drug register line (or a decision on one) is always kept, however late; the mark says how late
          const register = group.some(m => (m.recordType === "cdline" || m.recordType === "cddecision") && m.op === "create");
          let lateMs = 0;
          for (const p of subjects) {
            const m = losses.get(p), base = people.get(p); if (!m || !m.size || !base) continue;
            const r: Record<string, unknown> = { ...base }, f: Record<string, unknown> = { ...base }; let any = false;
            // B177, B201: 3 days from the first loss still in force. B203: work the losing change's computer hadn't seen (and that
            // hadn't seen it) is kept whenever it was made: a change dated back can't cancel work it never knew about
            for (const [k, e] of m) { f[k] = e.prev; if (register || c.at - e.at <= KEEP_AFTER_LOSS_MS || unseenBoth(e.x, c)) { r[k] = e.prev; any = true; if (c.at - e.at > lateMs) lateMs = c.at - e.at; } }
            full.set(p, f as StoredRecord); if (any) recent.set(p, r as StoredRecord);
          }
          const as = (versions: Map<string, StoredRecord>, dry: boolean) => {
            const keep = new Map([...versions.keys()].map(p => [p, people.get(p)!]));
            for (const [p, v] of versions) people.set(p, v);
            const again = attempt(group, dry);
            for (const [p, v] of keep) if (people.get(p) === versions.get(p)) people.set(p, v);   // a part of the save may have changed the person: keep that
            return !again;
          };
          const names = (vs: Map<string, StoredRecord>) => [...vs.keys()].map(p => (p === who ? "" : "the witness ") + String(people.get(p)?.name ?? lost.get(p)?.name ?? p)).join(" and ");
          if (recent.size && as(recent, false)) {
            const days = Math.floor(lateMs / DAY_MS);
            toCheck.push({ key: s ?? c.messageId, messageIds: group.map(m => m.messageId), by: who, at: c.at, why: `made ${days >= 1 ? `${days} day${days === 1 ? "" : "s"} ` : ""}after ${names(recent)} lost the right (${why})`, recordTypes: [...new Set(group.map(m => m.recordType))], daysLate: days });
            return;
          }
          if (full.size && as(full, true)) why = `${why}; made more than 3 days after ${names(full)} lost the right, so not kept`;   // B177 (Q66 = A)
        }
        for (const m of group) refused.push({ change: m, why: m === bad.at || group.length === 1 ? why : `part of one save with a refused change (${why})` });
      } catch { for (const m of group) refused.push({ change: m, why: "a change that can't be used" }); }   // B149
    };
    for (let ui = 0; ui < units.length; ui++) {
      one(units[ui], ui);
      for (let l = deferred.get(ui); l; l = deferred.get(ui)) { deferred.delete(ui); for (const u of l) one(u, ui); }
    }
  }
  // Q71 = A: the pairs still open (see MutualTake)
  const mutual: MutualTake[] = [];
  const settled: string[] = [];   // B378: refusals of a pair Management (or a later change) has settled
  if (rules && mutualPairs.length) {
    const out = new Set(refused.map(r => r.change));
    const kept = sorted.filter(c => !out.has(c));
    const had = (k: Change, x: Change) => (typeof k.device === "string" && k.device === x.device && k.at >= x.at) || saw(seenOfAll(k), x.device, x.at);
    for (const [x1, x2] of mutualPairs) {
      const key = [x1.messageId, x2.messageId].sort().join("+");
      const done = kept.some(k => (k.recordType === "event" && k.op === "create" && k.data?.what === MUTUAL_DECIDED && k.data?.key === key)
        || (k.recordType === "person" && (k.recordId === x1.recordId || k.recordId === x2.recordId) && k.by !== k.recordId && (k.op === "archive" || k.op === "restore" || k.op === "delete" || (k.op === "set" && "level" in k.data)) && had(k, x1) && had(k, x2)));
      if (!done) mutual.push({ key, a: x1.by, b: x2.by, at: Math.max(x1.at, x2.at), messageIds: [x1.messageId, x2.messageId] });
      else for (const x of [x1, x2]) settled.push(...(mutualGroups.get(x.messageId) ?? [x.messageId]));
    }
  }
  shelves.finish();   // Q72 = A: every controlled drug's shelves add up to its register
  // Two counts made without seeing each other (same basedOn) that disagree are flagged; the later one is used (F3.5).
  const flags: CountFlag[] = [];
  for (const list of countsByBase.values()) {
    if (list.length < 2) continue;
    const qtys = new Set(list.map(c => Number(c.data.qty)));
    if (qtys.size < 2) continue;
    const last = list[list.length - 1];
    flags.push({ recordType: last.recordType, recordId: last.recordId, used: Number(last.data.qty), counts: list.map(c => ({ messageId: c.messageId, qty: Number(c.data.qty), by: c.by, at: c.at })) });
  }
  const checked = records.get("check");
  return { records, flags, refused, toCheck: toCheck.filter(x => !checked?.has("chk-" + x.key)), repairs, mutual, settled };
}

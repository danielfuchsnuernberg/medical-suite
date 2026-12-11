// F13 — backups and restore behind the store door. Only Manage level exports, imports or restores (F13.8): a backup holds
// every person and the whole register. Files on this computer go through `files` (the program's backups folder);
// the server's nightly backups wait for the server (REACH SD2).
import { can, todayIn, formatTimeIn, formatCalendarDate, makeChange, type Change, type StoredRecord } from "@md/core";
import { fold } from "./fold";
import { Door, type SetBackHere, type UnsureRecord, type RefusedAfter } from "./door";
import { Refused } from "./accounts";
import { makeBackup, summaryOf, checkBackup, type BackupCheck, type Summary } from "./backup";
import { saveOf } from "./incoming";

export interface BackupFiles {
  list(): Promise<{ name: string; size: number }[]>;
  save(name: string, text: string): Promise<void>;
  read(name: string): Promise<string>;
}
/** B387: a change made after the backup that a restore undoes, named for the box (record words, who, which computer). */
export type Undone = SetBackHere & { name: string; byName: string; where: string };
/** Q79 = A: in the restore preview, work kept now that the rules refuse once the restore is made, with its record and person named. */
export type RefusedAfterPreview = RefusedAfter & { name: string; byName: string; where: string };
export const NIGHTLY = /^medical-suite-backup-(\d{4}-\d{2}-\d{2})\.json$/;
export const KEEP = 30;

export class BackupStore {
  private queue: Promise<unknown> = Promise.resolve();
  constructor(private door: Door, private files: BackupFiles) {}
  private one<T>(fn: () => Promise<T>): Promise<T> { const done = this.door.hold(); const p = this.queue.then(fn, fn).finally(done); this.queue = p.catch(() => undefined); return p; }   // B37: counted from the click
  private manager(actor: StoredRecord): StoredRecord {
    const p = this.door.get("person", actor.id);
    if (!p || p.state !== "Active" || !can(p.level, "changeSettings")) throw new Refused("Only Manage level exports, imports or restores backups.");
    return p;
  }
  private tz() { return String(this.door.get("settings", "base")?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone); }
  today() { return todayIn(this.tz(), this.door.now()); }
  /** When a backup was made, in base time (never UTC on screen, B13). */
  madeAt(iso: string) { const t = Date.parse(iso); return Number.isFinite(t) ? `${formatCalendarDate(todayIn(this.tz(), t), "long")}, ${formatTimeIn(t, this.tz())}` : ""; }
  /** B387 (final normal-use round 5): when the backup was made, as a time, in the restore's note: a computer where the restore waits names
   *  the changes made after it that the restore undoes. */
  private backupAt(iso: string): { backupAt?: number } { const t = Date.parse(iso); return Number.isFinite(t) ? { backupAt: t } : {}; }
  current(): Summary { return summaryOf(this.door.messages()); }
  text(by: string) { return JSON.stringify(makeBackup(this.door.messages(), by, this.door.now(), this.door.isReal() ? "real" : "demo"), null, 1); }

  /** F13.2: the whole store as a backup file, named with the base's date. */
  exportFile(actor: StoredRecord): { name: string; text: string } {
    const me = this.manager(actor);
    return { name: `medical-suite-backup-${this.today()}.json`, text: this.text(me.id) };
  }

  /** F13.1 (until the server exists): one backup a day on this computer, the last 30 kept (the folder keeps them). */
  async nightly(): Promise<string | null> {
    if (!this.door.records("person").some(p => p.state === "Active")) return null;   // B131: the first backup is made after set-up, never an empty one
    const name = `medical-suite-backup-${this.today()}.json`;
    const have = await this.files.list();
    if (have.some(f => f.name === name)) return null;
    await this.files.save(name, this.text("program"));
    return name;
  }
  list() { return this.files.list(); }

  /** F13.3: reads a backup and checks it; nothing changes. */
  check(actor: StoredRecord, text: string): BackupCheck { this.manager(actor); return checkBackup(text, this.current(), { real: this.door.isReal() }); }
  async readSaved(actor: StoredRecord, name: string): Promise<BackupCheck> { this.manager(actor); return checkBackup(await this.files.read(name), this.current(), { real: this.door.isReal() }); }

  /** B131: why this person can't restore right now (before any box opens), or null. */
  restoreProblem(actor: StoredRecord): string | null {
    const p = this.door.get("person", actor.id);
    if (!p || p.state !== "Active" || !can(p.level, "changeSettings")) return "Only Manage level exports, imports or restores backups.";
    if (this.door.transport()) return "Stop sharing first (Settings › Sharing). A restore would change the other computer too. Nothing was changed.";   // B89 (Q48 = A)
    return null;
  }
  /** B164: a restore never changes who is Active or Archived (nor anyone's level or rights, which the door already keeps).
   *  An archived person stays archived (they come back only by Restore person, with its checks); someone added since stays as
   *  they are; someone deleted since comes back archived. Done by adding, to the backup's own changes (never to the file), the
   *  changes that make each person in it look as they are now, so the roll-back finds nothing to set back for people. */
  private peopleAsNow(messages: Change[], by: string): Change[] {
    const want = fold(messages).records.get("person") ?? new Map<string, StoredRecord>();
    const have = new Map(this.door.records("person").map(p => [p.id, p]));
    let at = messages.reduce((m, c) => Math.max(m, Number(c.at) || 0), 0) + 1;
    const extra: Change[] = [];
    const add = (recordId: string, op: Change["op"], data: Record<string, unknown> = {}) => extra.push(makeChange({ recordType: "person", recordId, op, data, by, at: at++ }));
    for (const [id, w] of want) {
      const h = have.get(id);
      if (!h) { if (w.state === "Active") add(id, "archive"); continue; }
      if (w.state !== h.state) add(id, h.state === "Active" ? "restore" : "archive");
    }
    for (const [id, h] of have) if (!want.has(id)) {
      const data: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(h)) if (!["id", "createdAt", "createdBy", "changedAt", "changedBy", "state"].includes(k)) data[k] = v;
      add(id, "create", data);
      if (h.state !== "Active") add(id, "archive");
    }
    return extra.length ? [...messages, ...extra] : messages;
  }
  /**
   * B245 (hostile round 5): a restore never changes a controlled drug (its state, name, anything, and the controlled mark) nor an
   * import row waiting for the Head Doctor (or her decision on it): only the Head Doctor does that, and the rules refuse the whole
   * restore otherwise. Done like `peopleAsNow`: changes added to the backup's own changes (never to the file) make every item
   * that is controlled now or in the backup, and every waiting import row, look as it is now, so the roll-back leaves them alone.
   */
  private registerAsNow(messages: Change[], by: string): Change[] {
    const want = fold(messages).records;
    let at = messages.reduce((m, c) => Math.max(m, Number(c.at) || 0), 0) + 1;
    const extra: Change[] = [];
    const META = ["id", "createdAt", "createdBy", "changedAt", "changedBy", "state"];
    const asNow = (t: string, keep: (h: StoredRecord | undefined, w: StoredRecord | undefined) => boolean) => {
      const W = want.get(t) ?? new Map<string, StoredRecord>(), H = new Map(this.door.records(t).map(r => [r.id, r]));
      for (const id of new Set([...W.keys(), ...H.keys()])) {
        const w = W.get(id), h = H.get(id);
        if (!keep(h, w)) continue;
        const add = (op: Change["op"], data: Record<string, unknown> = {}) => extra.push(makeChange({ recordType: t, recordId: id, op, data, by, at: at++ }));
        if (!h) { add("delete"); continue; }   // not here now: the restore must not make it again
        const data: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(h)) if (!META.includes(k)) data[k] = v;
        if (w) { for (const k of Object.keys(w)) if (!META.includes(k) && !(k in data)) data[k] = null; add("set", data); }
        else add("create", data);
        if (h.state !== (w?.state ?? "Active")) add(h.state === "Active" ? "restore" : "archive");
      }
    };
    asNow("item", (h, w) => h?.controlled === true || w?.controlled === true);
    asNow("importwait", () => true);
    return extra.length ? [...messages, ...extra] : messages;
  }
  /** B245: the backup's changes as the restore uses them: people (B164), controlled drugs and import rows (B245) as they are now. */
  private asNow(messages: Change[], by: string): Change[] { return this.registerAsNow(this.peopleAsNow(messages, by), by); }
  /**
   * B222 (hostile round 4): what a restore of this backup would really do, worked out by doing it on a copy of this computer's
   * data (nothing here changes): the records it sets back, one line each (“archives Bag 9”), how many, and the counts after it.
   * Nothing is ever deleted: people stay as they are now (B164), the log only grows, register lines stay.
   */
  async restorePreview(actor: StoredRecord, text: string): Promise<{ ok: false; why: string } | { ok: true; records: number; changes: { recordType: string; recordId: string; name: string; what: "makes again" | "archives" | "brings back" | "sets back"; data?: Record<string, unknown> }[]; keptControlled: { name: string; text: string }[]; undone: Undone[]; unsure?: number; unsureRecs?: (UnsureRecord & { name: string; byNames: string[]; wheres: string[] })[]; refusedAfter?: RefusedAfterPreview[]; before: Summary; after: Summary }> {
    const me = this.manager(actor);
    const c = checkBackup(text, this.current(), { real: this.door.isReal() }); if (!c.ok) return c;
    // hostile round 7 (rules fixer): the copy has this computer's own view (held restores stay held, extra parts stay out), so the
    // preview is what the real restore does, also while another computer's restore waits
    const copy = await this.door.previewCopy();
    const records = await copy.rollBackTo(this.asNow(c.messages, me.id), c.dataVersion, me.id, { made: this.madeAt(c.exportedAt), ...this.backupAt(c.exportedAt), safety: "", loads: loadsIn(c.messages) }, [me.id]);
    const restored = copy.messages().filter(m => !this.door.messages().some(o => o.messageId === m.messageId) && m.recordType !== "event");
    const name = (t: string, id: string) => {
      const r = copy.get(t, id) ?? this.door.get(t, id);
      if (t === "line" && r) return `${String(copy.get("item", String(r.itemId))?.name ?? "?")} in ${String(copy.get("location", String(r.locationId))?.name ?? "?")}`;
      return String(r?.name ?? r?.what ?? id);
    };
    const out = new Map<string, { recordType: string; recordId: string; name: string; what: "makes again" | "archives" | "brings back" | "sets back"; data?: Record<string, unknown> }>();
    for (const m of restored) {
      const k = m.recordType + "|" + m.recordId, had = out.get(k)?.what;
      const what = m.op === "create" ? "makes again" : m.op === "archive" ? "archives" : m.op === "restore" ? "brings back" : "sets back";
      // B356: what a "sets back" changes (a stock line's number, the settings' fields), for the same words on both computers
      if (!had || had === "sets back") out.set(k, { recordType: m.recordType, recordId: m.recordId, name: name(m.recordType, m.recordId), what, ...(what === "sets back" ? { data: { ...(out.get(k)?.data ?? {}), ...(m.data ?? {}) } } : {}) });
    }
    // B387 (final normal-use round 5): every change made after the backup (on any computer) that the restore undoes, by whom, where,
    // the record now and after: worked out by the rules on the copy (a change is named only when its effect is really lost)
    const ev = copy.messages().find(m => m.recordType === "event" && m.data?.what === "restored a backup" && !this.door.messages().some(o => o.messageId === m.messageId));
    const save = ev ? saveOf(ev) : null;
    const undone: Undone[] = save ? copy.restoreUndoes(save, me.id, new Set(c.messages.map(m => m.messageId))).map(x => ({ ...x, name: name(x.recordType, x.recordId),
      byName: String(this.door.get("person", x.by)?.name ?? copy.get("person", x.by)?.name ?? "someone"), where: this.door.computerName(x.device) })) : [];
    const unsure = save ? copy.restoreUnsure(save, me.id, new Set(c.messages.map(m => m.messageId))) : 0;   // B402: never guessed
    // B403 (final normal-use round 7): records past the budget, still named (who, how many, the number now and after)
    const unsureRecs = save ? copy.restoreUnsureRecords(save, me.id, new Set(c.messages.map(m => m.messageId))).map(r => ({ ...r, name: name(r.recordType, r.recordId),
      byNames: r.who.map(w => String(this.door.get("person", w.by)?.name ?? copy.get("person", w.by)?.name ?? "someone")), wheres: r.who.map(w => this.door.computerName(w.device)) })) : [];
    // Q79 = A: work kept here now that the rules refuse once the restore is made (worked out on the copy, as above): each save once, its
    // main part (a register line before the stock change saved with it), with the reason, who and on which computer
    const was = new Set(this.door.refused().map(r => r.messageId)), byId = new Map(copy.messages().map(m => [m.messageId, m] as const));
    const RANK: Record<string, number> = { cdline: 0, cddecision: 1, line: 2 };
    const fresh = new Map<string, { m: Change; why: string; whys: string[] }>();
    for (const r of copy.refused()) {
      const m = byId.get(r.messageId); if (!m || was.has(r.messageId) || !this.door.messages().some(o => o.messageId === r.messageId)) continue;
      const k = saveOf(m) ?? m.messageId, had = fresh.get(k);
      if (!had) fresh.set(k, { m, why: r.why, whys: [r.why] });
      else { had.whys.push(r.why); if ((RANK[m.recordType] ?? 3) < (RANK[had.m.recordType] ?? 3)) had.m = m; }
    }
    const refusedAfter: RefusedAfterPreview[] = [...fresh.values()].sort((x, y) => x.m.at - y.m.at).map(({ m, whys }) => ({ messageId: m.messageId, recordType: m.recordType, recordId: m.recordId, op: m.op, by: m.by, at: m.at, device: m.device,
      data: { ...(m.data ?? {}) }, why: whys.find(w => !/^part of one save/.test(w)) ?? whys[0], mine: m.device === this.door.device(), now: this.door.get(m.recordType, m.recordId), name: name(m.recordType, m.recordId),
      byName: String(this.door.get("person", m.by)?.name ?? copy.get("person", m.by)?.name ?? "someone"), where: this.door.computerName(m.device) }));
    // B511 (11 Dec 2026): a restore never changes a controlled drug (B245), so a drug deleted or changed after the backup stays as it is now: named here
    const then = fold(c.messages).records.get("item") ?? new Map<string, StoredRecord>();
    const kept: { name: string; text: string }[] = [];
    for (const h of this.door.records("item")) {
      const w = then.get(h.id); if (!w || (h.controlled !== true && w.controlled !== true)) continue;
      const name = String(h.name);
      if (h.state !== "Active" && (w.state ?? "Active") === "Active") kept.push({ name, text: `${name} stays deleted (it was deleted after this backup)` });
      else if (h.controlled === true && w.controlled !== true) kept.push({ name, text: `${name} stays a controlled drug (it was made one after this backup)` });
      else if (h.controlled !== true && w.controlled === true) kept.push({ name, text: `${name} stays an ordinary item (it was made one after this backup)` });
    }
    return { ok: true, records, changes: [...out.values()], keptControlled: kept, undone, unsure, unsureRecs, refusedAfter, before: this.current(), after: summaryOf(copy.messages()) };
  }
  /** F13.4: restore after the tick; a backup of today is saved first; F13.5: every screen shows it at once. */
  restore(actor: StoredRecord, text: string, confirmed: boolean) {
    return this.one(async () => {
      const me = this.manager(actor);
      const no = this.restoreProblem(me); if (no) throw new Refused(no);
      if (!confirmed) throw new Refused("Tick the box to confirm. Nothing was changed.");
      const c = checkBackup(text, this.current(), { real: this.door.isReal() }); if (!c.ok) throw new Refused(c.why);
      const now = this.door.now();
      const stamp = formatTimeIn(now, this.tz()).replace(":", "") + String(new Date(now).getUTCSeconds()).padStart(2, "0");   // base time (B13)
      const taken = new Set((await this.files.list()).map(f => f.name));
      let safety = `medical-suite-backup-${this.today()}-before-restore-${stamp}.json`;
      for (let n = 2; taken.has(safety); n++) safety = `medical-suite-backup-${this.today()}-before-restore-${stamp}-${n}.json`;   // B30
      await this.files.save(safety, this.text(me.id));
      // Q32 = B (B66): set back with new changes; every log entry stays, the restore is one entry of its own
      const before = new Set(this.door.messages().map(m => m.messageId));
      let records: number;
      try { records = await this.door.rollBackTo(this.asNow(c.messages, me.id), c.dataVersion, me.id, { made: this.madeAt(c.exportedAt), ...this.backupAt(c.exportedAt), safety, loads: loadsIn(c.messages) }, [me.id]); }
      catch (e) {   // B245, B270: the door checked the restore with the rules first and refused it: nothing was saved
        const m = /^Refused: (.*)\. Nothing was saved\.$/.exec(String((e as Error)?.message ?? ""));
        if (m) throw new Refused(`The restore was refused, so nothing was set back (${m[1]}). The backup made just before it is kept: ${safety}.`);
        throw e;
      }
      // B245 (hostile round 5): the rules on this computer refused the restore's save (all of it goes, or none): say so, never "done"
      const mine = new Set(this.door.messages().filter(m => !before.has(m.messageId)).map(m => m.messageId));
      const refused = this.door.refused().filter(r => mine.has(r.messageId));
      if (refused.length) {
        const why = (refused.find(r => !/^part of one save/.test(r.why)) ?? refused[0]).why;
        throw new Refused(`The restore was refused, so nothing was set back (${why}). The backup made just before it is kept: ${safety}.`);
      }
      return { safety, summary: c.summary, records };
    });
  }
}

/** B295 (hostile round 6): the stock-list loads a backup holds (their log notes' ids). The restore's own log note names them, so
 *  "already loaded" knows the restore did not take them out. */
export function loadsIn(messages: Change[]): string[] {
  return [...new Set(messages.filter(m => m.recordType === "event" && m.op === "create" && m.data?.what === "imported a stock list").map(m => m.recordId))];
}
/** B172: which nightly backups to delete so that KEEP are left: the oldest by the order they were really made (`order`, oldest
 *  first: the order they were saved), never by the date in their name (a wrong clock makes a wrong name), and never `justMade`. */
export function nightlyToPrune(order: string[], justMade: string): string[] {
  const nightly = order.filter(n => NIGHTLY.test(n));
  const extra = nightly.length - KEEP;
  return extra > 0 ? nightly.filter(n => n !== justMade).slice(0, extra) : [];
}
/** Backups kept in memory (tests, and the stand-in computer). Newest made first (B172: by when it was saved, not by its name). */
export class MemoryFiles implements BackupFiles {
  files = new Map<string, string>();
  async list() { return [...this.files].reverse().map(([name, t]) => ({ name, size: t.length })); }
  async save(name: string, text: string) {
    this.files.delete(name);   // saved again = made now
    this.files.set(name, text);
    for (const n of nightlyToPrune([...this.files.keys()], name)) this.files.delete(n);
  }
  async read(name: string) { const t = this.files.get(name); if (t === undefined) throw new Error("That backup isn't there."); return t; }
}

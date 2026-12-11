// F12 — the controlled-drug register behind the store door. Every rule is checked here, against people as stored now,
// one change at a time (as Accounts, B27). Each booking is saved together with the stock line it changes, all or nothing,
// so the register and Store and bags can never drift apart.
//
// Rights (F2.8, F12.2, Q16): the doctors' list (person.cdRight) decides, never the level. Manage level gives nothing here,
// except setting the very first doctor once, while there is none (F12.6: "set once at setup").
import { can, nextNumber, ledger, balanceOf, waiting, checkWitness, witnessProblem, MIN_PIN, pinProblem, wholeNumber, matchingLine, expiryProblem, makeCredential, verifyPassword, newRecordId,
  mayApprove, isDoctorByProfession, needsMedicalCode, headDoctors, needsRehash, nameKey,
  type CdLine, type CdDecision, type LedgerRow, type Credential, type StoredRecord, type Change, stockRefusal, sameOrNearItemsOf, sameOrNearOpen, activeDrugs, sameDrugKey, sameDrugNote, type SameDrugAnswer, sameOrNearDrugOf, cdItemId, todayIn, formatCalendarDate, formatTimeIn } from "@md/core";
import { Door } from "./door";
import { MARK_ASKED, MARK_ANSWERED } from "./incoming";
import { Refused, keeping, pauseLeft, boundPause, secretAfterNote, Accounts } from "./accounts";
import { itemEditData, type ItemEdit } from "./inventoryStore";

/** DEMO doctors (R11) approve with this PIN until they set their own on this computer, like the DEMO password. */
export const DEMO_PIN = "1234";
const pinKey = (id: string) => "pin:" + id;
const triesKey = (id: string) => "pintries:" + id;
const shortKey = (id: string) => "pinshort:" + id;
/** B46: after this many wrong PINs for one doctor, PIN approval for that doctor stops on this computer for a while. */
export const PIN_TRIES = 5, PIN_LOCK_MS = 15 * 60 * 1000;
/** B347: set to true once incoming.ts accepts the only doctor marking herself Head Doctor in the save that gives a second doctor
 *  the right (see the round-8 "people" report); until then only a Manage-level only doctor is marked. */
const SELF_HEAD_RULE = true;
type Msg = { recordType: string; recordId?: string; op: "create" | "delta" | "set" | "archive" | "restore"; data: Record<string, unknown>; by: string };
/** B256: a change that reached this computer more than this long after it was made is "entered late" (the door keeps those). */
const LATE_MS = 10 * 60 * 1000;
/** B248 (hostile round 5): what the screen says when a sync changed what a save depends on while a PIN was being checked. */
export const CHANGED_DURING_PIN = "Something this depends on was changed on another computer while the PIN was being checked. Nothing was saved. Look at it again and try again.";
/** B259: a register line, decision or controlled-drug stock change the rules refused or that was set aside (shown struck through). */
export interface RefusedLine { messageId: string; what: "line" | "decision" | "stock"; itemId: string | null; at: number; by: string; byName: string; why: string;
  kind?: string; how?: string; qty?: number; decision?: string; cdlineId?: string; reason?: string; setAside?: boolean }

export class RegisterStore {
  /** B270: saves checked against the rules first (see `keeping`). */
  private get kept() { return keeping(this.door); }
  private queue: Promise<unknown> = Promise.resolve();
  constructor(private door: Door) {}
  private accountsCache: Accounts | null = null;
  private get accounts(): Accounts { return this.accountsCache ??= new Accounts(this.door); }
  private one<T>(fn: () => Promise<T>): Promise<T> { const done = this.door.hold(); const p = this.queue.then(fn, fn).finally(done); this.queue = p.catch(() => undefined); return p; }   // B37: counted from the click

  // ---- reading ----
  person(id: string | null | undefined) { return id ? this.door.get("person", id) : undefined; }
  /** May approve: a doctor by profession (with their medical code) on the doctors' list (F12.13). */
  isDoctor(id: string | null | undefined) { return mayApprove(this.person(id)); }
  doctors() { return this.door.records("person").filter(p => mayApprove(p)).sort((a, b) => String(a.name).localeCompare(String(b.name))); }
  /** Head Doctors (F12.14): named by Management, or the lone doctor automatically. */
  heads() { return headDoctors(this.door.records("person")).sort((a, b) => String(a.name).localeCompare(String(b.name))); }
  isHead(id: string | null | undefined) { return this.heads().some(p => p.id === id); }
  drugs() { return this.door.records("item").filter(i => i.controlled === true && i.state === "Active").sort((a, b) => String(a.name).localeCompare(String(b.name))); }
  /** No longer controlled, but with a register: shown read-only (F12.15). */
  /** B252 (hostile round 5): also an archived controlled drug with a register or with stock still on the shelves: read-only,
   *  never hidden (`archivedWithStock` says when its shelves still hold some). */
  formerDrugs() {
    const ids = new Set(this.lines().map(l => l.itemId));
    return this.door.records("item").filter(i => (i.controlled !== true && ids.has(i.id)) || (i.controlled === true && i.state !== "Active" && (ids.has(i.id) || this.onShelves(i.id) > 0)))
      .sort((a, b) => String(a.name).localeCompare(String(b.name)));
  }
  /** B252: an archived controlled drug whose Store or bags still hold some (an alarm on the screen), or a former one that is archived. */
  archivedWithStock(itemId: string): boolean { const i = this.door.get("item", itemId); return !!i && i.controlled === true && i.state !== "Active" && this.onShelves(itemId) > 0; }
  /**
   * B509 (11 Dec 2026): a doctor deletes a controlled drug on one computer while someone books it on another before they sync. The
   * rules cannot know which came first, so the result can be a deleted drug with a number other than 0 on the shelves, or a drug that
   * stays although it was deleted. Both computers agree, but nobody was told: this names each such drug (a doctor or nurse sees it
   * on Home, the register and the item page) until it is put right (counted and booked, or deleted again, or brought back).
   */
  deleteClashes(): { itemId: string; name: string; text: string }[] {
    const out: { itemId: string; name: string; text: string }[] = [];
    const msgs = this.door.messages();
    for (const item of this.door.records("item")) {
      if (item.controlled !== true) continue;
      const mine = this.lines().filter(l => l.itemId === item.id);
      const del = mine.filter(l => String(l.reason ?? "").startsWith("Item deleted:")).reduce((m, l) => Math.max(m, Number(l.createdAt) || 0), 0);
      if (!del) continue;
      const name = String(item.name), unit = String(item.unit ?? "");
      const shelves = this.onShelves(item.id);
      if (item.state !== "Active") {
        if (shelves !== 0) out.push({ itemId: item.id, name, text: `${name} was deleted, but the Store and bags now show ${shelves} ${unit}, because a booking on another computer met the delete. Count it and book the difference through the register: a doctor brings the drug back first.` });
        continue;
      }
      const restored = msgs.some(m => m.recordType === "item" && m.recordId === item.id && m.op === "restore" && Number(m.at) > del);
      const later = mine.some(l => Number(l.createdAt) > del && !String(l.reason ?? "").startsWith("Item deleted:"));
      if (!restored && later) out.push({ itemId: item.id, name, text: `A doctor deleted ${name}, but a booking made on another computer at the same time kept it. Check the register and the shelves; a doctor deletes it again if it should go.` });
    }
    return out;
  }
  private lines() { return this.door.records("cdline") as unknown as CdLine[]; }
  private decisions() { return this.door.records("cddecision") as unknown as CdDecision[]; }
  /** The register of one drug, with names, place, lot and expiry as they were (B255, B257) and late lines marked (B256). */
  ledger(itemId: string): LedgerRow[] {
    const made = new Map<string, Change>();   // record -> the change that made it
    for (const c of this.door.messages()) if ((c.recordType === "cdline" || c.recordType === "cddecision") && c.op === "create") made.set(c.recordType + "|" + c.recordId, c);
    return ledger(this.lines(), this.decisions(), itemId, {
      nameOf: id => { const p = this.person(id); return p ? String(p.name ?? "") : undefined; },
      placeOf: id => { const l = this.door.get("line", id); return l ? { place: String(this.door.get("location", String(l.locationId))?.name ?? ""), lot: String(l.lot ?? ""), expiry: (l.expiry as string) ?? null } : undefined; },
      witnessConfirmed: id => this.witnessConfirmedAt(id),
      arrivedLate: (type, id) => {
        const c = made.get(type + "|" + id); if (!c) return null;
        const got = this.door.arrivedAt(c.messageId);
        return typeof got === "number" && got - c.at > LATE_MS ? got : null;
      },
    });
  }
  /** B256: the words shown on a late row: "entered late (received 3 December 2026, 14:05)", in base time. */
  lateNote(row: LedgerRow): string | null {
    if (row.late === null) return null;
    const tz = String(this.door.get("settings", "base")?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone);
    return `entered late (received ${formatCalendarDate(todayIn(tz, row.late), "long")}, ${formatTimeIn(row.late, tz)})`;
  }
  private plainLedger(itemId: string): LedgerRow[] { return ledger(this.lines(), this.decisions(), itemId); }
  balance(itemId: string) { return balanceOf(this.plainLedger(itemId)); }
  /**
   * B259 (hostile round 5): register lines and doctors' decisions that the rules refused or that were set aside, and refused stock
   * changes of a controlled drug, with the reason, oldest first (for one drug, or all). The register shows them struck through, so
   * a real event that didn't count still leaves a trace in the register itself.
   */
  refusedLines(itemId?: string): RefusedLine[] {
    const byId = new Map(this.door.messages().map(c => [c.messageId, c] as const));
    const cd = new Set(this.door.records("item").filter(i => i.controlled === true).map(i => i.id));
    for (const l of this.lines()) cd.add(l.itemId);
    const out: RefusedLine[] = [];
    const add = (c: Change, why: string, setAside = false) => {
      const d = (c.data ?? {}) as Record<string, unknown>;
      const base = { messageId: c.messageId, at: c.at, by: c.by, byName: String(this.person(c.by)?.name ?? c.by), why, ...(setAside ? { setAside: true } : {}) };
      if (c.recordType === "cdline") out.push({ ...base, what: "line", itemId: typeof d.itemId === "string" ? d.itemId : null, kind: String(d.kind ?? ""), how: d.how === undefined ? undefined : String(d.how), qty: Number(d.qty), reason: d.reason === undefined ? undefined : String(d.reason) });
      else if (c.recordType === "cddecision") {
        const l = this.door.get("cdline", String(d.cdlineId)) ?? (() => { const m = [...byId.values()].find(x => x.recordType === "cdline" && x.op === "create" && x.recordId === d.cdlineId); return m ? { itemId: m.data.itemId } : undefined; })();
        out.push({ ...base, what: "decision", itemId: l && typeof l.itemId === "string" ? l.itemId : null, decision: String(d.decision ?? ""), cdlineId: String(d.cdlineId ?? ""), reason: d.note === undefined ? undefined : String(d.note) });
      } else if (c.recordType === "line" && c.op === "delta") {
        const line = this.door.get("line", c.recordId), it = line ? String(line.itemId) : null;
        if (it && cd.has(it)) out.push({ ...base, what: "stock", itemId: it, qty: Number(d.by) });
      }
    };
    for (const r of this.door.refused()) { const c = byId.get(r.messageId); if (c) add(c, r.why); }
    for (const c of this.door.setAside) add(c, "it arrived damaged and couldn't be used", true);
    return out.filter(r => itemId === undefined || r.itemId === itemId).sort((a, b) => a.at - b.at);
  }
  /** What the stock lines of this drug hold now; should equal the register balance. */
  onShelves(itemId: string) { return this.door.records("line").filter(l => l.itemId === itemId && l.state === "Active").reduce((s, l) => s + Number(l.qty), 0); }
  /** B251: open lines of a drug no longer controlled (booked elsewhere while it was unticked) wait for a doctor too. */
  waitingAll(): LedgerRow[] { return [...this.drugs(), ...this.formerDrugs()].flatMap(d => waiting(this.ledger(d.id))); }
  /** B255: the names of everyone a register line names, as they are now (kept on the line, so a later rename never changes it). */
  private names(ids: { by: string; witness?: string | null; doctor?: string | null; askedDoctor?: string | null }): Record<string, string> {
    const out: Record<string, string> = {};
    for (const [k, id] of Object.entries(ids)) if (id) { const p = this.person(id); if (p) out[k] = String(p.name ?? ""); }
    return out;
  }
  /** B257: where a stock line is (the Store or which bag), its lot and its expiry, as they are now (kept on the register line). */
  private where(l: StoredRecord | undefined, prefix = ""): Record<string, unknown> {
    if (!l) return {};
    return { [prefix ? "toPlace" : "place"]: String(this.door.get("location", String(l.locationId))?.name ?? ""), ...(prefix ? {} : { lot: String(l.lot ?? ""), expiry: (l.expiry as string) ?? null }) };
  }
  placesOf(itemId: string) { return this.door.records("line").filter(l => l.itemId === itemId && l.state === "Active"); }
  rightsLog() { return this.door.log().filter(e => e.recordType === "person" && e.changes.some(c => c.field === "cdRight")).slice(0, 10); }

  // ---- checks ----
  /** B36: once a drug is no longer controlled, its register is read-only. */
  private stillControlled(itemId: string) {
    const it = this.door.get("item", itemId);
    if (!it || it.controlled !== true) throw new Refused(`${String(it?.name ?? "This item")} is no longer a controlled drug. Its register is kept, read-only.`);
  }
  private worker(actor: StoredRecord): StoredRecord {
    const p = this.person(actor.id);
    if (!p || p.state !== "Active" || !can(p.level, "changeStock")) throw new Refused("View level can look but not change anything.");
    return p;
  }
  /** B95 (Q49 = A): booking controlled drugs (take out, receive, move) needs a doctor or a nurse, like all stock (A9). */
  private booker(actor: StoredRecord): StoredRecord {
    const p = this.worker(actor);
    const why = stockRefusal(p); if (why) throw new Refused(why.replace("change stock", "book controlled drugs"));
    return p;
  }
  private doctor(actor: StoredRecord): StoredRecord {
    const p = this.worker(actor);
    if (!mayApprove(p)) throw new Refused(p.cdRight === true && needsMedicalCode(p) ? "Type your medical code first (you're asked when you sign in)." : "Only a doctor can do this. Manage level gives no right here.");
    return p;
  }
  private drug(itemId: string): StoredRecord {
    const i = this.door.get("item", itemId);
    if (!i || i.controlled !== true) throw new Refused("That isn't a controlled drug.");
    return i;
  }
  private stockLine(lineId: string, itemId: string): StoredRecord {
    const l = this.door.get("line", lineId);
    if (!l || l.state !== "Active" || l.itemId !== itemId) throw new Refused("Pick where it is (the Store or a bag).");
    return l;
  }
  private witnessOk(witness: string | null | undefined, actor: string, doctor?: string | null) {
    if (this.alone(actor)) return;   // B504 (Q122 = A)
    const c = checkWitness(witness, actor, doctor); if (!c.ok) throw new Refused(c.why);
    const why = witnessProblem(this.person(witness)); if (why) throw new Refused(why);   // B180 (Q65 = A)
  }
  /** B504 (Q122 = A): a doctor on the doctors' list is the highest authority: every register action alone, no witness. */
  private alone(personId: string): boolean { const p = this.person(personId); return !!p && mayApprove(p); }
  /** The witness kept on a register line: none when a doctor writes it. */
  private seen(witness: string, actor: string): string | null { return this.alone(actor) ? null : witness; }
  /** B180 (Q65 = A): who can witness for this person: active doctors and nurses at Work or Manage level, never themself. */
  witnesses(actor: StoredRecord): StoredRecord[] {
    return this.door.records("person").filter(p => p.id !== actor.id && witnessProblem(p) === null).sort((a, b) => String(a.name).localeCompare(String(b.name)));
  }
  private amount(raw: unknown, max?: number) {
    const q = wholeNumber(raw, max === undefined ? { min: 1 } : { min: 1, max }); if (!q.ok) throw new Refused(q.why);
    return q.n;
  }
  private reason(r: unknown, what = "Give a reason or case.") { const s = String(r ?? "").trim(); if (!s) throw new Refused(what); return s; }
  /** Saves all of it or nothing; B248: if this computer's own rules refused any part of it at once (a change from another computer
   *  arrived while it was being saved), says so instead of "booked". */
  private async save(msgs: Msg[]): Promise<Change[]> {
    const cs = await this.kept.applyAll(msgs as any);
    const ids = new Set(cs.map(c => c.messageId));
    const no = this.door.refused().find(r => ids.has(r.messageId) && !/^part of one save/.test(r.why)) ?? this.door.refused().find(r => ids.has(r.messageId));
    if (no) throw new Refused(`Not saved: a change from another computer arrived at the same moment, and now this isn't allowed (${no.why}). Nothing counts. Look at it again.`);
    return cs;
  }
  /**
   * B248 (hostile round 5): every save that needs a PIN is worked out twice: before the PIN check and again right after it, inside
   * this one-at-a-time section, from what this computer holds then (a sync may have landed while the PIN was checked, which takes
   * a moment). If the second time refuses, or would save anything different, nothing is saved and the screen says why.
   * `build` reads everything it depends on and returns the save; `id()` gives the same new ids both times.
   */
  private async checked(build: (id: () => string) => Msg[], pins: () => Promise<void>): Promise<Change[]> {
    const ids: string[] = []; let i = 0;
    const id = () => { if (i >= ids.length) ids.push(newRecordId()); return ids[i++]; };
    const first = build(id);
    if (!first.length) return [];   // nothing to do (nothing asked, nothing saved)
    await pins();
    i = 0;
    let again: Msg[];
    try { again = build(id); }
    catch (e) { if (e instanceof Refused) throw new Refused(`${e.message} (This was changed on another computer while the PIN was being checked. Nothing was saved.)`); throw e; }
    if (JSON.stringify(again) !== JSON.stringify(first)) throw new Refused(CHANGED_DURING_PIN);
    return this.save(again);
  }
  private line(data: Record<string, unknown>, by: string, id = newRecordId()): Msg { return { recordType: "cdline", recordId: id, op: "create", data, by }; }
  private take(lineId: string, n: number, cdlineId: string, by: string): Msg { return { recordType: "line", recordId: lineId, op: "delta", data: { field: "qty", by: -n, cdline: cdlineId }, by }; }
  private add(lineId: string, n: number, cdlineId: string, by: string): Msg { return { recordType: "line", recordId: lineId, op: "delta", data: { field: "qty", by: n, cdline: cdlineId }, by }; }

  // ---- Q74 = A: the witness signs ----
  /** What a new register line says about its witness: confirmed in the same save (she typed her password, doctors their PIN), or
   *  "to confirm" (no witness at the computer, e.g. an emergency at night: she confirms later on her own sign-in). */
  private witnessed(pw: unknown, me?: StoredRecord): Record<string, unknown> { if (me && mayApprove(me)) return {}; return { witnessed: pw === undefined || pw === null || String(pw) === "" ? "to confirm" : "confirmed" }; }
  /** Q74 = A: the witness types her own password (a doctor on the doctors' list: her PIN) in the same save. Wrong ones count like any
   *  wrong password (or PIN): the pause after 5, the alert to her. Nothing typed: the line is saved as "witness to confirm". */
  private async witnessSigns(witness: unknown, pw: unknown, me: StoredRecord): Promise<void> {
    if (mayApprove(me)) return;   // B504 (Q122 = A, 11 Dec 2026): a doctor acts alone, with their PIN
    if (pw === undefined || pw === null || String(pw) === "") return;
    const w = this.person(typeof witness === "string" ? witness : null);
    if (!w || w.state !== "Active") throw new Refused("Pick a witness from the people list.");
    await this.ownSecret(w, pw, me, "witness");
  }
  /** Q74: a person proves who she is with her own secret on this computer: her PIN when she is a doctor on the doctors' list, her
   *  password otherwise. */
  private async ownSecret(p: StoredRecord, typed: unknown, me: StoredRecord, as: "witness" | "self"): Promise<void> {
    const name = String(p.name ?? "");
    if (mayApprove(p)) {
      if (this.hasPin(p.id) === "none") throw new Refused(as === "witness" ? `${name} has no PIN on this computer yet, so can't confirm here. Save it as “witness to confirm”: ${name} confirms it later on her own sign-in.` : "Set your PIN first (Controlled drugs › My PIN).");
      await this.pinTry(p.id, typed, me);
      return;
    }
    if (typed === undefined || typed === null || String(typed).trim() === "") throw new Refused(as === "witness" ? `${name}: type your password to confirm.` : "Type your password.");
    const r = await this.accounts.checkPassword(p.id, String(typed));
    if (!r.ok) throw new Refused(r.why);
  }
  /** Q74: when the witness confirmed a line saved as "witness to confirm" (her own "witness confirmed" note), or null. */
  witnessConfirmedAt(cdlineId: string): number | null {
    const l = this.door.get("cdline", cdlineId); if (!l) return null;
    let at: number | null = null;
    for (const e of this.door.records("event")) if (e.what === "witness confirmed" && e.cdlineId === cdlineId && e.createdBy === l.witness && (at === null || Number(e.createdAt) < at)) at = Number(e.createdAt);
    return at;
  }
  /** Q74: the register lines this person witnessed that still wait for her confirmation (Home shows them to her), oldest first. */
  witnessToConfirm(personId: string): LedgerRow[] {
    const items = [...this.drugs(), ...this.formerDrugs()];
    return items.flatMap(i => this.ledger(i.id)).filter(r => r.witnessed === "to confirm" && r.line.witness === personId).sort((a, b) => a.line.createdAt - b.line.createdAt);
  }
  /** Q74 = A: the witness confirms, on her own sign-in, a line saved as "witness to confirm": her password (doctors: PIN); wrong
   *  ones count. Logged as her own note; the register then says "witnessed and confirmed". */
  confirmWitness(actor: StoredRecord, cdlineId: string, password: string) {
    return this.one(async () => {
      const me = this.worker(actor);
      const l = this.door.get("cdline", cdlineId) as unknown as CdLine | undefined;
      if (!l) throw new Refused("That register line isn't there.");
      if (l.witness !== me.id) throw new Refused("Only the witness named on this line confirms it.");
      if ((l as { witnessed?: unknown }).witnessed !== "to confirm" || this.witnessConfirmedAt(cdlineId) !== null) throw new Refused("This line is already confirmed.");
      await this.ownSecret(me, password, me, "self");
      if (this.witnessConfirmedAt(cdlineId) !== null) return;   // confirmed meanwhile (another computer)
      await this.kept.apply({ recordType: "event", op: "create", data: { what: "witness confirmed", personId: me.id, cdlineId }, by: me.id });
    });
  }

  // ---- Q73 = A: printing the register is recorded ----
  /** The Activity log records who printed or saved the controlled-drug register (drugs, period, how, how many lines). Any active person. */
  notePrinted(actor: StoredRecord, p: { itemIds: string[]; from?: string | null; to?: string | null; how: "pdf" | "print" | "csv"; lines: number }) {
    return this.one(async () => {
      const me = this.person(actor.id);
      if (!me || me.state !== "Active") throw new Refused("Only an active person in the people list prints the register.");
      await this.kept.apply({ recordType: "event", op: "create", data: { what: "printed the controlled-drug register", personId: me.id, itemIds: [...(p.itemIds ?? [])].map(String), from: p.from || null, to: p.to || null, how: p.how, lines: Math.max(0, Math.floor(Number(p.lines) || 0)) }, by: me.id });
    });
  }

  // ---- Q75 = A: who answers a request ----
  /** A request sent to a named doctor is answered only by that doctor or the Head Doctor (others see it). Emergencies: any doctor. */
  mayAnswer(personId: string | null | undefined, cdlineId: string): boolean {
    const l = this.door.get("cdline", cdlineId) as unknown as CdLine | undefined;
    if (!l || !personId || !this.isDoctor(personId)) return false;
    return l.how !== "request" || !l.askedDoctor || l.askedDoctor === personId || this.isHead(personId);
  }
  /** Q75: the words shown to another doctor: "Asked of Dr L. — only Dr L. or the Head Doctor answers". Null when anyone may. */
  answeredBy(cdlineId: string): string | null {
    const l = this.door.get("cdline", cdlineId) as unknown as CdLine | undefined;
    if (!l || l.how !== "request" || !l.askedDoctor) return null;
    const n = String(this.person(l.askedDoctor)?.name ?? l.names?.askedDoctor ?? "the doctor asked");
    return `Asked of ${n} — only ${n} or the Head Doctor answers`;
  }

  // ---- Q72 = A: a count of a controlled drug's line is a correction line by a doctor ----
  /** A doctor counts one stock line of a controlled drug. The same number: nothing is written (returns null). A difference: a
   *  correction line of the difference on that line, with a witness and a reason (the register is the only record; the shelf number
   *  follows it). Returns the register line's id. */
  countLine(actor: StoredRecord, p: { lineId: string; counted: unknown; witness: string; reason: string; myPin?: string; witnessPw?: string }) {
    return this.one(async () => {
      let me!: StoredRecord;
      const saved = await this.checked(nid => {
        me = this.doctor(actor);
        const l = this.door.get("line", p.lineId);
        if (!l || l.state !== "Active") throw new Refused("Pick where it is (the Store or a bag).");
        this.drug(String(l.itemId));
        const q = wholeNumber(p.counted, { min: 0, what: "count" }); if (!q.ok) throw new Refused(q.why);
        const was = Number(l.qty) || 0, diff = q.n - was;
        if (!diff) return [];
        this.witnessOk(p.witness, me.id);
        const reason = this.reason(p.reason, "Say what the count found.");
        const id = nid();
        return [this.line({ itemId: String(l.itemId), kind: "correction", qty: diff, lineId: l.id, ref: null, counted: q.n, witness: this.seen(p.witness, me.id), reason: `Counted ${q.n} (the register said ${was}): ${reason}`, doctor: me.id, how: "self", ...this.where(l), names: this.names({ by: me.id, witness: this.seen(p.witness, me.id), doctor: me.id }), ...this.witnessed(p.witnessPw, me) }, me.id, id),
          { recordType: "line", recordId: l.id, op: "delta", data: { field: "qty", by: diff, cdline: id }, by: me.id }];
      }, async () => { await this.ownPin(me, p.myPin); await this.witnessSigns(p.witness, p.witnessPw, me); });
      return saved.length ? saved[0].recordId : null;
    });
  }

  // ---- PIN (Q13): a check value on this computer only, never sent anywhere ----
  /** B184 (Q63 = A): this doctor's own PIN on this computer is shorter than 6 digits (found when it was last used): the screen
   *  asks her to change it. The DEMO PIN 1234 (DEMO side, no own PIN) never counts. */
  pinTooShort(personId: string): boolean { return this.hasPin(personId) === "own" && this.door.local(shortKey(personId)) === true; }
  hasPin(personId: string): "own" | "demo" | "none" {
    if (this.door.local<Credential>(pinKey(personId))) return "own";
    return this.person(personId)?.demo === true ? "demo" : "none";
  }
  /** B125 (Q53 = A): a doctor sets their own PIN; changing one they have needs the old PIN (wrong ones count towards the pause). */
  setPin(actor: StoredRecord, pin: string, repeat: string, old?: string) {
    return this.one(async () => this.storePin(this.doctor(actor), pin, repeat, old));
  }
  private async storePin(me: StoredRecord, pin: string, repeat: string, old?: string): Promise<void> {
    {
      const why = pinProblem(pin, repeat); if (why) throw new Refused(why);
      if (this.hasPin(me.id) === "own") {
        if (!old) throw new Refused("Type your old PIN first. Forgot it? Another doctor (or Management, if you are the only doctor) resets it.");
        await this.pinTry(me.id, old, me);
      }
      const changed = this.hasPin(me.id) === "own";
      const cred = await makeCredential(pin, { mustChange: false, setBy: me.id, at: this.door.now() });
      // B167: logged (never the PIN). B277 (hostile round 6): the note is written FIRST, then the PIN: a crash or a failed write
      // never leaves a changed PIN without its note.
      // B325 (hostile round 7): the note written before the PIN says "PIN being set" (it never clears a reset). "PIN set" / "PIN
      // changed" and "PIN reset seen" (naming the resets she has now seen: their red notice goes, on every computer) are written
      // only AFTER the PIN is stored: a crash at any point leaves the notice showing (no PIN, or a PIN she can confirm it with),
      // never a cleared notice and no PIN, and never a "PIN set" line without a stored PIN.
      const open = this.openResets(me.id).map(e => e.id);
      await this.kept.apply({ recordType: "event", op: "create", data: { what: "PIN being set", personId: me.id }, by: me.id });
      let partly: unknown = null;
      try {
        await secretAfterNote(this.door, [[pinKey(me.id), cred], [triesKey(me.id), null], [shortKey(me.id), null]],   // B184: a new PIN is always long enough
          `Your PIN was not ${changed ? "changed" : "set"}: this computer couldn't store it. ${changed ? "Your old PIN still works. " : ""}The activity log says a ${changed ? "change" : "new PIN"} was tried.${open.length ? " The PIN-reset notice stays until a new PIN is stored." : ""} Try again.`,
          `Your new PIN is stored (the activity log says so), but this computer couldn't store everything that goes with it (the count of wrong PINs). Your new PIN is the one to use.`);
      } catch (e) {
        if (JSON.stringify(this.door.local(pinKey(me.id)) ?? null) !== JSON.stringify(cred)) throw e;   // the PIN isn't stored: the notice stays
        partly = e;
      }
      try {
        await this.kept.apply({ recordType: "event", op: "create", data: { what: changed ? "PIN changed" : "PIN set", personId: me.id }, by: me.id });
        if (open.length) await this.kept.apply({ recordType: "event", op: "create", data: { what: "PIN reset seen", personId: me.id, seen: open }, by: me.id });
      } catch {
        throw new Refused(`Your new PIN is stored (the activity log says it was being set), but this computer couldn't finish the log${open.length ? " or clear the PIN-reset notice. Confirm the notice with your new PIN (Home)" : ""}. Your new PIN is the one to use.`);
      }
      if (partly) throw partly;
    }
  }
  /** B169: the doctor confirms a PIN-reset notice with her PIN on this computer (when she still has one here, for example because
   *  the reset was on another computer). Wrong PINs count towards the pause. Logged, never the PIN. */
  confirmPinNotice(actor: StoredRecord, pin: string) {
    return this.one(async () => {
      const me = this.doctor(actor);
      const open = this.openResets(me.id); if (!open.length) return;
      if (this.hasPin(me.id) === "none") throw new Refused("Set a new PIN (Controlled drugs › My PIN). That also clears this notice.");
      await this.pinTry(me.id, pin, me);
      await this.kept.apply({ recordType: "event", op: "create", data: { what: "PIN reset seen", personId: me.id, seen: open.map(e => e.id) }, by: me.id });
    });
  }
  /** B125 (Q53 = A): a forgotten PIN is reset on this computer by another doctor, or, if there is no other doctor, by Management.
   *  The doctor sets a new one, and sees a red notice (pinNotice) until then. Logged, never the PIN. */
  resetPin(actor: StoredRecord, doctorId: string) {
    return this.one(async () => {
      const me = this.worker(actor);
      const t = this.person(doctorId); if (!t || t.state !== "Active") throw new Refused("Pick someone from the people list.");
      if (me.id === doctorId) throw new Refused("Nobody resets their own PIN. Change it with your old PIN, or ask another doctor.");
      const others = this.doctors().filter(d => d.id !== doctorId);
      if (others.length ? !mayApprove(me) : !can(me.level, "changeLevels")) throw new Refused(others.length ? "Only another doctor resets a doctor's PIN." : "Only Management resets the PIN of the only doctor.");
      // B277 (hostile round 6): the note FIRST, then the PIN is erased: never an erased PIN without its note and red notice
      await this.kept.apply({ recordType: "event", op: "create", data: { what: "PIN reset", personId: doctorId, ...(this.door.device() ? { computer: this.door.device() } : {}) }, by: me.id });
      await secretAfterNote(this.door, [[pinKey(doctorId), null], [triesKey(doctorId), null], [shortKey(doctorId), null]],
        `The PIN was not reset: this computer couldn't store it. ${String(t.name)}'s PIN still works; the activity log says a reset was tried. Try again.`,
        `The PIN was reset (the activity log says so), but this computer couldn't store everything that goes with it (the count of wrong PINs). ${String(t.name)} sets a new PIN as usual.`);
    });
  }
  /** B125, B169: the newest reset of this doctor's PIN that she hasn't yet confirmed herself (a red notice at sign-in), or null.
   *  On every computer, whatever the clocks say: a reset counts as seen only when one of her own "PIN set / changed / reset seen"
   *  events names it (by its id). */
  pinNotice(personId: string): StoredRecord | null { return this.openResets(personId)[0] ?? null; }
  /** B169: the PIN resets of this doctor that no event of her own names as seen, newest first. */
  private openResets(personId: string): StoredRecord[] {
    const evs = this.door.records("event");
    const seen = new Set<string>();
    for (const e of evs) if (e.personId === personId && e.createdBy === personId && e.what !== "PIN being set" && Array.isArray(e.seen)) for (const id of e.seen as unknown[]) if (typeof id === "string") seen.add(id);   // B325: "PIN being set" never clears a reset
    return evs.filter(e => e.what === "PIN reset" && e.personId === personId && !seen.has(e.id)).sort((a, b) => Number(b.createdAt) - Number(a.createdAt));
  }
  private async pinOk(doctorId: string, pin: string): Promise<boolean> {
    const c = this.door.local<Credential>(pinKey(doctorId));
    if (c) {
      const ok = await verifyPassword(c, String(pin));
      if (ok && needsRehash(c)) {   // gate 3
        const again = await makeCredential(String(pin), { mustChange: false, setBy: c.setBy, at: c.setAt });
        // B211 (hostile round 4): never over a PIN set or reset meanwhile
        const now = this.door.local<Credential>(pinKey(doctorId));
        if (now && now.salt === c.salt && now.hash === c.hash) await this.door.setLocal(pinKey(doctorId), again);
      }
      // B184 (Q63 = A): a PIN shorter than 6 digits (set before the rule) still works; the screen asks the doctor to change it
      if (ok && (String(pin).length < MIN_PIN) !== (this.door.local(shortKey(doctorId)) === true)) await this.door.setLocal(shortKey(doctorId), String(pin).length < MIN_PIN ? true : null);
      return ok;
    }
    return this.person(doctorId)?.demo === true && String(pin) === DEMO_PIN;
  }
  /** B125 (Q53 = A): every controlled-drug action by a doctor needs their own PIN, checked on this computer at that moment. */
  private async ownPin(me: StoredRecord, pin: unknown): Promise<void> {
    // B445 (Q101 = A, 8 Dec 2026): a doctor with no PIN on this computer chooses one in the same box ({ newPin, repeat }); it is
    // stored (and logged, never the PIN) as by "Set my PIN", then counts as typed. Only while she has none: never replaces a PIN.
    if (pin !== null && typeof pin === "object" && "newPin" in (pin as object)) {
      if (this.hasPin(me.id) !== "none") throw new Refused("You have a PIN on this computer now: type it.");
      const p = pin as { newPin: unknown; repeat: unknown };
      await this.storePin(me, String(p.newPin ?? ""), String(p.repeat ?? ""));
      return;
    }
    if (this.hasPin(me.id) === "none") throw new Refused("Set your PIN first (Controlled drugs › My PIN). Every controlled-drug action by a doctor needs it.");
    if (pin === undefined || pin === null || String(pin) === "") throw new Refused("Type your PIN. Every controlled-drug action by a doctor needs it.");
    await this.pinTry(me.id, pin, me);
  }

  /** B46: is PIN approval for this doctor paused on this computer (too many wrong PINs)? Minutes left, or 0. */
  pinLocked(doctorId: string): number {
    return pauseLeft(this.door.local<{ n: number; until: number }>(triesKey(doctorId)), this.door.now(), PIN_LOCK_MS);   // B174: bounded, even after a clock jump
  }
  /** B167: wrong PINs typed for this doctor on this computer since the last right one. */
  pinTries(doctorId: string): number { const t = this.door.local<{ n: number }>(triesKey(doctorId)); return t ? Number(t.n) || 0 : 0; }
  /** B167, gate 9: every wrong PIN typed for this doctor (any computer, synced), newest first: shown to the doctor; never the PIN. */
  wrongPinAlerts(doctorId: string) { return this.door.records("event").filter(e => e.what === "wrong PIN" && e.personId === doctorId).sort((a, b) => Number(b.createdAt) - Number(a.createdAt)); }
  /** B46: wrong-PIN pauses for this doctor (logged, synced), newest first: shown to the doctor in the register. */
  pinAlerts(doctorId: string) { return this.door.records("event").filter(e => e.what === "PIN approval paused" && e.personId === doctorId).sort((a, b) => Number(b.createdAt) - Number(a.createdAt)); }
  private async pinTry(doctorId: string, typed: unknown, me: StoredRecord): Promise<void> {
    const name = String(this.person(doctorId)!.name);
    // B311 (hostile round 7): an empty PIN box is not a guess: refused before any check, never counted as a wrong PIN
    if (typed === undefined || typed === null || String(typed).trim() === "") throw new Refused(doctorId === me.id ? "Type your PIN." : `Type ${name}'s PIN.`);
    const pin = String(typed);
    await boundPause(this.door, triesKey(doctorId), PIN_LOCK_MS);   // B212: a clock set back never ends the pause
    const mins = this.pinLocked(doctorId);
    if (mins) throw new Refused(`Too many wrong PINs for ${name}. PIN approval for ${name} is paused for ${mins} more minute${mins === 1 ? "" : "s"}; ask for approval another way.`);
    if (await this.pinOk(doctorId, pin)) { await this.door.setLocal(triesKey(doctorId), null); return; }
    const t = this.door.local<{ n: number; until: number }>(triesKey(doctorId));
    const n = (t && !t.until ? t.n : 0) + 1;
    // B167, gate 9: every wrong PIN is recorded (for whom, by whom, which computer, when; never what was typed)
    const record = () => this.kept.apply({ recordType: "event", op: "create", data: { what: "wrong PIN", personId: doctorId, tries: n }, by: me.id });
    if (n >= PIN_TRIES) {
      await this.door.setLocal(triesKey(doctorId), { n, until: this.door.now() + PIN_LOCK_MS });
      await record();
      await this.kept.apply({ recordType: "event", op: "create", data: { what: "PIN approval paused", personId: doctorId, tries: n }, by: me.id });
      throw new Refused(`That isn't ${name}'s PIN. After ${n} wrong tries, PIN approval for ${name} is paused for 15 minutes, and ${name} is told.`);
    }
    await this.door.setLocal(triesKey(doctorId), { n, until: 0 });
    await record();
    throw new Refused(`That isn't ${name}'s PIN. ${PIN_TRIES - n} ${PIN_TRIES - n === 1 ? "try" : "tries"} left.`);
  }

  // ---- taking out (F12.2, F12.3, F12.4, F12.10) ----
  /**
   * how: "self" (the actor is a doctor), "pin" (a doctor in the room types their PIN), "request" (sent to a doctor; nothing comes off
   * until approved), "emergency" (no doctor reachable: booked at once, flagged until a doctor approves or queries it).
   */
  takeOut(actor: StoredRecord, p: { itemId: string; lineId: string; qty: unknown; witness: string; reason: string; how: "self" | "pin" | "request" | "emergency"; doctor?: string; pin?: string; myPin?: string; witnessPw?: string }) {
    return this.one(async () => {
      // B125: a doctor taking out (any way) types their own PIN; for "self" it may come as `pin`
      const myPin = p.how === "self" ? p.myPin ?? p.pin : p.myPin;
      let me!: StoredRecord;
      // B248: worked out before and again after the PIN checks (`checked`)
      const build = (nid: () => string): Msg[] => {
        me = this.booker(actor);
        this.drug(p.itemId);
        const l = this.stockLine(p.lineId, p.itemId);
        const n = this.amount(p.qty, Math.min(Number(l.qty), this.balance(p.itemId)));
        const reason = this.reason(p.reason);
        const id = nid();
        const base = { itemId: p.itemId, kind: "out", qty: n, lineId: p.lineId, witness: this.seen(p.witness, me.id), reason, ...this.where(l), ...this.witnessed(p.witnessPw, me) };   // B257, Q74
        // B504: a doctor never asks another doctor and never books an emergency: they take it out themselves
        if ((p.how === "pin" || p.how === "request" || p.how === "emergency") && mayApprove(me)) throw new Refused("You're the doctor: take it out yourself.");
        if (p.how === "self") {
          this.doctor(me); this.witnessOk(p.witness, me.id);
          return [this.line({ ...base, how: "self", doctor: me.id, names: this.names({ by: me.id, witness: this.seen(p.witness, me.id), doctor: me.id }) }, me.id, id), this.take(p.lineId, n, id, me.id)];
        }
        if (p.how === "pin") {
          if (!this.isDoctor(p.doctor)) throw new Refused("Pick a doctor from the doctors' list.");
          if (p.doctor === me.id) throw new Refused("You're the doctor: take it out yourself.");
          this.witnessOk(p.witness, me.id, p.doctor);
          return [this.line({ ...base, how: "pin", doctor: p.doctor, names: this.names({ by: me.id, witness: this.seen(p.witness, me.id), doctor: p.doctor }) }, me.id, id), this.take(p.lineId, n, id, me.id)];
        }
        if (p.how === "request") {
          if (!this.isDoctor(p.doctor)) throw new Refused("Pick a doctor from the doctors' list.");
          if (p.doctor === me.id) throw new Refused("You're the doctor: take it out yourself.");
          this.witnessOk(p.witness, me.id, p.doctor);
          return [this.line({ ...base, how: "request", askedDoctor: p.doctor, names: this.names({ by: me.id, witness: this.seen(p.witness, me.id), askedDoctor: p.doctor }) }, me.id, id)];   // nothing comes off yet
        }
        if (p.how === "emergency") {
          this.witnessOk(p.witness, me.id);
          return [this.line({ ...base, how: "emergency", names: this.names({ by: me.id, witness: this.seen(p.witness, me.id) }) }, me.id, id), this.take(p.lineId, n, id, me.id)];
        }
        throw new Refused("Say how it is approved: by you as a doctor, a doctor in the room, a request, or an emergency.");   // never guessed
      };
      const saved = await this.checked(build, async () => {
        if (p.how === "self") await this.ownPin(me, myPin);
        else {
          if (mayApprove(me)) await this.ownPin(me, myPin);
          if (p.how === "pin") await this.pinTry(String(p.doctor), p.pin, me);
        }
        await this.witnessSigns(p.witness, p.witnessPw, me);   // Q74 = A
      });
      return saved[0].recordId;
    });
  }

  /** A doctor answers a request or an emergency: approve, refuse (requests only) or query ("Ask"). */
  decide(actor: StoredRecord, cdlineId: string, decision: "approve" | "refuse" | "query", note = "", myPin?: string) {
    return this.one(async () => {
      let me!: StoredRecord;
      await this.checked(() => {
        me = this.doctor(actor);
        const l = this.door.get("cdline", cdlineId) as unknown as CdLine | undefined;
        if (!l) throw new Refused("That register line isn't there.");
        // B251 (Q72 = A): a line still open when its drug stopped being controlled (booked on another computer meanwhile) is still answered
        if (!this.door.get("item", l.itemId)) throw new Refused("That drug isn't there any more.");
        const row = this.plainLedger(l.itemId).find(r => r.line.id === cdlineId)!;
        if (row.status !== "pending" && row.status !== "emergency" && row.status !== "queried") throw new Refused("This line has already been answered.");
        if (l.createdBy === me.id) throw new Refused("A doctor can't approve their own request or emergency.");
        if (l.witness === me.id) throw new Refused("You were the witness, so another doctor has to answer it.");
        // Q75 = A: a request sent to a named doctor: only that doctor or the Head Doctor answers
        if (l.how === "request" && l.askedDoctor && l.askedDoctor !== me.id && !this.isHead(me.id) && (row.status === "pending" || row.status === "queried")) { const n = String(this.person(l.askedDoctor)?.name ?? "the doctor asked"); throw new Refused(`This request was sent to ${n}. Only ${n} or the Head Doctor answers it.`); }
        if (decision === "refuse" && l.how !== "request") throw new Refused("An emergency has already been given; approve it or ask about it.");
        const msgs: Msg[] = [{ recordType: "cddecision", op: "create", data: { cdlineId, decision, note: String(note ?? "").trim(), names: this.names({ by: me.id }) }, by: me.id }];   // B255
        if (decision === "approve" && l.how === "request") {
          const s = this.door.get("line", String(l.lineId));
          if (!s || s.state !== "Active" || Number(s.qty) < l.qty || this.balance(l.itemId) < l.qty) throw new Refused("Not enough on the balance any more. Ask the nurse.");
          msgs.push(this.take(String(l.lineId), l.qty, cdlineId, me.id));                        // it comes off now
        }
        return msgs;
      }, () => this.ownPin(me, myPin));   // B125
    });
  }

  // ---- receiving (F12.9), moving (F12.11, Q25 = A), correcting (F12.8) ----
  receive(actor: StoredRecord, p: { itemId: string; locationId: string; qty: unknown; witness: string; reason: string; lot?: string; expiry?: string; myPin?: string; witnessPw?: string }) {
    return this.one(async () => {
      let me!: StoredRecord;
      const saved = await this.checked(nid => {
        me = this.booker(actor);
        this.drug(p.itemId);
        const place = this.door.get("location", p.locationId); if (!place || place.state !== "Active") throw new Refused("Pick where it goes (the Store or a bag).");
        const n = this.amount(p.qty);
        this.witnessOk(p.witness, me.id);
        const reason = this.reason(p.reason, "Say where it came from.");
        const lot = String(p.lot ?? "").trim(), expiry = String(p.expiry ?? "").trim();
        const ep = expiryProblem(expiry); if (ep) throw new Refused(ep);
        const probe = { id: "", itemId: p.itemId, locationId: p.locationId, lot, expiry: expiry || null };
        const dest = matchingLine(this.door.records("line"), probe, p.locationId);
        const id = nid(), destId = dest ? dest.id : nid();
        const msgs: Msg[] = [this.line({ itemId: p.itemId, kind: "in", qty: n, lineId: destId, witness: this.seen(p.witness, me.id), reason, place: String(place.name ?? ""), lot, expiry: expiry || null, names: this.names({ by: me.id, witness: this.seen(p.witness, me.id) }), ...this.witnessed(p.witnessPw, me) }, me.id, id)];   // B255, B257, Q74
        if (!dest) msgs.push({ recordType: "line", recordId: destId, op: "create", data: { itemId: p.itemId, locationId: p.locationId, qty: 0, required: null, lot, expiry: expiry || null }, by: me.id });
        msgs.push(this.add(destId, n, id, me.id));
        return msgs;
      }, async () => { if (mayApprove(me)) await this.ownPin(me, p.myPin); await this.witnessSigns(p.witness, p.witnessPw, me); });   // B125, Q74
      return saved[0].recordId;
    });
  }

  move(actor: StoredRecord, p: { itemId: string; lineId: string; toLocationId: string; qty: unknown; witness: string; myPin?: string; witnessPw?: string }) {
    return this.one(async () => {
      let me!: StoredRecord;
      const saved = await this.checked(nid => {
        me = this.booker(actor);
        this.drug(p.itemId);
        const from = this.stockLine(p.lineId, p.itemId);
        if (from.locationId === p.toLocationId) throw new Refused("Pick a different place to move to.");
        const place = this.door.get("location", p.toLocationId); if (!place || place.state !== "Active") throw new Refused("Pick a place that is in use.");
        const n = this.amount(p.qty, Number(from.qty));
        this.witnessOk(p.witness, me.id);
        const dest = matchingLine(this.door.records("line"), from as any, p.toLocationId);
        const id = nid(), destId = dest ? dest.id : nid();
        const msgs: Msg[] = [this.line({ itemId: p.itemId, kind: "moved", qty: n, fromLineId: p.lineId, toLineId: destId, witness: this.seen(p.witness, me.id),
          reason: `${String(this.door.get("location", String(from.locationId))?.name)} → ${String(place.name)}`, ...this.where(from), toPlace: String(place.name ?? ""), names: this.names({ by: me.id, witness: this.seen(p.witness, me.id) }), ...this.witnessed(p.witnessPw, me) }, me.id, id)];   // B255, B257, Q74
        msgs.push(this.take(p.lineId, n, id, me.id));
        if (!dest) msgs.push({ recordType: "line", recordId: destId, op: "create", data: { itemId: p.itemId, locationId: p.toLocationId, qty: 0, required: null, lot: from.lot ?? "", expiry: from.expiry ?? null }, by: me.id });
        msgs.push(this.add(destId, n, id, me.id));
        // Q24 = C, as for any move: an emptied line with no required amount is archived
        if (n === Number(from.qty) && (from.required === null || from.required === undefined)) msgs.push({ recordType: "line", recordId: p.lineId, op: "archive", data: {}, by: me.id });
        return msgs;
      }, async () => { if (mayApprove(me)) await this.ownPin(me, p.myPin); await this.witnessSigns(p.witness, p.witnessPw, me); });   // B125, Q74
      return saved[0].recordId;
    });
  }

  /** F12.8: a doctor adds a correction line naming the original, with a witness and a reason; nothing is edited; the balance can't go below 0. */
  correct(actor: StoredRecord, p: { refId: string; change: unknown; witness: string; reason: string; myPin?: string; witnessPw?: string }) {
    return this.one(async () => {
      let me!: StoredRecord;
      const saved = await this.checked(nid => {
        me = this.doctor(actor);
        const ref = this.door.get("cdline", p.refId) as unknown as CdLine | undefined;
        if (!ref) throw new Refused("That register line isn't there.");
        this.stillControlled(ref.itemId);
        const row = this.plainLedger(ref.itemId).find(r => r.line.id === ref.id)!;
        if (!row.counts) throw new Refused("Only a booked line can be corrected.");
        if (ref.kind === "moved") throw new Refused("A move doesn't change the balance. Correct the line that does.");
        const s = String(p.change ?? "").trim().replace("−", "-");
        const n = /^[+-]?\d+$/.test(s) ? parseInt(s, 10) : NaN;
        if (!Number.isInteger(n) || n === 0) throw new Refused("Type a whole number other than 0, like 1 or -1.");
        if (this.balance(ref.itemId) + n < 0) throw new Refused("That would take the balance below 0.");
        this.witnessOk(p.witness, me.id);
        const reason = this.reason(p.reason, "Say what was wrong.");
        const stockId = ref.lineId ? String(ref.lineId) : this.placesOf(ref.itemId)[0]?.id;
        const stock = stockId ? this.door.get("line", stockId) : undefined;
        if (!stock || stock.state !== "Active") throw new Refused("The stock line this line booked is gone. Bring it back first.");
        if (Number(stock.qty) + n < 0) throw new Refused(`That would take ${String(this.door.get("location", String(stock.locationId))?.name)} below 0.`);
        const id = nid();
        return [this.line({ itemId: ref.itemId, kind: "correction", qty: n, lineId: stock.id, ref: ref.id, witness: this.seen(p.witness, me.id), reason, doctor: me.id, how: "self", ...this.where(stock), names: this.names({ by: me.id, witness: this.seen(p.witness, me.id), doctor: me.id }), ...this.witnessed(p.witnessPw, me) }, me.id, id),
          { recordType: "line", recordId: stock.id, op: "delta", data: { field: "qty", by: n, cdline: id }, by: me.id }];
      }, async () => { await this.ownPin(me, p.myPin); await this.witnessSigns(p.witness, p.witnessPw, me); });   // B125, Q74
      return saved[0].recordId;
    });
  }

  /**
   * B506 (Q125 = B, 11 Dec 2026): a doctor deletes a controlled drug in one step. What is on the shelves is taken out in the
   * register first ("Item deleted: <reason>"), then the drug and its places leave the lists, all in one save.
   */
  deleteDrug(actor: StoredRecord, itemId: string, p: { reason?: string; myPin?: string }) {
    return this.one(async () => {
      let me!: StoredRecord;
      await this.checked(nid => {
        me = this.doctor(actor);
        this.drug(itemId);
        const item = this.door.get("item", itemId)!;
        if (item.state !== "Active") return [];
        if (waiting(this.ledger(itemId)).some(r => r.status === "pending" || r.status === "queried" || r.status === "emergency")) throw new Refused("A line of this drug is still waiting for a doctor (Controlled drugs). Answer it first.");
        const lines = this.placesOf(itemId);
        if (lines.some(l => Number(l.qty) < 0) || this.balance(itemId) !== this.onShelves(itemId)) throw new Refused("The register and the shelves don't agree for this drug. Count it first, then delete it.");
        const why = this.reason(p.reason, "Say why it is deleted: the register keeps it.");   // asked also when nothing is left in stock
        const msgs: Msg[] = [];
        for (const l of lines) {
          const n = Number(l.qty);
          if (!n) continue;
          const id = nid();
          msgs.push(this.line({ itemId, kind: "out", qty: n, lineId: l.id, witness: null, reason: `Item deleted: ${why}`, how: "self", doctor: me.id, ...this.where(l), names: this.names({ by: me.id, doctor: me.id }) }, me.id, id), this.take(l.id, n, id, me.id));
        }
        for (const l of lines) msgs.push({ recordType: "line", recordId: l.id, op: "archive", data: {}, by: me.id });
        msgs.push({ recordType: "item", recordId: itemId, op: "archive", data: {}, by: me.id });
        return msgs;
      }, () => this.ownPin(me, p.myPin));
    });
  }
  /**
   * A drug with stock on the shelves but no register lines yet (data from before F12): a doctor opens the register at what is
   * there now, with a witness. Only while the drug has no register line at all; after that, only corrections.
   */
  openRegister(actor: StoredRecord, itemId: string, witness: string, myPin?: string, witnessPw?: string) {
    return this.one(async () => {
      let me!: StoredRecord;
      await this.checked(nid => {
        me = this.doctor(actor);
        this.drug(itemId);
        if (this.plainLedger(itemId).length) throw new Refused("This drug's register is already open. Use a correction line.");
        this.witnessOk(witness, me.id);
        const n = this.onShelves(itemId);
        return [this.line({ itemId, kind: "opening", qty: n, witness: this.seen(witness, me.id), reason: "Opening balance: what the Store and bags held", doctor: me.id, how: "self", ...this.heldWhere(itemId), names: this.names({ by: me.id, doctor: me.id }), ...this.witnessed(witnessPw, me) }, me.id, nid())];
      }, async () => { await this.ownPin(me, myPin); await this.witnessSigns(witness, witnessPw, me); });   // B125, Q74
    });
  }
  /** B257: an opening line names every place that held the drug then (“Store 10; Bag 1 2”). */
  private heldWhere(itemId: string): Record<string, unknown> {
    const by = new Map<string, number>();
    for (const l of this.placesOf(itemId)) { const n = String(this.door.get("location", String(l.locationId))?.name ?? ""); by.set(n, (by.get(n) ?? 0) + Number(l.qty)); }
    return { place: [...by].filter(([, q]) => q > 0).map(([n, q]) => `${n} ${q}`).join("; ") };
  }

  // ---- Head Doctors and the Controlled drug tick (F12.14, F12.15) ----
  /** Management names the Head Doctor (exactly one: naming someone takes it from whoever had it), or takes it away. Management can do nothing else around controlled drugs. */
  /** B179 (Q64 = A): the Head Doctor named by Management who may still approve (the one a handover needs), or undefined. */
  namedHead(): StoredRecord | undefined { return headDoctors(this.door.records("person").filter(p => p.headDoctor === true)).find(p => p.headDoctor === true); }
  /** B179 (Q64 = A): Head Doctor changes made by Management without a handover (the Head was archived, no longer a doctor or off
   *  the list): every doctor is told. Newest first. */
  headNotices() { return this.door.records("event").filter(e => e.what === "Head Doctor named without handover").sort((a, b) => Number(b.createdAt) - Number(a.createdAt)); }
  /**
   * Management names (or un-names) the Head Doctor. B179 (Q64 = A): changing the Head Doctor is a handover: it needs the CURRENT
   * Head Doctor's PIN (`headPin`; her own `myPin` when she does it herself). If the named Head is archived, no longer a doctor or
   * off the doctors' list, Management names the next one without it, and every doctor is told (an event).
   */
  setHead(actor: StoredRecord, personId: string, on: boolean, myPin?: string, headPin?: string) {
    return this.one(async () => {
      const at = this.door.now();
      let me!: StoredRecord, cur: StoredRecord | undefined, handover = false;
      await this.checked(() => {   // B248: worked out again after the PIN checks
        me = this.worker(actor);
        if (!can(me.level, "changeLevels")) throw new Refused("Only Management names Head Doctors.");
        const t = this.person(personId); if (!t || t.state !== "Active") throw new Refused("Pick someone from the people list.");
        if (on && !mayApprove(t)) throw new Refused(`Only a doctor on the doctors' list can be Head Doctor. ${String(t.name)} isn't one.`);
        if ((t.headDoctor === true) === on) return [];
        cur = this.namedHead();
        handover = !!cur && (on ? cur.id !== personId : cur.id === personId);
        const lost = this.door.records("person").some(p => p.headDoctor === true && p.id !== personId && !mayApprove(p));
        // B191 (hostile round 4): someone else was Head Doctor before (named once, now archived, lowered or off the list): the mark
        // moves without her PIN, so every doctor is told, however many doctors there are now
        const before = this.door.records("person").some(p => p.id !== personId && (p.headDoctor === true || (p.headAt !== undefined && p.headAt !== null)));
        // B179: a handover is saved in the Head Doctor's name (she proved it with her PIN): the rules on every computer check that
        const by = handover ? cur!.id : me.id;
        const others = on ? this.door.records("person").filter(p => p.id !== personId && p.headDoctor === true) : [];
        return [...others.map(p => ({ recordType: "person", recordId: p.id, op: "set" as const, data: { headDoctor: false }, by })),
          { recordType: "person", recordId: personId, op: "set" as const, data: on ? { headDoctor: true, headAt: at } : { headDoctor: false }, by },   // B97: named at
          ...(on && !handover && (lost || before || (!cur && this.doctors().length > 1)) ? [{ recordType: "event", op: "create" as const, data: { what: "Head Doctor named without handover", personId, ...(lost || before ? { reason: "the Head Doctor before can't approve any more" } : {}) }, by: me.id }] : [])];
      }, async () => {
        if (mayApprove(me)) await this.ownPin(me, myPin);   // B125: a doctor at Manage level naming the Head Doctor types their PIN
        if (handover && cur!.id !== me.id) {
          if (!headPin) throw new Refused(`Changing the Head Doctor is a handover: ${String(cur!.name)} (Head Doctor now) types their PIN.`);
          await this.pinTry(cur!.id, headPin, me);
        }
      });
    });
  }
  /**
   * B215 (hostile round 4): other active items that may be the same drug as this one: the same name written another way
   * (“Morphine 10mg/ml” and “Morphine 10 mg/ml”, lookalike letters too: `how: "same"`) or the same drug words with another
   * strength or form (“Morphine 10mg/1ml”, “Morphine sulfate 5 mg”: `how: "near"`). Ordinary ones only, and not one the Head
   * Doctor already answered “not the same drug” for (its `notSameDrug` lists this item). Same first, then by name.
   */
  /** B304: the active controlled drugs this ordinary item (stored or about to be made) waits for: the ones it is listed under. */
  private nearDrugsOf(it: { id: string; name?: unknown; state?: unknown; controlled?: unknown; notSameDrug?: unknown }): string[] {
    const items = this.door.records("item"), all = items.some(i => i.id === it.id) ? items : [...items, it as StoredRecord];
    return activeDrugs(items).filter(d => sameOrNearItemsOf(d, all).some(x => x.item.id === it.id)).map(d => d.id);
  }
  sameDrug(itemId: string): { item: StoredRecord; how: "same" | "near" }[] {
    // B261 (hostile round 5): the one shared rule in core (the same one the inventory freeze uses)
    const item = this.door.get("item", itemId);
    return item ? sameOrNearItemsOf(item, this.door.records("item")) as { item: StoredRecord; how: "same" | "near" }[] : [];
  }
  /**
   * Q80 (Danny, 1 Dec 2026): any doctor (on the doctors' list, medical code typed, Work level or above) ticks or unticks
   * "Controlled drug", after a confirm box (the screen), alone: her PIN, no witness and nobody's permission. A nurse asks a doctor
   * instead (`askControlled`); nothing changes until a doctor approves it (`answerControlled`).
   * B215 (hostile round 4): ticking it answers every item in `sameDrug` the screen sends an answer for (`p.sameDrug`: item id ->
   * "controlled", which marks that item controlled too, in the same save, with its own register opened at what its shelves hold
   * and the same witness; or "different", which records “not the same drug” on that item). Returns the ones still open (the
   * screen asks about them at once; `sameDrugOpen` keeps listing them, and `decideSameDrug` answers them later). Ticking asks for a witness and,
   * in the same save, puts what the shelves hold into the register (an opening line, or a correction if it had a register before).
   * Unticking asks for a reason; the register history stays, read-only.
   */
  setControlled(actor: StoredRecord, itemId: string, on: boolean, p: { reason?: string; myPin?: string; sameDrug?: Record<string, SameDrugAnswer>; /** Q80: no longer used (a doctor marks alone) */ witness?: string; witnessPw?: string } = {}) {
    return this.one(async () => {
      let me!: StoredRecord;
      await this.checked(nid => {   // B248: worked out again after the PIN check
        me = this.markDoctor(actor);
        return this.markBuild(me, itemId, on, p, nid);
      }, () => this.ownPin(me, p.myPin));   // B125
      return on ? this.sameDrug(itemId) : undefined;
    });
  }
  /**
   * B417 (Q83 = A, Danny 1 Dec 2026): any doctor (on the doctors' list) changes a controlled drug's name, unit or category, alone,
   * with her PIN. A nurse can't (no Edit on a controlled drug). The register keeps the earlier name (`earlierNames`). Returns false
   * when nothing changed.
   */
  editControlled(actor: StoredRecord, itemId: string, v: ItemEdit, myPin?: string) {
    return this.one(async () => {
      let me!: StoredRecord;
      const cs = await this.checked(() => {   // B248: worked out again after the PIN check
        me = this.doctor(actor);
        const it = this.door.get("item", itemId);
        if (!it || it.controlled !== true) throw new Refused("It isn't a controlled drug any more. Nothing was changed.");
        const data = itemEditData(this.door, itemId, v);
        return data ? [{ recordType: "item", recordId: itemId, op: "set", data, by: me.id }] : [];
      }, () => this.ownPin(me, myPin));
      return cs.length > 0;
    });
  }
  /** B417: the names a drug had before, oldest first, with who changed it and when (from its saved changes). */
  earlierNames(itemId: string): { name: string; at: number; by: string }[] {
    const no = new Set(this.door.refused().map(r => r.messageId));
    const sets = this.door.messages().filter(c => !no.has(c.messageId) && c.recordType === "item" && c.recordId === itemId && (c.op === "create" || c.op === "set") && typeof c.data.name === "string")
      .sort((a, b) => Number(a.at) - Number(b.at));
    const out: { name: string; at: number; by: string }[] = [];
    for (let i = 1; i < sets.length; i++) if (sets[i].data.name !== sets[i - 1].data.name) out.push({ name: String(sets[i - 1].data.name), at: Number(sets[i].at), by: String(this.person(sets[i].by)?.name ?? "") });
    return out;
  }
  /** Q80: who may mark a drug controlled or not: a doctor. A nurse is told to ask a doctor. */
  private markDoctor(actor: StoredRecord): StoredRecord {
    const p = this.worker(actor);
    if (!mayApprove(p) && p.profession === "Nurse" && !stockRefusal(p)) throw new Refused("Only a doctor marks a drug controlled or not controlled. Ask a doctor: “Ask a doctor” on the item's page.");
    return this.doctor(actor);
  }
  /** Q80: the save that marks (or unmarks) one item, made by doctor `me` (also when she approves a nurse's request). */
  private markBuild(me: StoredRecord, itemId: string, on: boolean, p: { reason?: string; sameDrug?: Record<string, SameDrugAnswer> }, nid: () => string): Msg[] {
    const it = this.door.get("item", itemId); if (!it || it.state !== "Active") throw new Refused("That item isn't there any more.");
    if ((it.controlled === true) === on) throw new Refused(on ? "It is already a controlled drug." : "It isn't a controlled drug.");
    if (!on) {
      // B36: nothing may be left half-open: a request or an emergency is decided first
      const open = this.plainLedger(itemId).filter(r => r.status === "pending" || r.status === "emergency" || r.status === "queried").length;
      if (open) throw new Refused(`${open} take-out${open === 1 ? "" : "s"} of ${String(it.name)} still wait${open === 1 ? "s" : ""} for a doctor. Decide ${open === 1 ? "it" : "them"} first.`);
      const reason = this.reason(p.reason, "Say why it is no longer a controlled drug.");
      return [{ recordType: "item", recordId: itemId, op: "set", data: { controlled: false, controlledNote: reason }, by: me.id }];
    }
    // B401 (final normal-use round 6): the register opens at what the shelves hold; a line below zero (two computers took the same
    // stock) can't open it. Said plainly, before anything else (the rules would refuse it as "a register line without a whole number").
    for (const id of [itemId, ...Object.entries(p.sameDrug ?? {}).filter(([, x]) => x === "controlled" || x === "strength").map(([k]) => k)]) { const why = this.belowZeroProblem(id); if (why) throw new Refused(why); }
    // B215: the same drug written another way is answered in the same save when the screen sends the answers; any left open
    // are returned (and listed for the doctors by `sameDrugOpen` until one answers them with `decideSameDrug`)
    const alike = this.sameDrug(itemId), answers = p.sameDrug ?? {};
    const msgs: Msg[] = [...this.markMsgs(it, itemId, me, nid, "controlled")];
    for (const a of alike) { this.answerFits(a, answers[a.item.id]); msgs.push(...this.answerMsgs(it, a.item, answers[a.item.id], me, nid)); }
    return msgs;
  }
  /** B401: an item with a line in use below zero can't be made a controlled drug until that place is counted: the words, or null. */
  belowZeroProblem(itemId: string): string | null {
    const it = this.door.get("item", itemId);
    const low = this.door.records("line").filter(l => l.itemId === itemId && l.state === "Active" && Number(l.qty) < 0);
    if (!it || !low.length) return null;
    const where = low.map(l => `${String(this.door.get("location", String(l.locationId))?.name ?? "a place")} (${Number(l.qty)})`);
    return `${String(it.name)} has a line below zero in ${where.join(" and ")}: count it first, then mark it controlled.`;
  }
  /** B215: the save that marks this item controlled, its register opened (or corrected) at what its shelves hold. Q80: by the
   *  doctor alone, no witness. */
  private markMsgs(drug: StoredRecord, id: string, me: StoredRecord, nid: () => string = newRecordId, how: "controlled" | "strength" = "controlled"): Msg[] {
    const shelves = this.onShelves(id), had = this.plainLedger(id), bal = balanceOf(had), first = id === drug.id;
    const names = this.names({ by: me.id, doctor: me.id }), where = this.heldWhere(id);   // B255, B257
    const out: Msg[] = [{ recordType: "item", recordId: id, op: "set", data: { controlled: true, controlledNote: first ? "" : sameDrugNote(how, String(drug.name)) }, by: me.id }];   // B343/B344: its own register, said plainly
    if (!had.length) out.push(this.line({ itemId: id, kind: "opening", qty: shelves, reason: "Made a controlled drug: what the Store and bags held", doctor: me.id, how: "self", ...where, names }, me.id, nid()));
    else if (shelves !== bal) out.push(this.line({ itemId: id, kind: "correction", qty: shelves - bal, reason: "Made a controlled drug again: the register set to what the Store and bags hold", doctor: me.id, how: "self", ref: null, ...where, names }, me.id, nid()));
    return out;
  }
  /** B215: the Head Doctor's answer for one item that looks like the same drug: “controlled” (a controlled drug too) or
   *  “different” (not the same drug: its `notSameDrug` names this drug). No answer: nothing. */
  private answerMsgs(drug: StoredRecord, other: StoredRecord, answer: unknown, me: StoredRecord, nid: () => string = newRecordId): Msg[] {
    if (answer === "controlled" || answer === "strength") return this.markMsgs(drug, other.id, me, nid, answer);   // B343/B344: its own register
    if (answer === "different") return [{ recordType: "item", recordId: other.id, op: "set", data: { notSameDrug: [...new Set([...(Array.isArray(other.notSameDrug) ? (other.notSameDrug as unknown[]).map(String) : []), drug.id])] }, by: me.id }];
    return [];
  }
  /** B344 (hostile round 8): “another strength” doesn't fit a name that is the same drug written another way (how “same”: the
   *  same strength). */
  private answerFits(a: { item: StoredRecord; how: string }, answer: unknown) {
    if (answer === "strength" && a.how === "same") throw new Refused(`${String(a.item.name)} is the same drug written another way (the same strength): answer “the same drug” or “a different drug”.`);
  }
  /** B215: every ordinary item that looks like a controlled drug and that the Head Doctor hasn't answered yet (shown to her and to
   *  Management until answered). */
  sameDrugOpen(): { drug: StoredRecord; item: StoredRecord; how: "same" | "near" }[] {
    return sameOrNearOpen(this.door.records("item")) as { drug: StoredRecord; item: StoredRecord; how: "same" | "near" }[];   // B261: the shared core rule
  }
  /** B215, Q80: a doctor answers one of them: “controlled” (its register opens at what its shelves hold; no witness) or
   *  “different”. With her PIN. (`_witness`, `_witnessPw`: the screen sent them before Q80; no longer used.) */
  decideSameDrug(actor: StoredRecord, itemId: string, drugId: string, answer: SameDrugAnswer, myPin?: string, _witness?: string, _witnessPw?: string) {
    const p = { myPin };
    return this.one(async () => {
      let me!: StoredRecord;
      await this.checked(nid => {   // B248
        me = this.markDoctor(actor);
        const drug = this.door.get("item", drugId); if (!drug || drug.controlled !== true || drug.state !== "Active") throw new Refused("That isn't a controlled drug.");
        const a = this.sameDrug(drugId).find(x => x.item.id === itemId); if (!a) throw new Refused("That has already been answered.");
        if (answer !== "controlled" && answer !== "strength" && answer !== "different") throw new Refused("Say: the same drug, another strength (both controlled, each with its own register), or a different drug.");
        this.answerFits(a, answer);   // B344
        return this.answerMsgs(drug, a.item, answer, me, nid);
      }, () => this.ownPin(me, p.myPin));   // B125
    });
  }

  // ---- Q80 (1 Dec 2026): a nurse asks a doctor to mark a drug controlled or not controlled ----
  /** The requests no doctor has answered yet, oldest first: only those whose item is still in use and not yet marked as asked. */
  markRequests(): { id: string; itemId: string; itemName: string; on: boolean; reason: string; by: string; byName: string; at: number }[] {
    const ev = this.door.records("event");
    const answered = new Set(ev.filter(e => e.what === MARK_ANSWERED).map(e => String(e.requestId)));
    return ev.filter(e => e.what === MARK_ASKED && !answered.has(e.id)).flatMap(e => {
      const it = this.door.get("item", String(e.itemId));
      if (!it || it.state !== "Active" || (it.controlled === true) === (e.on === true)) return [];
      return [{ id: e.id, itemId: it.id, itemName: String(it.name ?? ""), on: e.on === true, reason: String(e.reason ?? ""), by: String(e.createdBy), byName: String(this.person(String(e.createdBy))?.name ?? "someone"), at: Number(e.createdAt) }];
    }).sort((a, b) => a.at - b.at);
  }
  /** The open request about this item (one at a time), or undefined. */
  markRequestFor(itemId: string) { return this.markRequests().find(r => r.itemId === itemId); }
  /** Whether this person asks (a nurse at Work level or above) rather than marks (a doctor). */
  mayAskMark(id: string | null | undefined): boolean { const p = this.person(id); return !!p && p.state === "Active" && p.profession === "Nurse" && !mayApprove(p) && can(p.level, "changeStock") && !stockRefusal(p); }
  /** A nurse asks the doctors to make a drug controlled (`on`) or not controlled (with a reason). Nothing changes until a doctor approves. */
  askControlled(actor: StoredRecord, itemId: string, on: boolean, reason?: string) {
    return this.one(async () => {
      const me = this.worker(actor);
      if (mayApprove(me)) throw new Refused("You're a doctor: mark it yourself (no request needed).");
      if (!this.mayAskMark(me.id)) throw new Refused("Only a nurse (Work level or above) asks a doctor to make a drug controlled or not controlled.");
      const it = this.door.get("item", itemId); if (!it || it.state !== "Active") throw new Refused("That item isn't there any more.");
      if ((it.controlled === true) === on) throw new Refused(on ? "It is already a controlled drug." : "It isn't a controlled drug.");
      if (this.markRequestFor(itemId)) throw new Refused(`A request about ${String(it.name)} already waits for a doctor.`);
      const why = on ? String(reason ?? "").trim() : this.reason(reason, "Say why it should no longer be a controlled drug.");
      if (why.length > 500) throw new Refused("Keep the reason short (500 letters at most).");
      const id = newRecordId();
      await this.kept.apply({ recordType: "event", recordId: id, op: "create", data: { what: MARK_ASKED, itemId, on, ...(why ? { reason: why } : {}) }, by: me.id });
      return id;
    });
  }
  /** A doctor answers a nurse's request with her PIN: approved (she marks the drug herself, in the same save: the register opens at
   *  what the Store and bags hold) or declined (nothing changes). Returns the same-drug items still open (approved, made controlled). */
  answerControlled(actor: StoredRecord, requestId: string, approve: boolean, p: { myPin?: string; reason?: string } = {}) {
    return this.one(async () => {
      let me!: StoredRecord; let on = false, itemId = "";
      await this.checked(nid => {   // B248
        me = this.markDoctor(actor);
        const r = this.markRequests().find(x => x.id === requestId);
        if (!r) throw new Refused("That request has already been answered (or the item changed meanwhile).");
        on = r.on; itemId = r.itemId;
        const note = String(p.reason ?? "").trim();
        if (note.length > 500) throw new Refused("Keep the reason short (500 letters at most).");
        const answer: Msg = { recordType: "event", recordId: nid(), op: "create", data: { what: MARK_ANSWERED, requestId, itemId: r.itemId, answer: approve ? "approved" : "declined", ...(note ? { note } : {}) }, by: me.id };
        if (!approve) return [answer];
        return [...this.markBuild(me, r.itemId, r.on, { reason: r.on ? undefined : (note || r.reason) }, nid), answer];
      }, () => this.ownPin(me, p.myPin));   // B125
      return approve && on ? this.sameDrug(itemId) : undefined;
    });
  }

  // ---- import rows waiting for the Head Doctor (F13.6, Head Doctor page part 6 = A) ----
  /** B339 (hostile round 8): a waiting row decided already (here or on another computer): who confirmed it, and on which
   *  computer, in plain words. */
  decidedWhere(waitId: string): string {
    const e = [...this.door.log()].reverse().find(x => x.recordType === "importwait" && x.recordId === waitId && x.op === "archive");
    if (!e) return "That row has already been decided.";
    const who = String(this.door.get("person", String(e.by))?.name ?? "someone");
    let where = "another computer";
    if ((e.device ?? "") === (this.door.device() ?? "")) where = "this computer";
    else if (e.device) where = this.door.computerName(e.device);   // B381 (final normal-use round 4): one person's computers told apart
    return `This row was already confirmed on ${where} (by ${who}). Nothing was changed.`;
  }
  waitingImports() { return this.door.records("importwait").filter(w => w.state === "Active").sort((a, b) => Number(a.createdAt) - Number(b.createdAt)); }
  /**
   * B354/B355 (30 Nov 2026): the controlled drug a waiting row belongs to, worked out as confirmImport does it:
   * - how "same": the row's name is the same drug as a controlled drug (sameDrugKey: spacing, units and capitals don't count;
   *   strengths and decimal points do): confirming it puts its stock into THAT drug's register (one drug, one register);
   * - how "near": only close to one (another strength, a salt word): the Head Doctor answers as on the same-drug panel
   *   (core waitAnswers: the same drug, another strength, a different drug); nothing makes its own register quietly;
   * - null: no controlled drug is like it (a new name: "Controlled drug" opens a new register, or "Not a controlled drug").
   */
  waitDrug(waitId: string): { drug: StoredRecord; how: "same" | "near" } | null {
    const w = this.door.get("importwait", waitId); if (!w) return null;
    const r = this.waitTarget(w); return r.drug ? { drug: r.drug, how: r.how! } : null;
  }
  private waitTarget(w: StoredRecord): { item?: StoredRecord; drug?: StoredRecord; how?: "same" | "near"; byId?: boolean } {
    const items = this.door.records("item");
    const named = w.itemId ? this.door.get("item", String(w.itemId)) : undefined;
    if (named?.controlled === true) return { item: named, drug: named, how: "same", byId: true };
    // B133: a name only near a controlled drug joins no ordinary item by name; one named by the list (itemId) stays that item
    const ordinary = named ?? (w.near ? undefined : items.find(i => i.state === "Active" && i.controlled !== true && nameKey(String(i.name)) === nameKey(String(w.item))));
    const not = new Set(Array.isArray(ordinary?.notSameDrug) ? (ordinary!.notSameDrug as unknown[]).map(String) : []);
    const k = sameDrugKey(String(w.item ?? ""));
    const same = (i: StoredRecord) => i.controlled === true && !not.has(i.id) && sameDrugKey(String(i.name)) === k;
    // B354: the same drug, already controlled (an active one first; an archived one is brought back, B135)
    const twin = k ? (items.find(i => same(i) && i.state === "Active") ?? items.find(i => same(i))) : undefined;
    // B161/B355: a row the list flagged as only close to a controlled drug (lookalike letters from another alphabet, say) never joins
    // by name: the Head Doctor says which it is, as for a close name
    if (twin) return w.near ? { item: ordinary, drug: twin, how: "near" } : { item: twin, drug: twin, how: "same" };
    const alike = sameOrNearDrugOf({ id: ordinary?.id ?? "", name: String(w.item ?? ""), controlled: false, state: "Active", notSameDrug: ordinary?.notSameDrug }, items);
    return alike ? { item: ordinary, drug: alike.drug as StoredRecord, how: alike.how } : { item: ordinary };
  }
  /**
   * The Head Doctor decides a waiting import row: a controlled drug (with a witness: the stock comes in through the register,
   * opening it if needed) or not one (it loads as ordinary stock). Either way the row is then done.
   * B354: a row of a drug that is already controlled (the same drug written the same or another way, a second lot, the same drug
   * in another place) goes into that drug's register, never a second one. B355: a row whose name is only close to a controlled
   * drug is answered with `answer` "controlled" (the same drug: into that drug's register), "strength" (a controlled drug, its own
   * register) or "different" (ordinary stock); `true` alone is refused for it, and `false` means "different".
   */
  confirmImport(actor: StoredRecord, waitId: string, answer: boolean | SameDrugAnswer, witness?: string, myPin?: string, witnessPw?: string) {
    const controlled = answer !== false && answer !== "different";
    return this.one(async () => {
      let me!: StoredRecord;
      await this.checked(nid => {   // B248: worked out again after the PIN check
        me = this.doctor(actor);   // Q80: any doctor decides a waiting import row
        const w = this.door.get("importwait", waitId); if (!w || w.state !== "Active") throw new Refused(w ? this.decidedWhere(waitId) : "That row has already been decided.");
        const place = this.door.get("location", String(w.locationId)); if (!place || place.state !== "Active") throw new Refused("Its place isn't in use any more. Restore it first.");
        if (answer !== true && answer !== false && answer !== "controlled" && answer !== "strength" && answer !== "different") throw new Refused("Say: a controlled drug, or not a controlled drug.");
        const tgt = this.waitTarget(w);
        const near = tgt.how === "near" ? tgt.drug! : undefined;
        // B355: a name only close to a controlled drug is never made its own register without the Head Doctor saying which it is
        if (near && answer === true) throw new Refused(`${String(w.item)} has a name close to the controlled drug ${String(near.name)}. Say which it is: the same drug (into the register of ${String(near.name)}), another strength (its own register), or a different drug (ordinary stock).`);
        if (!near && answer === "strength") throw new Refused(`${String(w.item)} isn't close to another controlled drug: confirm it as a controlled drug, or as not a controlled drug.`);
        if (near && answer === "strength" && sameDrugKey(String(w.item ?? "")) === sameDrugKey(String(near.name))) throw new Refused(`${String(w.item)} is written as the same strength as ${String(near.name)}: answer “the same drug” or “a different drug”.`);   // as B344
        // B135: a row marked as a controlled drug can only be confirmed as one (B355: unless its name is only close to one: then the
        // Head Doctor may answer "a different drug")
        if (!controlled && w.why === "controlled" && !near) throw new Refused("This row was marked as a controlled drug: it can only be confirmed as one.");
        if (!controlled && tgt.how === "same") {
          if (tgt.byId) throw new Refused(`${String(tgt.drug!.name)} is a controlled drug: its stock comes in through the register.`);
          // B304 (hostile round 7): a row named like a controlled drug (the same drug written the same or another way) is never
          // made into an ordinary twin of it: the store's own plain refusal, before the rules
          throw new Refused(`${String(w.item)} is the controlled drug ${String(tgt.drug!.name)}: its stock comes in through the register. Confirm the row as a controlled drug, or correct its name in the stock list.`);
        }
        // B133: names compared with the decimal point kept (nameKey: "1.0" is never "10"). B354: the same drug already controlled is
        // that drug. B355: "the same drug" for a close name is the drug it is close to; "another strength" is the row's own item
        const strength = near && answer === "strength" ? near : undefined;
        let item = near && answer === "controlled" ? near : tgt.how === "same" ? tgt.drug : tgt.item;
        // B135: an archived controlled drug is used again (restored in the same save), never made twice
        let restore = false;
        if (item && item.state !== "Active") { if (item.controlled === true && controlled) restore = true; else throw new Refused(`${String(item.name)} is archived: restore it first.`); }
        if (controlled) this.witnessOk(witness, me.id);
        const qty = Number(w.qty) || 0;
        const msgs: Msg[] = [];
        // B354: a new controlled drug gets the id of its same-drug key, so two computers confirming rows of it while apart make one
        const key = sameDrugKey(String(w.item ?? "")), keyId = key ? cdItemId(key) : "";
        const itemId = item ? item.id : controlled && keyId && !this.door.get("item", keyId) ? keyId : nid();
        // B304 (hostile round 7): confirming a row as "not a controlled drug" is the Head Doctor's answer "not the same drug" for
        // every controlled drug its name is near (as decideSameDrug writes it): the item carries it (Head only, allowed when it is
        // made), so its stock isn't frozen while she decides exactly that question
        const notSame = controlled ? [] : this.nearDrugsOf(item ?? { id: itemId, name: String(w.item ?? ""), state: "Active", controlled: false });
        if (!item) msgs.push({ recordType: "item", recordId: itemId, op: "create", data: { itemNo: nextNumber("I", this.door.records("item"), "itemNo", 4), name: String(w.item), categoryId: null, unit: String(w.unit ?? ""), controlled, ...(strength ? { controlledNote: sameDrugNote("strength", String(strength.name)) } : {}), ...(notSame.length ? { notSameDrug: notSame } : {}) }, by: me.id });
        else if (controlled && item.controlled !== true) msgs.push({ recordType: "item", recordId: itemId, op: "set", data: { controlled: true, controlledNote: strength ? sameDrugNote("strength", String(strength.name)) : "" }, by: me.id });
        else if (notSame.length) msgs.push({ recordType: "item", recordId: itemId, op: "set", data: { notSameDrug: [...new Set([...(Array.isArray(item.notSameDrug) ? (item.notSameDrug as unknown[]).map(String) : []), ...notSame])] }, by: me.id });
        const probe = { id: "", itemId, locationId: place.id, lot: String(w.lot ?? ""), expiry: (w.expiry as string) ?? null };
        const dest = item ? matchingLine(this.door.records("line"), probe, place.id) : undefined;
        const destId = dest ? dest.id : nid();
        // B358 (30 Nov 2026): confirming a row counts and witnesses only that row. An ordinary item that becomes a controlled drug
        // with it would bring its other lines (ordinary stock in other places, nobody counted them for the register) into the
        // register unseen: refused; the Head Doctor marks the item controlled on its page first (the box there shows what all
        // shelves hold, counted with a witness), then this row joins that register.
        if (controlled && item && item.controlled !== true) {
          const other = this.door.records("line").filter(l => l.itemId === item!.id && l.state === "Active" && l.id !== dest?.id && Number(l.qty) > 0);
          if (other.length) {
            const at = other.map(l => `${String(this.door.get("location", String(l.locationId))?.name ?? "a place")} ${Number(l.qty)}`).join(", ");
            throw new Refused(`${String(item.name)} also has ordinary stock that wasn't counted for the register (${at}). Confirming this row would put it into the register unseen. Open ${String(item.name)} under Items and tick “Controlled drug” there first (its register opens at what all its shelves hold, with a witness); then confirm this row.`);
          }
        }
        // B304: a new ordinary item's first line is made with its amount (a new item with its stock, as a load makes it)
        const withQty = !controlled && !item;
        // B355: the note "close to a controlled drug: check which drug this is" is answered now; any other note travels on
        const note = near ? String(w.toCheck ?? "").split("; ").filter(x => x && x !== String(w.near)).join("; ") : String(w.toCheck ?? "");
        if (!dest) msgs.push({ recordType: "line", recordId: destId, op: "create", data: { itemId, locationId: place.id, qty: withQty ? qty : 0, required: w.required ?? null, lot: String(w.lot ?? ""), expiry: w.expiry ?? null, ...(note ? { toCheck: note } : {}) }, by: me.id });   // B101: the guess travels to the line
        if (restore) msgs.unshift({ recordType: "item", recordId: itemId, op: "restore", data: {}, by: me.id });
        if (!controlled) { if (!withQty) msgs.push({ recordType: "line", recordId: destId, op: "delta", data: { field: "qty", by: qty, from: String(w.file ?? "") }, by: me.id }); }
        else {
          // B134 (Q52 = A): the imported amount of a controlled drug is a count: what is on that shelf now. The register is set to
          // what the Store and bags then hold: a new register opens at that number; one that is open gets a correction of the
          // difference (none if it already agrees). The shelf line is set to the counted number, naming the register line.
          const onLine = dest ? Number(dest.qty) || 0 : 0;
          const had = this.plainLedger(itemId), bal = balanceOf(had), after = this.onShelves(itemId) - onLine + qty;
          const where = `${String(w.file)} (${String(w.sheet)}, row ${String(w.row)})${item && String(item.name) !== String(w.item) ? `, listed as “${String(w.item)}”` : ""}`;
          let cdId: string | undefined = nid();
          if (!had.length) msgs.push(this.line({ itemId, kind: "opening", qty: after, witness: this.seen(witness ?? "", me.id), reason: `Opening balance: counted on the shelf at the import of ${where}`, doctor: me.id, how: "self", place: String(place.name ?? ""), lot: String(w.lot ?? ""), expiry: (w.expiry as string) ?? null, names: this.names({ by: me.id, doctor: me.id }), ...this.witnessed(witnessPw, me) }, me.id, cdId));
          else if (after !== bal) msgs.push(this.line({ itemId, kind: "correction", qty: after - bal, witness: this.seen(witness ?? "", me.id), reason: `Counted on the shelf at the import of ${where}: the register set to what the Store and bags hold`, doctor: me.id, how: "self", ref: null, place: String(place.name ?? ""), lot: String(w.lot ?? ""), expiry: (w.expiry as string) ?? null, names: this.names({ by: me.id, doctor: me.id }), ...this.witnessed(witnessPw, me) }, me.id, cdId));
          else cdId = had[had.length - 1]?.line.id;   // the register already agrees: the shelf line names its newest line
          if (qty !== onLine) msgs.push({ recordType: "line", recordId: destId, op: "delta", data: { field: "qty", by: qty - onLine, cdline: cdId, from: String(w.file ?? "") }, by: me.id });
        }
        if (dest && note) msgs.push({ recordType: "line", recordId: dest.id, op: "set", data: { toCheck: [dest.toCheck, note].filter(Boolean).join("; ") }, by: me.id });   // B135: the note travels
        msgs.push({ recordType: "importwait", recordId: waitId, op: "archive", data: { decided: controlled ? "controlled" : "ordinary" }, by: me.id });
        return msgs;
      }, async () => { await this.ownPin(me, myPin); if (controlled) await this.witnessSigns(witness, witnessPw, me); });   // B125, Q74
    });
  }

  // ---- B116 (Q51 = A): changes kept although the person had lost the right at that moment ----
  /** What Management and the Head Doctor are asked to look at (until one of them marks it checked), oldest first. */
  toCheckAfterLoss() { return this.door.toCheckAfterLoss().map(x => ({ ...x, name: String(this.person(x.by)?.name ?? x.by) })); }
  /** Someone at Manage level or the Head Doctor marks one of them checked. */
  markChecked(actor: StoredRecord, key: string) {
    return this.one(async () => {
      const me = this.worker(actor);
      if (!can(me.level, "changeSettings") && !this.isHead(me.id)) throw new Refused("Only Management or the Head Doctor marks these as checked.");
      const x = this.door.toCheckAfterLoss().find(x => x.key === key);
      if (!x) throw new Refused("That has already been checked.");
      // B176: nobody checks their own kept work (nor work in a save they took part in)
      const inSave = new Set(this.door.messages().filter(m => x.messageIds.includes(m.messageId)).map(m => m.by));
      if (x.by === me.id || inSave.has(me.id)) throw new Refused("Nobody marks their own work as checked. Another Management person or the Head Doctor does.");
      await this.kept.apply({ recordType: "check", recordId: "chk-" + key, op: "create", data: { save: key }, by: me.id });
    });
  }

  // ---- the doctors' list (F12.6, F12.7, Q16 = B) ----
  /** Only a doctor gives the right, never to themselves. While nobody has it, a Manage-level person sets the first doctor, once. */
  grant(actor: StoredRecord, personId: string) {
    return this.one(async () => {
      const me = this.worker(actor);
      const t = this.person(personId); if (!t || t.state !== "Active") throw new Refused("Pick someone from the people list.");
      if (mayApprove(t)) throw new Refused(`${String(t.name)} already has the right.`);
      const first = this.doctors().length === 0;
      if (first) { if (!can(me.level, "changeLevels")) throw new Refused("The first doctor is set by Management, once."); if (personId === me.id) throw new Refused("Nobody can give the right to themselves. Another Management person names the first doctor."); }   // B94
      else {
        if (!mayApprove(me)) throw new Refused("Only a doctor can give this right. Manage level can't change the list.");
        if (personId === me.id) throw new Refused("Nobody can give the right to themselves.");
      }
      if (!isDoctorByProfession(t)) throw new Refused(`Only a doctor with a medical code can be on this list. ${String(t.name)} ${t.profession === "Doctor" ? "hasn't typed their medical code yet" : "isn't entered as a doctor"}.`);
      // B347 (hostile round 8, guide finding 1): the only doctor is Head Doctor without a mark (headDoctors: the only one). Giving a
      // second doctor the right would leave nobody Head, so in the same save she is marked Head Doctor (first), and stays Head.
      const imp = first ? [] : this.heads();
      const ends = imp.length === 1 && imp[0].headDoctor !== true && imp[0].id === me.id ? imp[0] : undefined;
      // the rules accept her own Head mark today only from Management (incoming.ts: only Management names the Head Doctor); for a
      // Work-level only doctor the rules need the B347 rule (SELF_HEAD_RULE). Until then the grant is saved as before and the
      // screen is told that the automatic Head Doctor ends (headEnds), so Management can name her.
      const keep = ends && (can(me.level, "changeLevels") || SELF_HEAD_RULE) ? ends : undefined;
      await this.save([...(keep ? [{ recordType: "person", recordId: keep.id, op: "set" as const, data: { headDoctor: true, headAt: this.door.now() }, by: me.id }] : []),
        { recordType: "person", recordId: personId, op: "set" as const, data: { cdRight: true }, by: me.id }]);
      return { staysHead: keep ? String(keep.name) : null, headEnds: ends && !keep ? String(ends.name) : null };
    });
  }
  /**
   * A doctor removes someone's right (themselves included); logged and shown to every doctor; the last doctor can't be removed.
   * B260 (hostile round 5): removing the right of the Head Doctor takes the Head mark with it, so it is a handover (as setHead,
   * B179): it needs the Head Doctor's PIN (`headPin`) and the remover's own PIN (`myPin`), and is saved in the Head Doctor's
   * name (she proved it), with an event naming who removed it. The Head Doctor removing her own right hands the mark over first.
   */
  revoke(actor: StoredRecord, personId: string, myPin?: string, headPin?: string) {
    return this.one(async () => {
      let me!: StoredRecord, head = false;
      await this.checked(() => {   // B248
        me = this.doctor(actor);
        const t = this.person(personId); if (!t || !mayApprove(t)) throw new Refused("That person doesn't have the right.");
        if (this.doctors().length <= 1) throw new Refused(`${String(t.name)} is the only person who can approve controlled drugs. Give the right to someone else first.`);
        head = this.isHead(t.id) || t.headDoctor === true;
        // B444 (Q99 = B, Danny 8 Dec 2026): nobody removes the Head Doctor's right, not even with her PIN. Management names the next
        // Head Doctor first (Settings, with her PIN); then she is an ordinary doctor and her right can be removed.
        if (head) throw new Refused(t.id === me.id
          ? "You are the Head Doctor. Management names the next Head Doctor first (Settings › People and access, with your PIN); then you can remove your right."
          : `Nobody removes the Head Doctor's right. Management names the next Head Doctor first (Settings › People and access, with ${String(t.name)}'s PIN).`);
        if (!head) return [{ recordType: "person", recordId: personId, op: "set", data: { cdRight: false }, by: me.id }];
        if (t.id === me.id) throw new Refused("You are the Head Doctor. Hand the Head Doctor mark over first (Management names the next Head Doctor with your PIN), then remove your right.");
        return [{ recordType: "person", recordId: personId, op: "set", data: { cdRight: false, headDoctor: false }, by: t.id },   // B97
          { recordType: "event", op: "create", data: { what: "Head Doctor's right removed with the Head Doctor's PIN", personId, removedBy: me.id }, by: t.id }];
      }, async () => {
        if (!head) return;
        await this.ownPin(me, myPin);
        const t = this.person(personId)!;
        if (!headPin) throw new Refused(`Removing the Head Doctor's right is a handover: ${String(t.name)} (Head Doctor now) types their PIN.`);
        await this.pinTry(t.id, headPin, me);
      });
    });
  }
}

// Accounts until the server exists (Stage 5; Q22 = A), behind the store door.
// - The people list is ordinary records (synced). Passwords are this computer's own (door.local), never synced.
// - First start: the first Management person sets up the computer with their own account.
// - After that, a Manage-level person gives each person a one-time starting password; it must be changed at first sign-in.
// - DEMO people (R11) sign in with "demo" until someone gives them a password on this computer.
// Every rule is checked here, not only in the screens.
import { can, checkLevelChange, checkArchivePerson, checkDelete, makeCredential, verifyPassword, passwordProblem,
  oneTimePassword, normaliseOneTime, isLevel, type Credential, type Level, type StoredRecord, PROFESSIONS, medicalCodeProblem, mayApprove, nextNumber, emailProblem, normaliseEmail, isOffice, needsRehash,
  cleanPersonName, mixedAlphabetProblem, credentialUsable, oneTimeOver, ONE_TIME_HOURS, registerNamesPerson, demoNameProblem, numberTaken, type CdLine, type CdDecision, type Change } from "@md/core";
import { Door, DoorError } from "./door";

export const DEMO_PASSWORD = "demo";
export class Refused extends Error {}

/**
 * B270 (hostile round 5): every save from the stores goes through here. The door first checks it with the rules against everything
 * this computer holds (`mustKeep`), so a change this computer would refuse itself is never saved: the person gets the reason. If
 * a change from another computer lands while it is being stored and the rules then refuse it, that is said too (never "done").
 */
export function keeping(door: Door) {
  const after = (cs: Change[]): Change[] => {
    const ids = new Set(cs.map(c => c.messageId));
    const no = door.refused().filter(r => ids.has(r.messageId));
    if (no.length) throw new Refused(`Not saved: a change from another computer arrived at the same moment, and now this isn't allowed (${(no.find(r => !/^part of one save/.test(r.why)) ?? no[0]).why}). Nothing counts. Look at it again.`);
    return cs;
  };
  return {
    apply: async (p: Parameters<Door["apply"]>[0]): Promise<Change> => after([await door.apply(p, { mustKeep: true })])[0],
    applyAll: async (ps: Parameters<Door["applyAll"]>[0]): Promise<Change[]> => after(await door.applyAll(ps, { mustKeep: true })),
  };
}
/**
 * B277 (hostile round 6): a secret on this computer (a PIN, a password) is changed only AFTER its note is in the activity log.
 * `writes[0]` is the secret itself; the rest go with it (the count of wrong tries). If the secret can't be stored, `notDone` is
 * said (the note then says a change was tried, never a silent change); if a later one fails, `partly` is said (the secret WAS
 * changed: never "nothing was changed").
 */
export async function secretAfterNote(door: Door, writes: [string, unknown][], notDone: string, partly: string): Promise<void> {
  const [[key, value], ...rest] = writes;
  try { await door.setLocal(key, value); } catch { throw new Refused(notDone); }
  try { for (const [k, v] of rest) await door.setLocal(k, v); } catch { throw new Refused(partly); }
}
/** B283 (hostile round 6): when the create of this record reached this computer (the door remembers late arrivals), for the
 *  24-hour delete-for-good window. Looked up only when asked (the window is already over by the create's own date). */
export const createArrival = (door: Door, recordType: string, recordId: string) => (): number | null => {
  const c = door.messages().find(m => m.recordType === recordType && m.recordId === recordId && m.op === "create");
  return c ? door.arrivedAt(c.messageId) : null;
};
export type SignInResult = { ok: true; mustChange: boolean } | { ok: false; why: string };
export type PasswordState = "own" | "one-time" | "demo" | "none";

const credKey = (id: string) => "cred:" + id;
const triesKey = (id: string) => "pwtries:" + id;
/** B212: the latest time this computer saw while checking a one-time password (per person and password). */
const seenKey = (id: string) => "otseen:" + id;
/** B207: this computer was set up (kept on this computer only; a computer whose data was lost and refilled has none). */
const SET_UP_HERE = "setUpHere";
/** Security gate 3: after this many wrong passwords for one person, signing in as that person pauses on this computer for a
 *  while (the same numbers as the wrong-PIN pause, B46). One-time passwords and the DEMO password count too. */
export const PASSWORD_TRIES = 5, PASSWORD_LOCK_MS = 15 * 60 * 1000;
type Tries = { n: number; until: number; failedAt: number[] };
/** B56: names compared after tidying: one kind of space, one space at a time, each letter written one way, any capitals.
 *  B161: invisible characters (zero-width, right-to-left tricks) removed too. */
export const tidyName = (s: unknown) => cleanPersonName(s);
/** B296: a refusal's reason in plain words (without the door's "Refused:" and "Nothing was saved." around it). */
const plainWhy = (e: unknown) => String((e as Error)?.message ?? e).replace(/^Refused:\s*/, "").replace(/\s*Nothing was (saved|changed)\.?\s*$/, "").replace(/\.$/, "");
/** B181: what sign-in says when the stored check value is damaged. */
export const DAMAGED_PASSWORD = "This password can't be checked; ask Management for a one-time password.";
/** B175: "stay signed in" names the password check value it was made with: a new password (a one-time one from Management
 *  included) ends it. */
const credMark = (c: Credential | undefined) => c ? `${String(c.salt)}:${String(c.setAt)}` : "none";
/** B311: nothing typed (or only spaces). */
const isEmpty = (v: unknown) => v === undefined || v === null || String(v).trim() === "";
const sameName = (a: unknown, b: unknown) => tidyName(a).toLowerCase() === tidyName(b).toLowerCase();
/** B174: minutes a sign-in pause still has, never more than PASSWORD_LOCK_MS from now (a pause set while the clock was ahead
 *  can't last for days once the clock is put right). B212 (hostile round 4): a pause that looks longer than that (the clock was
 *  set back) is NOT over: it counts as a full pause from now (the next try writes that down, `boundPause`). */
export function pauseLeft(t: { until?: number } | undefined | null, now: number, lockMs = PASSWORD_LOCK_MS): number {
  const left = t && t.until ? Number(t.until) - now : 0;
  return left > 0 ? Math.ceil(Math.min(left, lockMs) / 60000) : 0;
}
/** B212: a pause that looks longer than `lockMs` (the clock went back) is written down as a full pause from now: it neither ends
 *  early nor lasts for days. */
export async function boundPause(door: Door, key: string, lockMs: number): Promise<void> {
  const t = door.local<{ until?: number }>(key), now = door.now();
  if (t && t.until && Number(t.until) - now > lockMs) await door.setLocal(key, { ...t, until: now + lockMs });
}
export type PersonInput = { name: string; job: string; level: Level; email?: string; office?: string; departmentId?: string | null };

export class Accounts {
  /** B270: saves checked against the rules first (see `keeping`). */
  private get kept() { return keeping(this.door); }
  constructor(private door: Door) {}

  people(all = false): StoredRecord[] {
    return this.door.records("person").filter(p => all || p.state === "Active").sort((a, b) => String(a.name).localeCompare(String(b.name)));
  }
  person(id: string | null | undefined): StoredRecord | undefined { return id ? this.door.get("person", id) : undefined; }
  private cred(id: string): Credential | undefined { return this.door.local<Credential>(credKey(id)); }

  passwordState(p: StoredRecord): PasswordState {
    const c = this.cred(p.id);
    if (c) return c.mustChange ? "one-time" : "own";
    return p.demo === true ? "demo" : "none";
  }

  /** No one can sign in on this computer yet: the first Management person must set it up.
   *  B207 (hostile round 4): only a computer that was never set up: once it was (it remembers that, and keeps the password check
   *  values of everyone who had one here, archived people too), losing everyone who can sign in here never brings set-up back:
   *  the sign-in screen shows instead (`nobodyCanSignIn`). A new computer joining keeps its own path (nothing set up here yet). */
  needsSetUp(): boolean {
    if (this.people().some(p => this.passwordState(p) !== "none")) return false;
    if (this.door.local(SET_UP_HERE) === true) return false;
    return !this.door.records("person").some(p => !!this.cred(p.id));
  }
  /** B207: this computer was set up, but nobody active has a password (or DEMO password) on it any more. The sign-in screen says so. */
  nobodyCanSignIn(): boolean { return !this.needsSetUp() && !this.people().some(p => this.passwordState(p) !== "none"); }
  /** B221 (hostile round 4): this person's staff number was given on another computer too, to someone made earlier (two computers
   *  offline). Both are kept; the screen offers a new number (`newStaffNo`). The same answer on every computer. */
  staffNoTaken(personId: string): boolean { return numberTaken(this.door.records("person"), "staffNo", personId); }

  /** Gate 3: is signing in as this person paused on this computer (too many wrong passwords)? Minutes left, or 0. */
  signInLocked(personId: string): number {
    return pauseLeft(this.door.local<Tries>(triesKey(personId)), this.door.now());
  }
  /** B167: wrong passwords typed for this person on this computer since the last right one (shown to the person). */
  signInTries(personId: string): number { const t = this.door.local<Tries>(triesKey(personId)); return t ? Number(t.n) || 0 : 0; }
  /** B167, gate 9: every wrong password typed for this person (on any computer, synced), newest first; never what was typed. */
  wrongPasswordAlerts(personId: string) { return this.door.records("event").filter(e => e.what === "wrong password" && e.personId === personId).sort((a, b) => Number(b.createdAt) - Number(a.createdAt)); }
  /** B174: Management lifts the sign-in pause for someone on this computer (recorded). */
  liftPause(actor: StoredRecord, targetId: string) { return this.one(() => this._liftPause(actor, targetId)); }
  private async _liftPause(actor: StoredRecord, targetId: string): Promise<void> {
    actor = this.current(actor);
    if (!can(actor.level, "managePeople")) throw new Refused("Only Manage level lifts a sign-in pause.");
    const t = this.person(targetId); if (!t) throw new Refused("Not found.");
    if (!this.door.local(triesKey(targetId))) return;
    await this.door.setLocal(triesKey(targetId), null);
    await this.log(actor, "sign-in pause lifted", targetId);
  }
  /** Gate 3, gate 9: the pauses after wrong passwords for this person (logged, synced, with the times of the failed tries),
   *  newest first: shown to the person so they know someone tried. */
  /** B360 (final round): each note carries `device`, the computer it was written on (from the log: the note's own line names it;
   *  the folded note has no such field), so Home says "on this computer" or "on <name>'s computer"; unknown: no `device`. */
  signInAlerts(personId: string) {
    const notes = this.door.records("event").filter(e => e.what === "sign-in paused" && e.personId === personId);
    if (!notes.length) return notes;
    const ids = new Set(notes.map(e => e.id)), dev = new Map<string, string>();
    for (const x of this.door.log()) if (x.recordType === "event" && x.op === "create" && ids.has(x.recordId) && typeof x.device === "string" && x.device) dev.set(x.recordId, x.device);
    return notes.map(e => dev.has(e.id) ? { ...e, device: dev.get(e.id)! } : e).sort((a, b) => Number(b.createdAt) - Number(a.createdAt));
  }

  /** B174: one sign-in try at a time, so tries made at the same moment are all counted and a try still running can never wipe a
   *  pause another one started. */
  private tries: Promise<unknown> = Promise.resolve();
  private oneTry<T>(fn: () => Promise<T>): Promise<T> { const p = this.tries.then(fn, fn); this.tries = p.catch(() => undefined); return p; }
  signIn(personId: string, password: string): Promise<SignInResult> { return this.oneTry(() => this._signIn(personId, password)); }
  private async _signIn(personId: string, password: string): Promise<SignInResult> {
    const p = this.person(personId);
    if (!p || p.state !== "Active") return { ok: false, why: "Pick your name from the list." };
    const name = String(p.name);
    await boundPause(this.door, triesKey(p.id), PASSWORD_LOCK_MS);   // B212
    const mins = this.signInLocked(p.id);
    if (mins) return { ok: false, why: `Too many wrong passwords for ${name}. Signing in as ${name} is paused on this computer for ${mins} more minute${mins === 1 ? "" : "s"}.` };
    // B311 (hostile round 7): an empty password box is not a guess: refused before any check, never counted as a wrong password
    if (isEmpty(password)) return { ok: false, why: "Type your password." };
    const c = this.cred(p.id);
    let right: boolean, why: string, mark = credMark(c);
    if (c) {
      if (!credentialUsable(c)) return { ok: false, why: DAMAGED_PASSWORD };   // B181
      if (await this.oneTimeRunOut(p.id, c)) return { ok: false, why: `That one-time password has run out (they work for ${ONE_TIME_HOURS} hours). Ask Management for a new one.` };   // B181, B212
      const typed = c.mustChange ? normaliseOneTime(password) : String(password ?? "");
      right = await verifyPassword(c, typed);
      why = c.mustChange ? "That one-time password is not right. Check it, or ask for a new one." : "Wrong password.";
      // B211 (hostile round 4): Management gave a new password while this one was being checked: the old one is dead; nothing is
      // written over the new one, and the try isn't counted
      if (credMark(this.cred(p.id)) !== credMark(c)) return { ok: false, why: "Your password on this computer was changed a moment ago. Sign in with the new one." };
      // gate 3: a check value made with fewer rounds is made again at today's count, on this computer only
      if (right && needsRehash(c)) {
        const again = await makeCredential(typed, { mustChange: c.mustChange, setBy: c.setBy, at: c.setAt });
        // B211: only over the very check value that was checked (never over a newer one given meanwhile)
        if (credMark(this.cred(p.id)) !== credMark(c)) return { ok: false, why: "Your password on this computer was changed a moment ago. Sign in with the new one." };
        await this.door.setLocal(credKey(p.id), again);
        mark = credMark(again);
      }
    } else if (p.demo === true) { right = password === DEMO_PASSWORD; why = "Wrong password. DEMO people use the password demo."; }
    else return { ok: false, why: "You have no password on this computer yet. Ask a Manage-level person for a one-time password." };
    if (right) {
      // B296 (hostile round 6): archived on another computer while the password was checked: a plain answer, never a thrown text
      const still = this.person(p.id);
      if (!still || still.state !== "Active") return { ok: false, why: `${name} was archived on another computer. Ask Management.` };
      if (this.door.local(triesKey(p.id))) await this.door.setLocal(triesKey(p.id), null);
      // B167, gate 9: who signed in, on which computer, when (never the password). B296: if the note can't be kept, not signed in
      try { await this.log(p, "signed in", p.id); }
      catch (e) {
        const now = this.person(p.id);
        if (!now || now.state !== "Active") return { ok: false, why: `${name} was archived on another computer. Ask Management.` };
        return { ok: false, why: `Not signed in: this computer couldn't record the sign-in (${plainWhy(e)}). Try again.` };
      }
      const after = this.person(p.id);   // the archive may have landed while the note was stored
      if (!after || after.state !== "Active") return { ok: false, why: `${name} was archived on another computer. Ask Management.` };
      // B211: Management gave a new password while the note was stored: the old one is dead
      if (c && credMark(this.cred(p.id)) !== mark) return { ok: false, why: "Your password on this computer was changed a moment ago. Sign in with the new one." };
      return { ok: true, mustChange: !!c?.mustChange };
    }
    return { ok: false, why: await this.wrongPassword(p) ?? why };
  }
  /** Q74 = A: a person confirms something with her own password on this computer (a witness signing a register line). Checked like a
   *  sign-in (the same pause, wrong tries counted and recorded the same way), but she isn't signed in and no "signed in" note is written. */
  checkPassword(personId: string, password: string): Promise<SignInResult> { return this.oneTry(() => this._checkPassword(personId, password)); }
  private async _checkPassword(personId: string, password: string): Promise<SignInResult> {
    const p = this.person(personId);
    if (!p || p.state !== "Active") return { ok: false, why: "Pick a person from the list." };
    const name = String(p.name);
    await boundPause(this.door, triesKey(p.id), PASSWORD_LOCK_MS);
    const mins = this.signInLocked(p.id);
    if (mins) return { ok: false, why: `Too many wrong passwords for ${name}. Signing in as ${name} is paused on this computer for ${mins} more minute${mins === 1 ? "" : "s"}.` };
    if (isEmpty(password)) return { ok: false, why: `${name}: type your password.` };
    const c = this.cred(p.id);
    let right: boolean;
    if (c) {
      if (!credentialUsable(c)) return { ok: false, why: DAMAGED_PASSWORD };
      if (await this.oneTimeRunOut(p.id, c)) return { ok: false, why: `${name}'s one-time password has run out. Ask Management for a new one.` };
      right = await verifyPassword(c, c.mustChange ? normaliseOneTime(password) : String(password ?? ""));
      if (credMark(this.cred(p.id)) !== credMark(c)) return { ok: false, why: `${name}'s password on this computer was changed a moment ago. Type the new one.` };
    } else if (p.demo === true) right = password === DEMO_PASSWORD;
    else return { ok: false, why: `${name} has no password on this computer yet.` };
    if (right) { if (this.door.local(triesKey(p.id))) await this.door.setLocal(triesKey(p.id), null); return { ok: true, mustChange: !!c?.mustChange }; }
    return { ok: false, why: await this.wrongPassword(p) ?? `That isn't ${name}'s password.` };
  }
  /** B212: has this one-time password run out? Remembers the latest time seen while checking it, so setting the clock back never
   *  makes it young again; one given while the clock was ahead has run out once the clock is right. */
  private async oneTimeRunOut(personId: string, c: Credential): Promise<boolean> {
    if (!c.mustChange) return false;
    const now = this.door.now(), mark = credMark(c);
    const st = this.door.local<{ mark: string; last: number }>(seenKey(personId));
    const last = st && st.mark === mark ? Math.max(Number(st.last) || 0, now) : now;
    if (!st || st.mark !== mark || Number(st.last) !== last) await this.door.setLocal(seenKey(personId), { mark, last });
    return oneTimeOver(c, now, last);
  }
  /** Gate 3: counts a wrong password; the fifth pauses signing in as this person for 15 minutes and tells them (gate 9: with the
   *  times of the failed tries; never what was typed). Returns the message for a pause, or null. */
  private async wrongPassword(p: StoredRecord): Promise<string | null> {
    const now = this.door.now(), name = String(p.name);
    const t = this.door.local<Tries>(triesKey(p.id));
    // B174: an active pause is never lowered or restarted; a run that ended (pause over) starts again from 1
    const active = !!t && !!t.until && pauseLeft(t, now) > 0, running = !!t && (!t.until || active);
    const failedAt = [...(running ? t!.failedAt ?? [] : []), now].slice(-PASSWORD_TRIES);
    const n = (running ? Number(t!.n) || 0 : 0) + 1;
    const pause = !active && n >= PASSWORD_TRIES;
    await this.door.setLocal(triesKey(p.id), { n, until: active ? t!.until : pause ? now + PASSWORD_LOCK_MS : 0, failedAt });
    // B167, gate 9: every wrong password is recorded (who was tried, which computer, when; never what was typed)
    await this.door.apply({ recordType: "event", op: "create", data: { what: "wrong password", personId: p.id, tries: n }, by: "system" });
    if (!pause) return null;
    await this.door.apply({ recordType: "event", op: "create", data: { what: "sign-in paused", personId: p.id, tries: n, failedAt }, by: "system" });
    return `Wrong password. After ${n} wrong tries, signing in as ${name} is paused on this computer for 15 minutes, and ${name} is told.`;
  }

  /**
   * B43: a person changes their own password only by proving who they are: their current password, or at first sign-in the
   * one-time password (or "demo" for a DEMO person without one). Archived and unknown people are refused. Logged, never the password.
   */
  private async _setOwnPassword(personId: string, current: string, password: string, repeat?: string): Promise<void> {
    const p = this.person(personId);
    if (!p || p.state !== "Active") throw new Refused("Pick your name from the list.");
    // B174: the same pause and the same count of wrong tries as signing in (one try at a time with sign-in)
    await this.oneTry(async () => {
      const name = String(p.name);
      await boundPause(this.door, triesKey(p.id), PASSWORD_LOCK_MS);   // B212
      const mins = this.signInLocked(p.id);
      if (mins) throw new Refused(`Too many wrong passwords for ${name}. Signing in as ${name} (and changing the password) is paused on this computer for ${mins} more minute${mins === 1 ? "" : "s"}. Nothing was changed.`);
      // B311 (hostile round 7): an empty "current password" box is not a guess: refused first, never counted
      if (isEmpty(current)) throw new Refused("Type your current password. Nothing was changed.");
      const c = this.cred(personId);
      if (c && !credentialUsable(c)) throw new Refused(DAMAGED_PASSWORD);   // B181
      // B213 (hostile round 4): nobody can prove anything for someone with no password here: refused at once, never counted
      if (!c && p.demo !== true) throw new Refused("You have no password on this computer yet. Ask a Manage-level person for a one-time password. Nothing was changed.");
      if (c && await this.oneTimeRunOut(p.id, c)) throw new Refused(`That one-time password has run out (they work for ${ONE_TIME_HOURS} hours). Ask Management for a new one.`);
      const proven = c ? await verifyPassword(c, c.mustChange ? normaliseOneTime(current) : String(current ?? ""))
        : p.demo === true && current === DEMO_PASSWORD;
      if (!proven) {
        const paused = await this.wrongPassword(p);
        throw new Refused(paused ?? (c?.mustChange ? "That one-time password is not right." : "Your current password is not right. Nothing was changed."));
      }
      const problem = passwordProblem(password, repeat);
      if (problem) throw new Refused(problem);
      const made = await makeCredential(password, { mustChange: false, setBy: personId, at: this.door.now() });
      // B277, B296 (hostile round 6): the note FIRST, then the password. If the note can't be kept (archived on another computer
      // meanwhile), the password is not changed and that is said plainly; once the password is stored, never "nothing was saved"
      try { await this.log(p, "own password chosen", personId); }
      catch (e) {
        const now = this.person(p.id);
        if (!now || now.state !== "Active") throw new Refused(`${name} was archived on another computer. The password was not changed.`);
        throw new Refused(`The password was not changed (${plainWhy(e)}).`);
      }
      const after = this.person(p.id);   // the archive may have landed while the note was stored
      if (!after || after.state !== "Active") throw new Refused(`${name} was archived on another computer. The password was not changed.`);
      await secretAfterNote(this.door, [[credKey(personId), made], ...(this.door.local(triesKey(p.id)) ? [[triesKey(p.id), null] as [string, unknown]] : [])],
        "The password was not changed: this computer couldn't store it. Your old password still works; the activity log says a change was tried. Try again.",
        "Your new password is stored (the activity log says so), but this computer couldn't clear its count of wrong passwords. Sign in with the new password.");
    });
  }
  /** Stores a new own password (checked first). Only after the person proved who they are, or at the first set-up. */
  private async storePassword(personId: string, password: string, repeat?: string): Promise<void> {
    const problem = passwordProblem(password, repeat);
    if (problem) throw new Refused(problem);
    const c = await makeCredential(password, { mustChange: false, setBy: personId, at: this.door.now() });
    await this.door.setLocal(credKey(personId), c);
  }

  /** Q22 = A: a Manage-level person gives `targetId` a one-time starting password, shown once. */
  private async _giveOneTime(actor: StoredRecord, targetId: string): Promise<string> {
    actor = this.current(actor);
    if (!can(actor.level, "managePeople")) throw new Refused("Only Manage level can give passwords.");
    const t = this.person(targetId);
    if (!t || t.state !== "Active") throw new Refused("That person is archived.");
    const code = oneTimePassword();
    const c = await makeCredential(normaliseOneTime(code), { mustChange: true, setBy: actor.id, at: this.door.now() });
    // B277 (hostile round 6): the note FIRST (who and when; never the password), then the password: never a replaced password
    // without its note. B174, B181: a new one-time password from Management lifts a sign-in pause on this computer (as resetPin
    // does for PINs).
    await this.log(actor, "one-time password given", targetId);
    await secretAfterNote(this.door, [[credKey(targetId), c]],
      `No one-time password was given: this computer couldn't store it. ${String(t.name)}'s password is unchanged; the activity log says one was tried. Try again.`, "");
    // the password is stored and must be shown: if the pause can't be lifted here, it still ends by itself (15 minutes at most)
    try { if (this.door.local(triesKey(targetId))) await this.door.setLocal(triesKey(targetId), null); } catch { /* see above */ }
    return code;
  }

  /** First start (Q22 = A): the first Management person, picked from the list or added, with their own password. */
  private async _setUp(o: { personId?: string; name?: string; job?: string; office?: string }, password: string, repeat?: string): Promise<StoredRecord> {
    if (!this.needsSetUp()) throw new Refused("This computer is already set up. Sign in instead.");
    const problem = passwordProblem(password, repeat);
    if (problem) throw new Refused(problem);
    let id = o.personId;
    if (id) {
      const p = this.person(id);
      if (!p || p.level !== "Manage" || p.state !== "Active") throw new Refused("Only an active Manage-level person can set up this computer.");   // B47
    } else {
      const name = tidyName(o.name);
      if (!name) throw new Refused("Type your name.");
      if (name.length > 80) throw new Refused("A name of at most 80 letters, please.");   // B128
      const mixed = mixedAlphabetProblem(name); if (mixed) throw new Refused(mixed);   // B161
      if (this.door.isReal()) { const demo = demoNameProblem(name); if (demo) throw new Refused(demo); }   // B216
      if (this.people().some(p => p.level === "Manage")) throw new Refused("Pick your name from the list of Manage-level people.");
      const ch = await this.kept.apply({ recordType: "person", op: "create", data: { name, job: String(o.job ?? "").trim(), level: "Manage", staffNo: nextNumber("S", this.door.records("person"), "staffNo", 3), office: isOffice(o.office) ? o.office : "Management" }, by: "setup" });
      id = ch.recordId;
      // B115: a new, empty computer has no Store yet (only the DEMO data had one); the first set-up makes it
      if (!this.door.records("location").some(l => l.kind === "store")) await this.kept.apply({ recordType: "location", op: "create", data: { name: "Store", kind: "store" }, by: id });
    }
    await this.storePassword(id, password);
    await this.door.setLocal(SET_UP_HERE, true);   // B207
    await this.log(this.person(id)!, "this computer set up", id);
    return this.person(id)!;
  }

  private async _addPerson(actor: StoredRecord, o: PersonInput): Promise<StoredRecord> {
    actor = this.current(actor);
    if (!can(actor.level, "managePeople")) throw new Refused("Only Manage level can add people.");
    const name = tidyName(o.name);   // B56: one space, one way of writing each letter
    if (!name) throw new Refused("Type a name.");
    if (!isLevel(o.level)) throw new Refused("A level is View, Work or Manage.");
    if (name.length > 80) throw new Refused("A name of at most 80 letters, please.");   // B56
    const mixed = mixedAlphabetProblem(name); if (mixed) throw new Refused(mixed);   // B161
    // B216 (hostile round 4): on the real side a new person never gets a DEMO person's name (backups stay real)
    if (this.door.isReal()) { const demo = demoNameProblem(name); if (demo) throw new Refused(demo); }
    if (this.people(true).some(p => sameName(p.name, name))) throw new Refused(`${name} is already in the list (look under archived too).`);
    const extra = this.details(o);
    const ch = await this.kept.apply({ recordType: "person", op: "create", data: { name, job: String(o.job ?? "").trim(), level: o.level, office: "Medics", ...extra, staffNo: nextNumber("S", this.door.records("person"), "staffNo", 3) }, by: actor.id });
    return this.person(ch.recordId)!;
  }

  private async _setLevel(actor: StoredRecord, targetId: string, to: Level): Promise<void> {
    actor = this.current(actor);
    const t = this.person(targetId); if (!t) throw new Refused("Not found.");
    const ok = checkLevelChange(this.people(), actor, t, to);
    if (!ok.ok) throw new Refused(ok.why);
    if (t.level === to) return;
    // B124: someone lowered to View is no Head Doctor any more (raising them again doesn't make them Head again)
    await this.kept.apply({ recordType: "person", recordId: targetId, op: "set", data: to === "View" && t.headDoctor === true ? { level: to, headDoctor: false } : { level: to }, by: actor.id });
  }

  private async _archive(actor: StoredRecord, targetId: string): Promise<void> {
    actor = this.current(actor);
    const t = this.person(targetId); if (!t) throw new Refused("Not found.");
    const ok = checkArchivePerson(this.people(), actor, t);
    if (!ok.ok) throw new Refused(ok.why);
    // B97, B124: an archived person loses the Head mark and the doctors' right (coming back gives neither back); one save
    const lose = { ...(t.headDoctor === true ? { headDoctor: false } : {}), ...(t.cdRight === true ? { cdRight: false } : {}) };
    await this.kept.applyAll([{ recordType: "person", recordId: targetId, op: "archive" as const, by: actor.id }, ...(Object.keys(lose).length ? [{ recordType: "person", recordId: targetId, op: "set" as const, data: lose, by: actor.id }] : [])]);
    if (this.door.local<{ personId: string }>("session")?.personId === targetId) await this.door.setLocal("session", null);   // B175
  }

  private async _restore(actor: StoredRecord, targetId: string): Promise<void> {
    actor = this.current(actor);
    if (!can(actor.level, "archivePeople")) throw new Refused("Only Manage level can restore people.");
    const t = this.person(targetId); if (!t) throw new Refused("Not found.");   // B54
    if (t.state === "Active") return;
    // B124: someone archived before this rule still had the doctors' right on record: coming back doesn't bring it back
    const lose = { ...(t.headDoctor === true ? { headDoctor: false } : {}), ...(t.cdRight === true ? { cdRight: false } : {}) };
    await this.kept.applyAll([...(Object.keys(lose).length ? [{ recordType: "person", recordId: targetId, op: "set" as const, data: lose, by: actor.id }] : []), { recordType: "person", recordId: targetId, op: "restore" as const, by: actor.id }]);
  }

  canDelete(actor: StoredRecord, targetId: string): boolean { return this.deleteProblem(actor, targetId) === null; }
  /** B126 (Q55 = A): "delete (mistake)" only for someone added by mistake: within 24 hours, never signed in on this computer, never
   *  made a change, and not at Manage level. Anyone else is archived instead. The rules check the same on every computer. */
  deleteProblem(actor: StoredRecord, targetId: string): string | null {
    const t = this.person(targetId); if (!t) return "Not found.";
    if (actor.id === targetId) return "Nobody can delete themselves.";
    const ok = checkDelete("person", t, actor, this.door.now(), createArrival(this.door, "person", targetId)); if (!ok.ok) return ok.why;   // B283
    const archive = `Archive ${String(t.name)} instead.`;
    if (t.level === "Manage") return `${String(t.name)} is at Manage level: a Management person is never deleted. ${archive}`;
    if (this.passwordState(t) === "own") return `${String(t.name)} has signed in on this computer. ${archive}`;
    if (this.door.messages().some(m => m.by === targetId)) return `${String(t.name)} has made changes here. ${archive}`;
    // B178: someone the controlled-drug register names (a witness, the doctor, the doctor asked) stays named there
    if (registerNamesPerson(this.door.records("cdline") as unknown as CdLine[], this.door.records("cddecision") as unknown as CdDecision[], targetId)) return `${String(t.name)} is named in the controlled-drug register. ${archive}`;
    return null;
  }
  private async _deleteMistake(actor: StoredRecord, targetId: string): Promise<void> {
    actor = this.current(actor);
    const t = this.person(targetId); if (!t) throw new Refused("Not found.");
    const why = this.deleteProblem(actor, targetId); if (why) throw new Refused(why);   // B126
    // B52: their training records go in the same save (they were all made within the same 24 hours, by mistake)
    const training = this.door.records("training").filter(r => r.personId === targetId);
    await this.kept.applyAll([...training.map(r => ({ recordType: "training", recordId: r.id, op: "delete" as const, data: { reason: "mistake", person: t.name }, by: actor.id })),
      { recordType: "person", recordId: targetId, op: "delete", data: { reason: "mistake", name: t.name }, by: actor.id }]);
    await this.door.setLocal(credKey(targetId), null);
    if (this.door.local<{ personId: string }>("session")?.personId === targetId) await this.door.setLocal("session", null);   // B175
  }

  // One change at a time, each checked against the result of the one before (two quick level changes must not
  // both pass the "last Manage-level person" check, found 28 Nov). Signing in only reads, so it isn't queued.
  private queue: Promise<unknown> = Promise.resolve();
  private one<T>(fn: () => Promise<T>): Promise<T> { const done = this.door.hold(); const p = this.queue.then(fn, fn).finally(done); this.queue = p.catch(() => undefined); return p; }   // B37: counted from the click
  /** The actor as stored now: a level lowered a moment ago counts at once. */
  private current(actor: StoredRecord): StoredRecord {
    const p = this.person(actor.id);
    if (!p || p.state !== "Active") throw new Refused("You are no longer an active person here. Sign out and ask Management.");
    return p;
  }
  // ---- Staff details (F14.1): email (unique, archived people too), office (one of the six REACH offices), department ----
  private details(o: { email?: unknown; office?: unknown; departmentId?: unknown }, exceptId?: string): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    if (o.email !== undefined) { const why = emailProblem(o.email, this.door.records("person"), exceptId); if (why) throw new Refused(why); out.email = normaliseEmail(o.email) || null; }
    if (o.office !== undefined) { if (!isOffice(o.office)) throw new Refused("Pick one of the six REACH offices."); out.office = o.office; }
    if (o.departmentId !== undefined) {
      if (o.departmentId !== null && o.departmentId !== "") { const d = this.door.get("department", String(o.departmentId)); if (!d || d.state !== "Active") throw new Refused("Pick a department from the list."); out.departmentId = d.id; }
      else out.departmentId = null;
    }
    return out;
  }
  private async _setDetails(actor: StoredRecord, targetId: string, o: { job?: string; email?: unknown; office?: unknown; departmentId?: unknown }): Promise<void> {
    actor = this.current(actor);
    if (!can(actor.level, "managePeople")) throw new Refused("Only Manage level changes a person's details.");
    const t = this.person(targetId); if (!t) throw new Refused("Not found.");
    if (t.state !== "Active") throw new Refused("That person is archived. Restore them first.");
    if (o.departmentId !== undefined && (o.departmentId || null) === (t.departmentId ?? null)) delete o.departmentId;   // B50: keeping an archived department is fine
    const data = this.details(o, targetId);
    if (o.job !== undefined) data.job = String(o.job).trim();
    for (const k of Object.keys(data)) if ((t[k] ?? null) === (data[k] ?? null)) delete data[k];
    if (!Object.keys(data).length) return;
    await this.kept.apply({ recordType: "person", recordId: targetId, op: "set", data, by: actor.id });
  }
  setDetails(actor: StoredRecord, targetId: string, o: { job?: string; email?: unknown; office?: unknown; departmentId?: unknown }) { return this.one(() => this._setDetails(actor, targetId, o)); }

  // ---- Profession and medical code (Danny with the medical staff, 28 Nov; F12.12) ----
  /** Management sets each person's profession: Doctor, Nurse or Other. */
  private async _setProfession(actor: StoredRecord, targetId: string, to: string): Promise<void> {
    actor = this.current(actor);
    if (!can(actor.level, "managePeople")) throw new Refused("Only Manage level sets a profession.");
    if (!(PROFESSIONS as readonly string[]).includes(to)) throw new Refused("Pick Doctor, Nurse or Other.");
    if (targetId === actor.id) throw new Refused("Nobody changes their own profession. Another Management person does.");   // B94
    const t = this.person(targetId); if (!t || t.state !== "Active") throw new Refused("Not found.");
    if (t.profession === to) return;
    // Q31 = A (B63): only doctors change the doctors' list. Someone on it keeps the profession Doctor until a doctor removes them (✕);
    // and someone off the list doesn't come back on it by being set to Doctor again (their old right is cleared).
    if (mayApprove(t)) throw new Refused(`${String(t.name)} is on the doctors' list. A doctor removes them first (✕); then the profession can change.`);
    await this.kept.apply({ recordType: "person", recordId: targetId, op: "set", data: t.cdRight === true ? { profession: to, cdRight: false } : { profession: to }, by: actor.id });
  }
  /** A doctor types their own medical code (never someone else's). There has to be a level of trust: it is checked to be there and unique. */
  private async _setMedicalCode(actor: StoredRecord, code: string): Promise<void> {
    actor = this.current(actor);
    if (actor.profession !== "Doctor") throw new Refused("Only someone entered as a doctor types a medical code.");
    const why = medicalCodeProblem(code, this.door.records("person"), actor.id); if (why) throw new Refused(why);
    const c = String(code).trim().replace(/\s+/g, " ");
    if (actor.medicalCode === c) return;
    await this.kept.apply({ recordType: "person", recordId: actor.id, op: "set", data: { medicalCode: c }, by: actor.id });
  }
  setProfession(actor: StoredRecord, targetId: string, to: string) { return this.one(() => this._setProfession(actor, targetId, to)); }
  setMedicalCode(actor: StoredRecord, code: string) { return this.one(() => this._setMedicalCode(actor, code)); }

  /** B221 (hostile round 4): Management gives someone a new staff number (the next free one), for example when two computers
   *  offline gave the same one (`staffNoTaken`). */
  private async _newStaffNo(actor: StoredRecord, targetId: string): Promise<string> {
    actor = this.current(actor);
    if (!can(actor.level, "managePeople")) throw new Refused("Only Manage level changes a staff number.");
    const t = this.person(targetId); if (!t) throw new Refused("Not found.");
    const staffNo = nextNumber("S", this.door.records("person"), "staffNo", 3);
    await this.kept.apply({ recordType: "person", recordId: targetId, op: "set", data: { staffNo }, by: actor.id });
    return staffNo;
  }
  newStaffNo(actor: StoredRecord, targetId: string) { return this.one(() => this._newStaffNo(actor, targetId)); }
  setOwnPassword(personId: string, current: string, password: string, repeat?: string) { return this.one(() => this._setOwnPassword(personId, current, password, repeat)); }
  giveOneTime(actor: StoredRecord, targetId: string) { return this.one(() => this._giveOneTime(actor, targetId)); }
  setUp(o: { personId?: string; name?: string; job?: string; office?: string }, password: string, repeat?: string) { return this.one(() => this._setUp(o, password, repeat)); }
  addPerson(actor: StoredRecord, o: PersonInput) { return this.one(() => this._addPerson(actor, o)); }
  setLevel(actor: StoredRecord, targetId: string, to: Level) { return this.one(() => this._setLevel(actor, targetId, to)); }
  archive(actor: StoredRecord, targetId: string) { return this.one(() => this._archive(actor, targetId)); }
  restore(actor: StoredRecord, targetId: string) { return this.one(() => this._restore(actor, targetId)); }
  deleteMistake(actor: StoredRecord, targetId: string) { return this.one(() => this._deleteMistake(actor, targetId)); }

  /**
   * B48: two computers offline can each pass the "last Manage-level person" check and together leave nobody at Manage level.
   * When that is found (after the computers meet), the latest change that took Manage away (an archive or a lower level) is
   * undone, and logged with the reason, so Management sees it. Safe to call often; does nothing when someone is at Manage.
   */
  async repairLockout(): Promise<string | null> {
    const ppl = this.door.records("person");
    if (!ppl.length || ppl.some(p => p.state === "Active" && p.level === "Manage")) return null;
    const gone = new Set(this.door.refused().map(r => r.messageId));
    const msgs = this.door.messages().filter(m => m.recordType === "person" && !gone.has(m.messageId)).sort((a, b) => b.at - a.at || (a.messageId < b.messageId ? 1 : -1));
    for (const m of msgs) {
      const p = this.person(m.recordId); if (!p) continue;
      const tookArchive = m.op === "archive" && p.level === "Manage" && p.state !== "Active";
      const tookLevel = m.op === "set" && (m.data as any)?.level !== undefined && (m.data as any).level !== "Manage" && p.state === "Active";
      if (!tookArchive && !tookLevel) continue;
      // B121: one save, dated just after the change it undoes, with ids worked out from it: two computers repairing make the same save
      await this.door.applyRepair(m.messageId, m.at + 1, [
        tookArchive ? { recordType: "person", recordId: p.id, op: "restore" } : { recordType: "person", recordId: p.id, op: "set", data: { level: "Manage" } },
        { recordType: "event", recordId: "repair-" + m.messageId, op: "create", data: { what: "nobody was left at Manage level", personId: p.id, undone: tookArchive ? "archive" : "level" } }]);
      return p.id;
    }
    return null;
  }

  // "Stay signed in on this computer" (F2.6): kept on this computer only.
  // B175: it is tied to the person's password check value on this computer and to their last archive or restore: a new password
  // (a one-time one from Management included), an archive, a restore or a delete ends it, on whichever computer it happened.
  stayed(): string | null {
    const s = this.door.local<{ personId: string; cred?: string; state?: string }>("session");
    if (!s || typeof s.personId !== "string") return null;
    const p = this.person(s.personId);
    if (!p || p.state !== "Active") return null;
    if (s.cred !== credMark(this.cred(p.id)) || s.state !== this.stateMark(p.id)) return null;
    return p.id;
  }
  async stay(personId: string | null): Promise<void> {
    await this.door.setLocal("session", personId ? { personId, cred: credMark(this.cred(personId)), state: this.stateMark(personId) } : null);
  }
  /** B175: how many times this person was archived, restored or deleted (any computer). A count, so no clock can hide a new one.
   *  B298 S7 (hostile round 6): only changes the rules kept count: a refused (forged) archive never ends "stay signed in". */
  private stateMark(personId: string): string {
    const gone = new Set(this.door.refused().map(r => r.messageId));
    return String(this.door.messages().filter(m => m.recordType === "person" && m.recordId === personId && (m.op === "archive" || m.op === "restore" || m.op === "delete") && !gone.has(m.messageId)).length);
  }

  private async log(actor: StoredRecord, what: string, aboutId: string) {
    await this.kept.apply({ recordType: "event", op: "create", data: { what, personId: aboutId }, by: actor.id });
  }
}
export { DoorError };

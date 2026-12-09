// Levels inside this app (REACH Core R3, Q20 = A): View, Work, Manage. Set by Management.
// The rules for who may do what live here, once; screens and the accounts code ask these functions.
import type { StoredRecord } from "../reachCore/stamps";
import { mayApprove } from "./doctors";

export type Level = "View" | "Work" | "Manage";
export const LEVELS: Level[] = ["View", "Work", "Manage"];
const RANK: Record<Level, number> = { View: 0, Work: 1, Manage: 2 };
export const isLevel = (x: unknown): x is Level => x === "View" || x === "Work" || x === "Manage";

export type Action =
  | "changeStock"    // counts, movements (Work)
  | "archiveStock"   // archive stock (Work and Manage, F2.7)
  | "changeSettings" // F5.7: only Manage changes settings (everyone may look, Q23 = C)
  | "seePeopleAccess" // F2.3 (Q23 = C): People and access shows only for Manage level
  | "changeLevels"   // F2.2, F2.3
  | "managePeople"   // add people, give one-time passwords (Q22 = A)
  | "archivePeople"  // F2.7
  | "deleteMistake"  // F2.7, REACH Q38
  | "manageTraining"  // F15.6: assign and complete courses (Q20 = A: Managers and Admins → Manage)
  // MD5 (F20.9): the level part of the Library's rights; the office decides first (library/library.ts › libraryRole)
  | "libraryView" | "libraryAdd" | "libraryChangeOwn" | "libraryChangeAny" | "libraryPin" | "librarySeeArchived" | "libraryBringBack";
const NEED: Record<Action, Level> = {
  changeStock: "Work", archiveStock: "Work",
  changeSettings: "Manage", seePeopleAccess: "Manage", changeLevels: "Manage", managePeople: "Manage", archivePeople: "Manage", deleteMistake: "Manage", manageTraining: "Manage",
  libraryView: "View", libraryAdd: "Work", libraryChangeOwn: "Work", libraryChangeAny: "Manage", libraryPin: "Manage", librarySeeArchived: "Manage", libraryBringBack: "Manage",
};

export function can(level: unknown, action: Action): boolean {
  return isLevel(level) && RANK[level] >= RANK[NEED[action]];
}

export type Check = { ok: true } | { ok: false; why: string };
const OK: Check = { ok: true };
const no = (why: string): Check => ({ ok: false, why });

type Person = StoredRecord;
const activeManagers = (people: Person[]) => people.filter(p => p.state === "Active" && p.level === "Manage");

/** F2.2, F2.3, F2.4: may `actor` give `target` the level `to`? */
export function checkLevelChange(people: Person[], actor: Person, target: Person, to: unknown): Check {
  // B96: the only doctor who may approve controlled drugs can't be lowered to View (nobody could approve any more)
  if (to === "View" && target.state === "Active" && target.cdRight === true && target.profession === "Doctor" && people.filter(p => p.state === "Active" && p.cdRight === true && p.profession === "Doctor" && p.level !== "View").length <= 1)
    return no(`${String(target.name)} is the only doctor who can approve controlled drugs. Give the right to another doctor first.`);
  if (!can(actor.level, "changeLevels")) return no("Only Manage level can change levels.");
  // B191 (hostile round 4): the Head Doctor is never lowered to View: that would take the Head mark without her PIN (Q64 = A).
  // She hands the mark over first (with her PIN), or she is archived (then every doctor is told when the next Head is named).
  if (to === "View" && target.state === "Active" && target.headDoctor === true && mayApprove(target))
    return no(`${String(target.name)} is the Head Doctor. The Head Doctor mark is handed over first (Settings, with the Head Doctor's PIN); then the level can change to View.`);
  if (!isLevel(to)) return no("A level is View, Work or Manage.");
  if (target.level === "Manage" && target.state === "Active" && to !== "Manage" && activeManagers(people).length <= 1)   // B55: archived people lock nobody out
    return no(`${target.name} is the last Manage-level person. Give someone else Manage level first, so somebody can still change settings and levels.`);
  return OK;
}

/** F2.4, F2.5, F2.7: may `actor` archive the person `target`? */
export function checkArchivePerson(people: Person[], actor: Person, target: Person): Check {
  if (!can(actor.level, "archivePeople")) return no("Only Manage level can archive people.");
  if (actor.id === target.id) return no("Nobody can archive themselves. Ask another Manage-level person.");
  if (target.level === "Manage" && target.state === "Active" && activeManagers(people).length <= 1)
    return no(`${target.name} is the last Manage-level person and can't be archived. Give someone else Manage level first.`);
  if (mayApprove(target) && people.filter(p => mayApprove(p)).length <= 1)   // B124
    return no(`${String(target.name)} is the only doctor who can approve controlled drugs and can't be archived. Give the right to another doctor first.`);
  return OK;
}

export const DAY_MS = 24 * 60 * 60 * 1000;
/** Patient files, the change log and stock takes are never deleted (F2.7, F11.1). */
export const NEVER_DELETED = new Set(["patient", "event", "log", "stocktake", "cdline", "cddecision"]);

/** B283: a create dated more than this after now was made under a clock that was ahead. */
export const DELETE_FUTURE_MS = 10 * 60 * 1000;
/** F2.7, REACH Q38: delete for good only a mistake, within 24 hours of creating it, by Manage level.
 *  B283 (hostile round 6): the 24 hours count from the later of the time the create claims and the time it reached this computer
 *  (`arrivedAt`: one made under a clock that was behind, or kept offline, counts from when it arrived). A create dated in the
 *  future (its computer's clock was ahead) never stretches the 24 hours: its age can't be told, so it is archived instead. */
export function checkDelete(recordType: string, record: StoredRecord, actor: Person, now: number, arrivedAt?: () => number | null | undefined): Check {
  if (NEVER_DELETED.has(recordType)) return no("Patient files, the change log, stock takes and the controlled-drug register are never deleted.");
  if (!can(actor.level, "deleteMistake")) return no("Only Manage level can delete a mistake.");
  const claimed = Number(record.createdAt);
  if (!Number.isFinite(claimed) || claimed - now > DELETE_FUTURE_MS) return no("Delete for good is only for a mistake, within 24 hours of creating it. This one is dated later than now (a computer's clock was wrong when it was made), so its 24 hours can't be counted. Archive it instead.");
  if (now - claimed > DAY_MS) {
    const a = arrivedAt ? Number(arrivedAt()) : NaN;
    const from = Number.isFinite(a) && a <= now ? Math.max(claimed, a) : claimed;
    if (now - from > DAY_MS) return no("Delete for good is only for a mistake, within 24 hours of creating it. After that, archive it instead.");
  }
  return OK;
}

/** F2.8: controlled-drug rights don't follow the levels. Only the doctors' list (F12) gives them. */
export function hasControlledDrugRight(person: Person): boolean {
  return person.cdRight === true && person.state === "Active";
}

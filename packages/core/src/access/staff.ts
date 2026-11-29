// F14 — Staff. This app keeps its own people list in the REACH Core shape (R2, Q37): hidden ID, name, office, stamps,
// Active or Archived. Ops Management becomes the keeper of the one list later; then the lists are merged.
// - Office: one of the six REACH offices (REACH Q10, R3). Fixed by REACH, not by this app.
// - Email: optional, but an email already in the list (archived people too) is refused (F14.1).
// - Counts never include archived people, even when they're shown (B26).

import { demoPeople } from "../demo/seed";

export const OFFICES = ["Management", "Dispatch", "Pilots", "Medics", "Engineering", "Ground Crew"] as const;
export type Office = (typeof OFFICES)[number];
export const isOffice = (x: unknown): x is Office => (OFFICES as readonly unknown[]).includes(x);

type P = { id: string; state?: unknown; email?: unknown; departmentId?: unknown };

export const normaliseEmail = (s: unknown) => String(s ?? "").trim().toLowerCase();

/** Why this email can't be used, or null. Empty is allowed (not everyone has one). */
export function emailProblem(email: unknown, people: P[], exceptId?: string): string | null {
  const e = normaliseEmail(email);
  if (!e) return null;
  if (e.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return "That doesn't look like an email address.";
  if (people.some(p => p.id !== exceptId && normaliseEmail(p.email) === e)) return "Someone already has that email in the people list (look under archived too).";
  return null;
}

/** F14.3: how many people, per department, and how many archived. Archived people are never in the counts. */
export function staffCounts(people: P[], departments: { id: string; name?: unknown }[]) {
  const active = people.filter(p => p.state === "Active");
  const byDept = departments.map(d => ({ id: d.id, name: String(d.name ?? ""), count: active.filter(p => p.departmentId === d.id).length })).filter(d => d.count > 0);
  const none = active.filter(p => !p.departmentId || !departments.some(d => d.id === p.departmentId)).length;
  return { staff: active.length, archived: people.filter(p => p.state === "Archived").length, byDept, none };
}

export const initials = (name: unknown) => String(name ?? "").replace(/^(dr|mr|mrs|ms)\.?\s+/i, "").split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]!.toUpperCase()).join("") || "?";

// ---- B161: people's names: cleaned, and never a mix of alphabets that look alike ----
/** Invisible characters a name never needs: zero-width spaces and joiners, right-to-left and left-to-right marks and overrides,
 *  soft hyphens, control characters (Unicode Cf and Cc). */
const INVISIBLE = /[\p{Cf}\p{Cc}]/gu;
/** B161: a name as it is stored and compared: invisible characters removed, one kind of space, one space at a time, each letter
 *  written one way (compatibility forms such as full-width letters made plain), no spaces at the ends. */
export function cleanPersonName(s: unknown): string {
  return String(s ?? "").normalize("NFKC").replace(INVISIBLE, "").replace(/[\s\p{Zs}]+/gu, " ").normalize("NFC").trim();
}
/** B216 (hostile round 4): the DEMO people's names (tidied, any capitals). On the real side a new person never gets one of them
 *  (so a real backup is never taken for DEMO data); a backup is recognised as DEMO data by DEMO-only marks, never by one name. */
const DEMO_PERSON_NAMES = new Set(demoPeople.map(p => cleanPersonName(p.name).toLowerCase()));
export const isDemoPersonName = (name: unknown) => DEMO_PERSON_NAMES.has(cleanPersonName(name).toLowerCase());
export const DEMO_PERSON_NAME_COUNT = DEMO_PERSON_NAMES.size;
export const demoNameProblem = (name: unknown): string | null => isDemoPersonName(name) ? `“${cleanPersonName(name)}” is the name of a DEMO person. On the real side, type the real name (add a letter or the second name if it really is someone's name).` : null;
/** The alphabets whose letters look like each other (a Latin "a", a Cyrillic "а", a Greek "α"). */
const LOOKALIKE_SCRIPTS: [string, RegExp][] = [["Latin", /\p{Script=Latin}/u], ["Cyrillic", /\p{Script=Cyrillic}/u], ["Greek", /\p{Script=Greek}/u]];
/** B161: why this (cleaned) name can't be used, or null: it mixes Latin, Cyrillic or Greek letters (for example "Dаnny" with a
 *  Cyrillic "а"), so it would look exactly like someone else's name. A name all in one of them is fine. */
export function mixedAlphabetProblem(name: unknown): string | null {
  const s = cleanPersonName(name);
  const found = LOOKALIKE_SCRIPTS.filter(([, re]) => re.test(s)).map(([n]) => n);
  if (found.length < 2) return null;
  return `This name mixes ${found.join(" and ")} letters that look alike (for example a Cyrillic “а” in place of a Latin “a”), so it could pass for someone else. Type it again using one keyboard.`;
}

// ---- B171 (Q61 = A): what each person may see about someone else ----
/** Seen by everyone who can sign in. */
export const PUBLIC_PERSON_FIELDS = ["id", "name", "profession", "level", "job", "office", "departmentId", "state", "headDoctor", "cdRight", "training"] as const;
/** Seen only by Manage level and by the person themself. */
export const PRIVATE_PERSON_FIELDS = ["email", "phone", "staffNo", "medicalCode"] as const;
type Viewer = { id: string; level?: unknown; state?: unknown } | null | undefined;
/** B171 (Q61 = A): the fields of `person` that `viewer` may see: name, profession, level and training for everyone (Work and View
 *  level); email, phone, staff number and medical code only for Manage level and the person themself. */
export function visibleFields(viewer: Viewer, person: { id: string }): Set<string> {
  const out = new Set<string>(PUBLIC_PERSON_FIELDS);
  if (viewer && viewer.state === "Active" && (viewer.level === "Manage" || viewer.id === person.id)) for (const f of PRIVATE_PERSON_FIELDS) out.add(f);
  return out;
}
/** B171: `person` with only what `viewer` may see. */
export function visiblePerson<T extends { id: string }>(viewer: Viewer, person: T): Partial<T> {
  const f = visibleFields(viewer, person); const o: Partial<T> = {};
  for (const [k, v] of Object.entries(person)) if (f.has(k)) (o as Record<string, unknown>)[k] = v;
  return o;
}
/** B171 (Q61 = A): wrong-PIN and PIN-reset alerts about a doctor are seen only by that doctor and the Head Doctor(s). */
export const mayseePinAlerts = (viewer: Viewer, doctorId: string, headIds: string[]) => !!viewer && viewer.state === "Active" && (viewer.id === doctorId || headIds.includes(viewer.id));

// F12 — the controlled-drug register (Q8, Q13–Q16, Q25). New in this app; demo batch 3.
// A register line is never changed (F12.8). A doctor's decision on a line (approve, refuse, ask) is its own record that names the line.
// The ledger (balance, status of each line) is worked out from those two, the same way on every computer.

export type CdKind = "opening" | "in" | "out" | "moved" | "correction";
/** How an "out" was approved: by the doctor themself, a doctor's PIN in the room, a request to a doctor, or an emergency (Q13, Q14). */
export type CdHow = "self" | "pin" | "request" | "emergency";
export interface CdLine {
  id: string; createdAt: number; createdBy: string;
  itemId: string; kind: CdKind; qty: number;
  lineId?: string;                         // the stock line it came from or went to (opening: none)
  fromLineId?: string; toLineId?: string;  // moved (Q25)
  witness?: string | null; reason?: string; how?: CdHow; doctor?: string | null; askedDoctor?: string | null; ref?: string | null;
  /** B255 (hostile round 5): the names of everyone the line names, as they were when it was written (a later rename never
   *  changes an old line). Lines written before this was kept have none: the screen then shows the name as it is now. */
  names?: CdNames;
  /** B257 (hostile round 5): where it was (the Store or which bag; a move: from), and its lot and expiry, when it was written. */
  place?: string; toPlace?: string; lot?: string; expiry?: string | null;
  /** Q74 = A: the witness confirmed in the same save (her password, doctors their PIN), or "to confirm" (she confirms later on her
   *  own sign-in). Lines written before Q74 have none. */
  witnessed?: "confirmed" | "to confirm";
  /** Q72 = A: a correction written from a count: what was counted on that line. */
  counted?: number;
}
/** B255: names as they were at the time: who wrote it, the witness, the doctor, the doctor asked. */
export interface CdNames { by?: string; witness?: string; doctor?: string; askedDoctor?: string }
export interface CdDecision { id: string; createdAt: number; createdBy: string; cdlineId: string; decision: "approve" | "refuse" | "query"; note?: string; /** B255: the decider's name then */ names?: { by?: string } }

export type CdStatus = "booked" | "pending" | "refused" | "emergency" | "approvedAfter" | "queried";
export interface LedgerRow { line: CdLine; status: CdStatus; at: number; counts: boolean; delta: number; balance: number | null; doctor: string | null; how: string | null; decision?: CdDecision; queries: CdDecision[];
  /** B255: names as they were when the line (and its decision) was written; `nameOf` (names now) only for older lines without them. */
  names: { by: string | null; witness: string | null; doctor: string | null; askedDoctor: string | null };
  /** B257: place (move: from), the place moved to, lot and expiry when it was written; `placeOf` only for older lines. */
  place: string | null; toPlace: string | null; lot: string | null; expiry: string | null;
  /** B256: when this computer received the line (or the decision it counts from), if that was more than 10 minutes after it was
   *  made (`arrivedLate`); null when it was on time. */
  late: number | null;
  /** Q74 = A: "confirmed" (in the same save, or later by the witness herself), "to confirm", or null (a line from before Q74). */
  witnessed: "confirmed" | "to confirm" | null;
  /** Q74: when the witness confirmed a line saved as "to confirm" (null otherwise). */
  witnessConfirmedAt: number | null }
/** What `ledger` may use to fill in rows (all optional, never changing the order or the balances). */
export interface LedgerExtras {
  /** B255: a person's name now: only for lines written before names were kept. */
  nameOf?: (id: string) => string | undefined;
  /** B257: place, lot, expiry of a stock line now: only for lines written before they were kept. */
  placeOf?: (lineId: string) => { place?: string; lot?: string; expiry?: string | null } | undefined;
  /** B256: when this computer received the line ("cdline") or decision ("cddecision") with this id, if more than 10 minutes late. */
  arrivedLate?: (type: "cdline" | "cddecision", id: string) => number | null;
  /** Q74: when the witness confirmed this line later herself, or null. */
  witnessConfirmed?: (cdlineId: string) => number | null;
}
/** Q74 = A: the words the register shows about the witness: "witnessed and confirmed", "witness to confirm", or null (older line). */
export function witnessWords(row: Pick<LedgerRow, "witnessed">): string | null {
  return row.witnessed === "confirmed" ? "witnessed and confirmed" : row.witnessed === "to confirm" ? "witness to confirm" : null;
}

/** The change a line makes to the balance once it counts. Moves don't change it (Q25). */
export function cdDelta(l: Pick<CdLine, "kind" | "qty">): number {
  return l.kind === "out" ? -Math.abs(l.qty) : l.kind === "moved" ? 0 : l.kind === "correction" ? l.qty : Math.abs(l.qty);
}

/**
 * The register of one controlled drug, oldest first, with the running balance (F12.1).
 *
 * B256 (hostile round 5), the ordering rule: rows are in the order of the time each one COUNTS: a booked line at its own time
 * (when it was written on its computer), an approved request at the time it was approved (it counts from then, F12.3); ties by
 * the time the line was written, then by its id. Only these stored times are used, never when a computer received a line, so
 * every computer shows the same order and the same balances whatever order the lines arrived in. The price: a line written on a
 * computer that was offline arrives later but is placed at its own time, so the "balance after" of lines already shown after it
 * changes. Such a line is marked "entered late (received …)" (`late`), so a reader sees why an earlier printout differs.
 * A request counts from the moment it is approved, not before (F12.3); a refused one never counts and stays visible.
 * An emergency counts at once and is flagged until a doctor approves or queries it (F12.4).
 */
export function ledger(lines: CdLine[], decisions: CdDecision[], itemId: string, x: LedgerExtras = {}): LedgerRow[] {
  const byLine = new Map<string, CdDecision[]>();
  for (const d of [...decisions].sort((a, b) => a.createdAt - b.createdAt)) { const l = byLine.get(d.cdlineId) ?? []; l.push(d); byLine.set(d.cdlineId, l); }
  const rows: LedgerRow[] = lines.filter(l => l.itemId === itemId).map(line => {
    const ds = byLine.get(line.id) ?? [];
    const final = ds.find(d => d.decision === "approve" || d.decision === "refuse");
    const queries = ds.filter(d => d.decision === "query");
    let status: CdStatus = "booked", at = line.createdAt, doctor = line.doctor ?? null, how: string | null = line.how ?? null;
    if (line.kind === "out" && line.how === "request") {
      if (final?.decision === "approve") { status = "booked"; at = final.createdAt; doctor = final.createdBy; how = "remote"; }
      else if (final?.decision === "refuse") { status = "refused"; doctor = final.createdBy; how = "remote"; }
      else status = "pending";
    } else if (line.kind === "out" && line.how === "emergency") {
      if (final?.decision === "approve") { status = "approvedAfter"; doctor = final.createdBy; how = "after"; }
      else if (queries.length) status = "queried";
      else status = "emergency";
    }
    const counts = status !== "pending" && status !== "refused";
    // B255: the doctor's name as it was: a request's or an emergency's decider signed the decision, the others the line
    const nm = (v: unknown) => (typeof v === "string" && v ? v : null);
    const now = (id: string | null | undefined) => (id && x.nameOf ? nm(x.nameOf(id)) : null);
    const ln = line.names ?? {};
    const docName = final && doctor === final.createdBy ? nm(final.names?.by) ?? now(final.createdBy) : nm(ln.doctor) ?? now(doctor);
    const names = { by: nm(ln.by) ?? now(line.createdBy), witness: nm(ln.witness) ?? now(line.witness), doctor: doctor ? docName : null, askedDoctor: nm(ln.askedDoctor) ?? now(line.askedDoctor) };
    // B257: kept on the line; older lines: the stock line as it is now
    const sl = line.kind === "moved" ? line.fromLineId : line.lineId;
    const was = line.place === undefined && sl && x.placeOf ? x.placeOf(sl) : undefined;
    const wasTo = line.toPlace === undefined && line.kind === "moved" && line.toLineId && x.placeOf ? x.placeOf(line.toLineId) : undefined;
    const place = nm(line.place) ?? nm(was?.place), toPlace = line.kind === "moved" ? nm(line.toPlace) ?? nm(wasTo?.place) : null;
    const lot = line.lot !== undefined ? nm(line.lot) : nm(was?.lot), expiry = line.expiry !== undefined ? nm(line.expiry) : nm(was?.expiry);
    // B256: late = the line, or the decision it counts from, reached this computer more than 10 minutes after it was made
    const lates = x.arrivedLate ? [x.arrivedLate("cdline", line.id), final ? x.arrivedLate("cddecision", final.id) : null].filter((t): t is number => typeof t === "number") : [];
    const late = lates.length ? Math.max(...lates) : null;
    // Q74: the witness confirmed in the same save, or later herself
    const later = line.witnessed === "to confirm" && x.witnessConfirmed ? x.witnessConfirmed(line.id) : null;
    const witnessed = line.witnessed === "confirmed" || later !== null ? "confirmed" as const : line.witnessed === "to confirm" ? "to confirm" as const : null;
    return { line, status, at, counts, delta: counts ? cdDelta(line) : 0, balance: null, doctor, how, decision: final, queries, names, place, toPlace, lot, expiry, late, witnessed, witnessConfirmedAt: later };
  });
  rows.sort((a, b) => a.at - b.at || a.line.createdAt - b.line.createdAt || (a.line.id < b.line.id ? -1 : 1));
  let bal = 0;
  for (const r of rows) if (r.counts) { bal += r.delta; r.balance = bal; }
  return rows;
}
export const balanceOf = (rows: LedgerRow[]) => rows.reduce((s, r) => s + r.delta, 0);
/** Waiting for a doctor: requests not yet answered, and emergencies not yet approved or queried (F12.3, F12.4). */
export const waiting = (rows: LedgerRow[]) => rows.filter(r => r.status === "pending" || r.status === "emergency");

import type { Check } from "../access/levels";
const no = (why: string): Check => ({ ok: false, why });
const OK: Check = { ok: true };

/** B180 (Q65 = A): who may witness a register line: an active doctor or nurse at Work or Manage level. Why not, or null. */
export function witnessProblem(w: { state?: unknown; level?: unknown; profession?: unknown; name?: unknown } | null | undefined): string | null {
  if (!w || w.state !== "Active") return "Pick a witness from the people list.";
  if (w.level !== "Work" && w.level !== "Manage") return `${String(w.name ?? "That person")} is at View level and can't witness. A witness is a doctor or nurse at Work or Manage level.`;
  if (w.profession !== "Doctor" && w.profession !== "Nurse") return `${String(w.name ?? "That person")} isn't entered as a doctor or nurse, so can't witness. A witness is a doctor or nurse at Work or Manage level.`;
  return null;
}

/** F12.5: every line has a witness, a second person who was there: never yourself, never the approving doctor. */
export function checkWitness(witness: string | null | undefined, actor: string, doctor?: string | null): Check {
  if (!witness) return no("A witness has to sign: someone who was there.");
  if (witness === actor) return no("You can't be your own witness. Pick a second person.");
  if (doctor && witness === doctor) return no("The approving doctor can't also be the witness. Pick a second person.");
  return OK;
}

/** B184 (Q63 = A): a new PIN has at least this many digits. PINs set before (4 or 5 digits) keep working until the next change. */
export const MIN_PIN = 6;
/** A PIN for approving in the room (Q13): 6 to 8 digits (B184, Q63 = A; it was 4 to 8). */
export function pinProblem(pin: string, repeat?: string): string | null {
  if (!/^\d{6,8}$/.test(pin)) return "A PIN is 6 to 8 digits.";
  if (/^(\d)\1+$/.test(pin) || "0123456789".includes(pin) || "9876543210".includes(pin)) return "Pick a PIN that isn't a row or the same digit repeated.";
  if (repeat !== undefined && repeat !== pin) return "The two PINs don't match.";
  return null;
}

/** B178 (B126): the register names this person (who wrote a line, its witness, its doctor, the doctor asked; who decided on a line).
 *  Such a person is never deleted: the register would then name nobody. Archive them instead. */
export function registerNamesPerson(lines: Partial<CdLine>[], decisions: Partial<CdDecision>[], personId: string): boolean {
  return lines.some(l => l.createdBy === personId || l.witness === personId || l.doctor === personId || l.askedDoctor === personId)
    || decisions.some(d => d.createdBy === personId);
}
/** B178 (B126): an item with a register, or a stock line a register line names, is never deleted (the register would point at
 *  nothing, and "Reactivate it first" could never be done). */
export function registerNamesStock(lines: Partial<CdLine>[], kind: "item" | "line", id: string): boolean {
  return kind === "item" ? lines.some(l => l.itemId === id) : lines.some(l => l.lineId === id || l.fromLineId === id || l.toLineId === id);
}

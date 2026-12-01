// B116 (Q51 = A): changes kept although the person who made them had just lost the right (two computers offline).
// The store lists them (door.toCheckAfterLoss); Management or the Head Doctor marks each one "checked".
// Q68 = A (B218): register lines are kept and marked however late; notes: "<type>:<id>" → "kept · check: 4 days after Dr M lost the right"
export function lossChecks(door) {
  const list = typeof door.toCheckAfterLoss === "function" ? door.toCheckAfterLoss() : [];
  const ids = new Set(), notes = new Map();
  if (list.length) {
    const of = new Map(); for (const x of list) for (const id of x.messageIds) of.set(id, x);
    for (const m of door.messages()) { const x = of.get(m.messageId); if (!x) continue; const k = `${m.recordType}:${m.recordId}`; ids.add(k); notes.set(k, lossWords(door, x)); }
  }
  return { list, ids, notes };
}
/** B376 (final normal-use round 4): log notes that record no work (a sign-in, a password, a PIN, printing): the store keeps them, marked,
 *  like any note made after a right was lost, but Home never lists them under “To check” (there is nothing to check or fix). */
/** B398 (final normal-use round 6): "sign-in pause lifted" is not one of them: lifting someone's pause gives them access back, as a one-time
 *  password does, so an archived Manager's lift is listed to check (it was kept but shown nowhere). */
export const LOG_ONLY = new Set(["signed in", "wrong password", "wrong PIN", "sign-in paused", "own password chosen", "PIN set", "PIN changed", "PIN being set", "PIN reset seen", "printed the controlled-drug register", "this computer set up"]);
/** B376: the store's “To check” entries Home lists: every one except a save made only of such log notes. */
export function toCheckList(door, list) {
  const all = Array.isArray(list) ? list : [];
  if (!all.length) return all;
  const byId = new Map(door.messages().map(m => [m.messageId, m]));
  return all.filter(x => !(x.messageIds || []).every(id => { const m = byId.get(id); return m && m.recordType === "event" && m.data && LOG_ONLY.has(String(m.data.what)); }));
}
export function lossWords(door, x) {
  const who = String(door.get("person", String(x.by))?.name ?? "someone");
  const d = Number(x.daysLate) || 0;
  return d >= 1 ? `kept · check: ${d} ${d === 1 ? "day" : "days"} after ${who} lost the right` : `kept · check: made after ${who} lost the right`;
}
export const markChecked = (register, me, key) => register.markChecked(me, key);   // the store checks who may (Manage or the Head Doctor)

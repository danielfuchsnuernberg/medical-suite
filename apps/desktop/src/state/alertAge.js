// B280: one rule for how old a notice is, used by every notice that shows "for a week" (wrong passwords, sign-in paused, wrong
// PINs, Head Doctor named without handover, nobody left at Manage level, a new computer set up, refused changes).
// Age = now − the later of (when it reached this computer, its own date). A Mac whose clock was set back dates its events in the
// past; counted from their own date alone they were "over a week old" on arrival and never shown (B203 fixed this for one
// notice only). When it arrived is kept by the store (door.arrivedAt) for changes that arrived late.
export const WEEK = 7 * 864e5;

export function alertClock(door) {
  let created = null;   // record type + id → the message that made it (built once, on first need)
  const createOf = (type, id) => {
    if (!created) { created = new Map(); for (const m of door.messages()) if (m.op === "create") created.set(`${m.recordType}\u0000${m.recordId}`, m.messageId); }
    return created.get(`${type}\u0000${id}`);
  };
  const own = (rec) => { const t = Number(rec && (rec.createdAt ?? rec.at)); return Number.isFinite(t) ? t : 0; };
  const reached = (rec, type) => {
    const mid = rec && (rec.messageId ?? createOf(type, rec.id));
    const a = mid && typeof door.arrivedAt === "function" ? Number(door.arrivedAt(mid)) : NaN;
    return Number.isFinite(a) ? a : 0;
  };
  /** when it counts from: the later of its arrival here and its own date */
  const from = (rec, type = "event") => Math.max(reached(rec, type), own(rec));
  const age = (rec, type = "event") => door.now() - from(rec, type);
  return { from, age, recent: (rec, type = "event") => age(rec, type) < WEEK };
}

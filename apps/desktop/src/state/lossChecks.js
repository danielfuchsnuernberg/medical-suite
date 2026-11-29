// B116 (Q51 = A): changes kept although the person who made them had just lost the right (two computers offline).
// The store lists them (door.toCheckAfterLoss); Management or the Head Doctor marks each one "checked".
export function lossChecks(door) {
  const list = typeof door.toCheckAfterLoss === "function" ? door.toCheckAfterLoss() : [];
  const ids = new Set();
  if (list.length) {
    const msgs = new Set(list.flatMap(x => x.messageIds));
    for (const m of door.messages()) if (msgs.has(m.messageId)) ids.add(`${m.recordType}:${m.recordId}`);
  }
  return { list, ids };
}
export const markChecked = (register, me, key) => register.markChecked(me, key);   // the store checks who may (Manage or the Head Doctor)

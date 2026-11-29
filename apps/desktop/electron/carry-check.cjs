// B237, B274: when main.cjs may write the carried mark (carried.json) after the screens carried an older version's data over.
// Kept apart from main.cjs so the unit tests check the very same rule.

/** What the older store holds: its messages, those of them waiting to be sent, and its per-computer values (passwords, PINs …). */
function oldCounts(o) {
  if (o.none) return { changes: 0, outbox: 0, meta: 0 };
  const ids = new Set(o.changes.map(c => c && c.messageId));
  return { changes: o.changes.length, outbox: o.outbox.filter(k => ids.has(k)).length, meta: o.metaKeys.length };
}

/** B274: the mark only when every count matches: messages, waiting marks AND per-computer values. The one exception is B240's
 *  merge (mode "check": the data was carried before, an older version was opened again and its newer changes were added by id;
 *  passwords, PINs and waiting marks of this store stay as they are). Never on the number of messages alone. */
function carryOk(r, want, mode) {
  if (!r || typeof r !== "object" || !want) return false;
  if (r.changes !== want.changes) return false;
  if (r.kind === "merge" && mode === "check") return true;
  return r.outbox === want.outbox && r.meta === want.meta;
}

module.exports = { oldCounts, carryOk };

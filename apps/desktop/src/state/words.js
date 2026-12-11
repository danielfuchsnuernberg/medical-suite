// B263: the screens never show the program's own record words (“line create”, “cdline”) or computer ids (“mac-51f22c0b98”):
// these turn them into plain words. Activity has its own, longer table of the same words.
const THING = { item: "item", line: "stock line", location: "place", person: "person", case: "case", department: "department", category: "category", course: "course",
  stocktake: "stock take", cdline: "register line", cddecision: "register decision", importwait: "import row", training: "training record", settings: "settings",
  event: "note in the log", bag: "bag", restorehold: "restore",
  libfolder: "Library folder", libitem: "Library file", libedition: "file edition", libextra: "file copy", libstar: "star" };
const thing = (t) => THING[t] ?? "record";
const a = (w) => (/^[aeiou]/i.test(w) ? "an " : "a ") + w;
/** “a new item”, “a change to a person”, “a stock change” … */
export function changeWords(recordType, op) {
  const t = thing(String(recordType));
  if (op === "create") return recordType === "event" ? "a note in the log" : `a new ${t}`;
  if (op === "delta") return recordType === "line" ? "a stock change" : `a change to ${a(t)}`;
  if (op === "count") return "a count";
  if (op === "archive") return `archiving ${a(t)}`;
  if (op === "restore") return `bringing back ${a(t)}`;
  if (op === "delete") return `deleting ${a(t)}`;
  return `a change to ${a(t)}`;
}
export const thingWords = (recordType) => a(thing(String(recordType)));
// B356 (30 Nov 2026): one line of what a restore sets back, in the same words on the restoring computer (its preview) and on the
// other computer (its question): “archives Bag 9”, “sets back Gauze in Store to 35”, “sets back the base's settings (base name)”.
const SETTING = { programName: "program name", baseName: "base name", country: "country", timeZone: "time zone", dateStyle: "date style", dayShift: "day shift", nightShift: "night shift" };
export function restoreWords(what, recordType, name, data) {
  const d = data && typeof data === "object" ? data : {};
  if (recordType === "settings") { const f = Object.keys(d).map(k => SETTING[k]).filter(Boolean); return `${what} the base's settings${f.length ? ` (${f.join(", ")})` : ""}`; }
  const to = recordType === "line" && what === "sets back" && typeof d.qty === "number" ? ` to ${d.qty}` : "";
  return `${what} ${name}${to}`;
}
/** B376 (final normal-use round 4): what a “To check” entry holds, in plain words for every kind (never the program's record word). */
const CHECK_WORDS = { line: "stock", cdline: "controlled-drug register", cddecision: "doctor's decision", stocktake: "stock take", item: "item", location: "new bag (stock was put in it)", event: "note in the log" };
export const toCheckWhat = (recordTypes) => [...new Set((Array.isArray(recordTypes) ? recordTypes : []).map(k => CHECK_WORDS[k] ?? thing(String(k))))].join(", ");

/** B388 (final normal-use round 5): a “To check” entry in plain words, saying what was done and to whom: a log note by its kind (“gave Nora
 *  Testnurse a one-time password”), a change to a person by what it did (“archived Nora Testnurse”); any other record as toCheckWhat.
 *  Never “note in the log” when the note says more. `x`: the store's entry (door.toCheckAfterLoss). */
const NOTE_WORDS = {
  "one-time password given": (p) => `gave ${p} a one-time password`,
  "sign-in pause lifted": (p) => `lifted ${p}'s sign-in pause`,
  "sign-in paused": (p) => `${p}'s sign-in was paused after wrong passwords`,
  "wrong password": (p) => `a wrong password was typed for ${p}`,
  "signed in": () => "signed in",
  "own password chosen": () => "chose their own password",
  "this computer set up": () => "set up this computer",
  "PIN set": () => "set their controlled-drug PIN",
  "PIN changed": () => "changed their controlled-drug PIN",
  "PIN being set": () => "started setting their controlled-drug PIN",
  "PIN reset seen": () => "confirmed seeing their PIN reset",
  "PIN reset": (p) => `reset ${p}'s controlled-drug PIN`,
  "wrong PIN": (p) => `a wrong PIN was typed for ${p}`,
  "PIN approval paused": (p) => `${p}'s PIN approvals were paused after wrong PINs`,
  "Head Doctor named without handover": (p) => `named ${p} Head Doctor without a handover`,
  "Head Doctor's right removed with the Head Doctor's PIN": (p) => `took away ${p}'s right to approve controlled drugs`,
  "nobody was left at Manage level": (p) => `kept ${p} at Manage level (nobody else was left)`,
  "imported a stock list": () => "loaded a stock list",
  "restored a backup": () => "restored a backup",
  "accepted a restore": () => "took over a restore made on another computer",
  "refused a restore": () => "kept this computer apart from a restore made on another computer",
  "archived each other: decided": () => "decided about two people who archived each other",
  "witness confirmed": () => "confirmed, as witness, a controlled-drug register line",
  "printed the controlled-drug register": () => "printed the controlled-drug register",
};
/** Q80 (1 Dec 2026): a nurse's request to make a drug controlled or not, and a doctor's answer, in plain words with who asked and
 *  who answered: “asked a doctor to make Calmorin a controlled drug (“an opioid”)”, “approved Anna Nurse's request: Calmorin is now a
 *  controlled drug”. Null for any other note. */
export const MARK_ASKED = "asked a doctor to mark a drug controlled", MARK_ANSWERED = "answered a request to mark a drug controlled";
export function markWords(door, d) {
  const get = (t, id) => door && typeof door.get === "function" && typeof id === "string" ? door.get(t, id) : null;
  const itemName = (id) => { const i = get("item", id); return i && i.name ? String(i.name) : "an item"; };
  if (d && d.what === MARK_ASKED) return `asked a doctor to make ${itemName(d.itemId)} ${d.on === true ? "a controlled drug" : "no longer a controlled drug"}${d.reason ? ` (“${String(d.reason)}”)` : ""}`;
  if (d && d.what === MARK_ANSWERED) {
    const req = get("event", d.requestId);
    const asker = req ? get("person", String(req.createdBy)) : null;
    const whose = asker && asker.name ? `${String(asker.name)}'s` : "a nurse's";
    const to = req ? (req.on === true ? "a controlled drug" : "no longer a controlled drug") : "controlled or not";
    return d.answer === "approved" ? `approved ${whose} request: ${itemName(d.itemId)} is now ${to}` : `declined ${whose} request to make ${itemName(d.itemId)} ${to}${d.note ? ` (“${String(d.note)}”)` : ""}`;
  }
  return null;
}
const PERSON_OP = { create: (p) => `added ${p}`, archive: (p) => `archived ${p}`, restore: (p) => `brought back ${p}`, delete: (p) => `deleted ${p}` };
const PERSON_FIELD = { level: "access level", profession: "profession", cdRight: "right to approve controlled drugs", headDoctor: "Head Doctor mark", name: "name", job: "job", email: "email", office: "office", departmentId: "department", staffNo: "staff number" };
export function toCheckWords(door, x) {
  const ids = new Set(Array.isArray(x && x.messageIds) ? x.messageIds : []);
  const msgs = door && typeof door.messages === "function" && ids.size ? door.messages().filter(m => ids.has(m.messageId)) : [];
  const nameOf = (id) => { const p = typeof id === "string" && door ? door.get("person", id) : null; return p && p.name ? String(p.name) : "someone"; };
  const out = [];
  const withRegister = msgs.some(m => m.recordType === "cdline" && m.op === "create");
  for (const m of msgs) {
    const d = m.data && typeof m.data === "object" ? m.data : {};
    if (m.recordType === "event") { const mw = markWords(door, d); if (mw) { out.push(mw); continue; } const w = NOTE_WORDS[String(d.what)]; out.push(w ? w(nameOf(d.personId)) : "note in the log"); continue; }
    // B398 (final normal-use round 6): a register line says what it did (drug, amount, place); the stock change saved with it is
    // the same thing on the shelf, so it isn't listed again as "stock"
    if (m.recordType === "cdline" && m.op === "create") { const w = registerLineWords(door, d, nameOf); if (w) { out.push(w); continue; } }
    if (m.recordType === "cddecision" && m.op === "create") { const w = decisionWords(door, d); if (w) { out.push(w); continue; } }
    if (m.recordType === "line" && withRegister) continue;
    if (m.recordType === "person") {
      const p = nameOf(m.recordId);
      if (PERSON_OP[m.op]) { out.push(PERSON_OP[m.op](p)); continue; }
      const fl = Object.keys(d).map(k => PERSON_FIELD[k]).filter(Boolean);
      out.push(`changed ${p}'s ${fl.length ? [...new Set(fl)].join(", ") : "details"}`); continue;
    }
    out.push(CHECK_WORDS[m.recordType] ?? thing(String(m.recordType)));
  }
  const words = [...new Set(out)];
  // what the store lists but this computer doesn't hold any more: the kinds, as before
  return words.length ? words.join(", ") : toCheckWhat(x && x.recordTypes);
}
/** B398: a register line in plain words: “took 1 Morphine 10mg/ml out of Bag 1, lot MX-305 (witness Nora Testnurse)”. The place,
 *  lot and names are the line's own (as they were when it was written, B255/B257), else the records now. Null if it can't be read. */
function registerLineWords(door, d, nameOf) {
  const item = door && typeof door.get === "function" ? door.get("item", String(d.itemId)) : null;
  if (!item || !item.name) return null;
  const n = Math.abs(Number(d.qty));
  if (!Number.isFinite(n)) return null;
  const drug = String(item.name);
  const stock = (id) => (id && door.get("line", String(id))) || null;
  const placeOfLine = (id) => { const l = stock(id); const p = l && door.get("location", String(l.locationId)); return p && p.name ? String(p.name) : ""; };
  const place = String(d.place || placeOfLine(d.fromLineId || d.lineId) || "");
  const to = String(d.toPlace || placeOfLine(d.toLineId) || "");
  const names = d.names && typeof d.names === "object" ? d.names : {};
  const witness = d.witness ? String(names.witness || nameOf(d.witness)) : "";
  const lot = d.lot ? `, lot ${String(d.lot)}` : "";
  const at = place ? ` ${place}` : "";
  let what;
  if (d.kind === "out") what = d.how === "request" ? `asked to take ${n} ${drug} out of${at || " stock"}` : `took ${n} ${drug} out of${at || " stock"}${d.how === "emergency" ? " (emergency)" : ""}`;
  else if (d.kind === "in") what = `received ${n} ${drug}${place ? ` into ${place}` : ""}`;
  else if (d.kind === "moved") what = `moved ${n} ${drug}${place ? ` from ${place}` : ""}${to ? ` to ${to}` : ""}`;
  else if (d.kind === "correction") what = `corrected ${drug}${place ? ` in ${place}` : ""} by ${Number(d.qty) > 0 ? "+" : "−"}${n}`;
  else if (d.kind === "opening") what = `opened the register with ${n} ${drug}${place ? ` in ${place}` : ""}`;
  else return null;
  return `${what}${lot}${witness ? ` (witness ${witness})` : ""}`;
}
/** B398: a doctor's decision on a register line: “approved a register line of Morphine 10mg/ml”. */
function decisionWords(door, d) {
  const l = door && typeof door.get === "function" ? door.get("cdline", String(d.cdlineId)) : null;
  const item = l ? door.get("item", String(l.itemId)) : null;
  const verb = { approve: "approved", refuse: "refused", query: "asked about" }[String(d.decision)];
  return verb ? `${verb} a register line${item && item.name ? ` of ${String(item.name)}` : ""}` : null;
}/** B377 (final normal-use round 4), B385 (round 5): one of this computer's own changes that taking a waiting restore over undoes, in plain
 *  words, saying which way the number goes (never "set back" for a number going up):
 *  “Gauze swabs in Store: Pia Example's restock of 5 is undone: it goes down from 11 to 10”. `x`: the store's entry
 *  (restoreSetsBackHere); `name`: the record's words (“Gauze swabs in Store”); `who`: “your” or “Pia Example's”. */
export function setBackWords(x, name, who) {
  return `${name}: ${who} ${workWhat(x)} is undone${goes(x)}`;
}
/** B385: one of this computer's own changes that taking the restore over keeps (it stays on top of the restore): “Gauze swabs in Store:
 *  Pia Example's restock of 5 stays, on top of the restore: it ends at 35”. */
export function keptWords(x, name, who) {
  const q = qtyOf(x && x.after);
  return `${name}: ${who} ${workWhat(x)} stays, on top of the restore${q !== null ? `: it ends at ${q}` : ""}`;
}
/** B387 (final normal-use round 5): the changes made after the backup that a restore undoes, one line per record, naming each change,
 *  who made it and on which computer, and the record now → after: “Paracetamol 500mg in Store: Nora Testnurse's take-out of 4 on Mara
 *  Example's other computer is undone: it goes up from 414 to 418”. `list`: { x (the store's entry), name (record words), who (a
 *  person's name), where (a computer: “this computer”, “Mara Example's other computer”) }. */
export function undoneWords(list) {
  const by = new Map();
  for (const u of Array.isArray(list) ? list : []) { const k = u.x.recordType + "|" + u.x.recordId; const l = by.get(k); if (l) l.push(u); else by.set(k, [u]); }
  return [...by.values()].map(g => {
    const parts = g.map(u => `${u.who === "your" ? "your" : `${u.who}'s`} ${workWhat(u.x)} on ${u.where}`);
    const said = parts.length > 2 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : parts.join(" and ");
    return `${g[0].name}: ${said} ${parts.length === 1 ? "is" : "are"} undone${goes(g[0].x)}`;
  });
}
/** B403 (final normal-use round 7): a record whose later changes were too many to work out one by one, still named: “Adrenaline in
 *  Store: Nora Testnurse's 3 later changes on this computer weren't worked out one by one: it goes up from 11 to 14”. Each item:
 *  { name, who: [{ who: "your" | name, n, where }], now, after }. */
export function unsureWords(list) {
  return (Array.isArray(list) ? list : []).map(u => {
    const parts = (u.who ?? []).map(w => `${w.who === "your" ? "your" : `${w.who}'s`} ${w.n} later ${w.n === 1 ? "change" : "changes"} on ${w.where}`);
    const said = parts.length > 2 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : parts.join(" and ");
    const n = (u.who ?? []).reduce((a, w) => a + Number(w.n || 0), 0);
    return `${u.name}: ${said} ${n === 1 ? "wasn't" : "weren't"} worked out one by one${goes(u)}. Check which of them still have to be entered again.`;
  });
}
/** Q79 = A (B391, B392): work kept now that the rules will refuse once the restore is taken over (or made), one line each, so it can be
 *  done again right after: “Dr M. Second's count of Calmorin 10mg/ml in Store (50), 9:10, on this computer”. Each item: { x (the
 *  store's entry: door.restoreRefusesHere or the preview's refusedAfter), name (record words), who (“your” or a name), where (a computer),
 *  when (its time) }. A register line says what it did (registerLineWords). */
export function refusedAfterWords(door, list) {
  const nameOf = (id) => { const p = typeof id === "string" && door ? door.get("person", id) : null; return p && p.name ? String(p.name) : "someone"; };
  return (Array.isArray(list) ? list : []).map(u => {
    const x = u.x || {}, d = x.data && typeof x.data === "object" ? x.data : {};
    const who = u.who === "your" ? "your" : `${u.who}'s`;
    const n = Math.abs(Number(d.by));
    let what;
    if (x.recordType === "cdline" && x.op === "create") { const w = registerLineWords(door, d, nameOf); what = w ? `register line “${w}”` : "register line"; }
    else if (x.recordType === "line" && x.op === "count") what = `count of ${u.name} (${Number(d.qty)})`;
    else if (x.recordType === "line" && x.op === "delta") what = d.kind === "restock" ? `restock of ${n} to ${u.name}` : d.kind === "dispense" ? `take-out of ${n} from ${u.name}`
      : d.moveTo ? `move of ${n} out of ${u.name}` : d.moveFrom ? `move of ${n} into ${u.name}` : `stock change of ${n} on ${u.name}`;
    else what = `${changeWords(x.recordType, x.op).replace(/^an? /, "")} (${u.name})`;
    const line = `${who} ${what}${u.when ? `, ${u.when}` : ""}${u.where ? `, on ${u.where}` : ""}`;
    return line.charAt(0).toUpperCase() + line.slice(1);
  });
}
const qtyOf = (r) => (r && typeof r.qty === "number" ? r.qty : null);
/** “restock of 5”, “take-out of 4”, “move of 3 out”, “count of 500”, “change to an item” … */
function workWhat(x) {
  const d = x && x.data && typeof x.data === "object" ? x.data : {};
  const n = Math.abs(Number(d.by));
  return x.recordType === "line" && x.op === "delta"
    ? (d.kind === "restock" ? `restock of ${n}` : d.kind === "dispense" ? `take-out of ${n}` : d.moveTo ? `move of ${n} out` : d.moveFrom ? `move of ${n} in` : `stock change of ${n}`)
    : x.recordType === "line" && x.op === "count" ? `count of ${Number(d.qty)}` : changeWords(x.recordType, x.op).replace(/^an? /, "");
}
/** “: it goes up from 26 to 30” / “: it goes down from 31 to 30” (a stock line's number now → after); nothing for other records. */
function goes(x) {
  const a = qtyOf(x && x.now), b = qtyOf(x && x.after);
  if (a === null || b === null) return x && x.after && x.after.state === "Archived" && x.now && x.now.state !== "Archived" ? ": it is archived" : "";
  return b > a ? `: it goes up from ${a} to ${b}` : b < a ? `: it goes down from ${a} to ${b}` : `: it stays at ${b}`;
}
/** A computer named by who set it up (or, failing that, who made most changes on it): “Mara Example's computer”. B381: the store's
 *  door.computerName, which tells one person's computers apart (“Mara Example's other computer”). */
export function computerName(door, device) {
  if (!device) return "another computer";
  if (door && typeof door.device === "function" && device === door.device()) return "this computer";
  if (door && typeof door.computerName === "function") return door.computerName(device);   // B381: the store tells computers of one person apart
  const msgs = door ? door.messages().filter(m => m.device === device) : [];
  const set = msgs.find(m => m.recordType === "event" && m.data && m.data.what === "this computer set up");
  const count = new Map(); for (const m of msgs) if (m.by && m.by !== "system") count.set(m.by, (count.get(m.by) || 0) + 1);
  const by = set ? String(set.data.personId ?? set.by) : [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const p = by && door.get("person", by);
  return p && p.name ? `${String(p.name)}'s computer` : "another computer";
}
/** B319: a refusal reason of the store in plain words. The store's reasons are mostly plain already; the ones about how a change
 *  is written (ids, marks, data shapes) mean "damaged, or not made by the program" for a nurse. */
const TECHNICAL = /^(a change whose id names another computer|a change under the repair's name not made by the program|a seen mark|a save mark|no message id|no record|no time|not a change|data isn't a record|data nested too deeply|a value that isn't plain data|a format that isn't a format|a time is a number|a change that can't be read)/;
export function plainReason(why) {
  const w = String(why ?? "").trim();
  if (!w) return "no reason given";
  if (/^a change whose id names another computer/.test(w)) return "it claims to come from another computer than the one that wrote it";
  if (TECHNICAL.test(w)) return "it was damaged, or not made by the program";
  return w;
}
/** B319: a person named for the screens: never their raw id when this computer doesn't know them. */
export function personName(door, id) {
  if (id === "system") return "the program";
  const p = door && id ? door.get("person", String(id)) : null;
  return p && p.name ? String(p.name) : "someone not known on this computer";
}
/** B316: the list of things made twice names each copy: its number, or "one without a number" (never a bare "?"). */
export function dupText(door, d) {
  const field = d && d.kind === "item" ? "itemNo" : d && d.kind === "person" ? "staffNo" : null;
  if (!field || !Array.isArray(d.ids) || !/\?/.test(String(d.text))) return String(d && d.text || "");
  const nos = d.ids.map(id => door && door.get(d.kind, String(id))).map(r => (r && r[field] ? String(r[field]) : null));
  const known = nos.filter(Boolean), none = nos.length - known.length;
  const words = [known.join(", "), none ? `${none === 1 ? "one" : none} without a number` : ""].filter(Boolean).join(" and ");
  return String(d.text).replace(/ \([^()]*\?[^()]*\)/, ` (${words})`);
}
/** Q78 = A (B399): what a Restock did, for its message. `r`: inventory.restock's answer; `o`: { amount, item, place, wasLot, wasExpiry,
 *  date (a calendar date in words) }. The same lot: “Restocked 30 · Gauze now 60”. A new lot or expiry: “Restocked 30 · New lot G-2: a
 *  second line in Store (main), now 30”, or “… added to its line in Store (main), now 45” when that lot already had a line there. */
const NTH = ["", "a first", "a second", "a third", "a fourth", "a fifth", "a sixth", "a seventh", "an eighth", "a ninth", "a tenth"];
export function restockDone(r, o) {
  if (!r || typeof r !== "object" || !r.newLot) return `Restocked ${o.amount} · ${o.item} now ${r && typeof r === "object" ? r.qty : r}`;
  const lotNew = String(r.lot ?? "").trim().toLowerCase() !== String(o.wasLot ?? "").trim().toLowerCase();
  const what = lotNew ? (r.lot ? `New lot ${r.lot}` : "No lot number") : `New expiry ${r.expiry ? (o.date ? o.date(r.expiry) : r.expiry) : "(none)"}`;
  const where = r.made ? `${NTH[r.lines] ?? "a new"} line in ${o.place}` : `added to its line in ${o.place}`;
  return `Restocked ${o.amount} · ${what}: ${where}, now ${r.qty}`;
}

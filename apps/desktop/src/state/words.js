// B263: the screens never show the program's own record words (“line create”, “cdline”) or computer ids (“mac-51f22c0b98”):
// these turn them into plain words. Activity has its own, longer table of the same words.
const THING = { item: "item", line: "stock line", location: "place", person: "person", case: "case", department: "department", category: "category", course: "course",
  stocktake: "stock take", cdline: "register line", cddecision: "register decision", importwait: "import row", training: "training record", settings: "settings",
  event: "note in the log", bag: "bag", restorehold: "restore" };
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
/** A computer named by who set it up (or, failing that, who made most changes on it): “Mara Example's computer”. */
export function computerName(door, device) {
  if (!device) return "another computer";
  if (door && typeof door.device === "function" && device === door.device()) return "this computer";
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

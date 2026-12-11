import { useMemo, useState } from "react";
import { todayIn, formatCalendarDate, formatTimeIn, isCalendarDate, visibleFields, mayseePinAlerts, PRIVATE_PERSON_FIELDS, maySeeLibrary } from "@md/core";
import Icon from "../components/Icon.jsx";
import { markWords } from "../state/words.js";

// F4 — Activity: one log for all REACH apps, newest first, old → new, read-only.
// The entries come from door.log() (worked out from the change messages). This screen only puts them into words.

const AREAS = [["all", "Everything"], ["Inventory", "Inventory"], ["People", "People"], ["Settings", "Settings"], ["Library", "Library"], ["EDP", "EDP"]];
const KIND = { item: "item", line: "stock line", location: "place", person: "person", case: "case", department: "department", category: "category", course: "course", stocktake: "stock take", cdline: "register line", cddecision: "register decision", importwait: "import row", training: "training", settings: "", libfolder: "folder", libitem: "file", libedition: "edition" };
const FIELD = { qty: "quantity", required: "required", expiry: "expiry", lot: "lot", name: "name", job: "job", level: "level", state: "state",
  itemId: "item", locationId: "place", category: "category", unit: "unit", kind: "kind", staffNo: "staff number", itemNo: "item number",
  controlled: "controlled drug", cdRight: "doctor's right", caseNo: "case number", baseName: "base name", country: "country", timeZone: "time zone",
  dateStyle: "date style", dayShift: "day shift", nightShift: "night shift", departmentId: "department", categoryId: "category", validMonths: "valid for (months)",
  profession: "profession", medicalCode: "medical code", headDoctor: "Head Doctor", controlledNote: "reason", status: "status", completedOn: "completed on", expires: "expires", courseId: "course", personId: "person",
  folderId: "folder", parentId: "inside", url: "web address", ownerId: "owner", checkBy: "check by", source: "source", licence: "licence", pinned: "pinned for all" };
const PAGE = 100;

// B171 (Q61 = A): email, phone, staff number and medical code only for Manage level and the person themself; PIN alerts only for
// the doctor concerned and the Head Doctor; a person deleted as a mistake keeps only the name ("details removed")
const PRIVATE = new Set(PRIVATE_PERSON_FIELDS);
const PIN_EVENTS = new Set(["wrong PIN", "PIN approval paused", "PIN reset", "PIN reset seen"]);
const HIDDEN = "(only Manage level and the person see this)";
// Q69 = A (B214): notes about a person's sign-in (signed in, wrong password, sign-in paused or lifted, one-time password given,
// own password chosen) and PIN (being set, set, changed): below Manage level only the person's own; Manage level sees all; the
// Head Doctor also sees the PIN notes of doctors
const ACCOUNT_EVENTS = new Set(["signed in", "wrong password", "sign-in paused", "sign-in pause lifted", "one-time password given", "own password chosen", "PIN being set", "PIN set", "PIN changed"]);
const PIN_NOTES = new Set(["PIN being set", "PIN set", "PIN changed"]);
export function mayseeAccountNote(me, what, about, heads) {
  if (!ACCOUNT_EVENTS.has(what)) return true;
  if (!me || me.state !== "Active") return false;
  return me.level === "Manage" || about === me.id || (PIN_NOTES.has(what) && heads.includes(me.id));
}
// MD5: stars are personal and the PDF copies and words are the program's own work: neither is a "change" to show.
// A first edition is already said by "added file".
const libraryNoise = (e) => e.recordType === "libstar" || e.recordType === "libextra" || (e.recordType === "libedition" && e.op === "create" && !e.data?.basedOn);
export function privateView(entries, me, heads) {
  const all = entries.filter(e => !libraryNoise(e)).map(e => (e.recordType === "libitem" && e.changes.some(c => c.field === "pinOrder") ? { ...e, changes: e.changes.filter(c => c.field !== "pinOrder") } : e));
  if (!me) return all;
  const library = maySeeLibrary(me);          // F20.9 (B477): no Library, no Library lines
  return all.filter(e => library || !String(e.recordType).startsWith("lib")).filter(e => !(e.recordType === "event" && PIN_EVENTS.has(String(e.data?.what)) && !mayseePinAlerts(me, String(e.data?.personId ?? ""), heads)))
    .filter(e => e.recordType !== "event" || mayseeAccountNote(me, String(e.data?.what), String(e.data?.personId ?? ""), heads))
    .map(e => {
      if (e.recordType !== "person") return e;
      const sees = visibleFields(me, { id: e.recordId });
      let x = e;
      if (e.changes.some(c => PRIVATE.has(c.field) && !sees.has(c.field))) x = { ...x, changes: x.changes.map(c => PRIVATE.has(c.field) && !sees.has(c.field) ? { ...c, from: HIDDEN, to: HIDDEN } : c) };
      if (e.op === "delete" && e.was) x = { ...x, was: { ...(e.was.name !== undefined ? { name: e.was.name } : {}), details: "removed" } };
      return x;
    });
}

export default function Activity({ door, tick, timeZone, dateStyle, me = null, register = null }) {
  const [area, setArea] = useState("all");
  const [rec, setRec] = useState(null);          // { type, id }: the history of one record (follows the ID, F4.2)
  const [shown, setShown] = useState(PAGE);
  const heads = register ? register.heads().map(p => p.id) : [];
  const all = useMemo(() => privateView(door.log(), me, heads), [door, tick, me, heads.join("|")]);   // eslint-disable-line react-hooks/exhaustive-deps
  const entries = all.filter(e => (area === "all" || e.area === area) && (!rec || (e.recordType === rec.type && e.recordId === rec.id)));
  const w = useMemo(() => words(door, all, dateStyle), [door, all, dateStyle]);
  const when = (at) => `${formatCalendarDate(todayIn(timeZone, at), dateStyle === "short" ? "short" : "long")}, ${formatTimeIn(at, timeZone)}`;

  return (
    <div className="activity">
      <div className="seg" role="group" aria-label="Show">
        {AREAS.filter(([id]) => id !== "Library" || !me || maySeeLibrary(me)).map(([k, l]) => <button key={k} type="button" data-area={k} aria-pressed={area === k} onClick={() => { setArea(k); setShown(PAGE); }}>{l}</button>)}
      </div>
      {rec ? (
        <div className="history-bar" data-testid="history">
          <span>History of <b>{w.name(rec.type, rec.id)}</b>, under every name it has had</span>
          <button type="button" className="btn small" onClick={() => setRec(null)}>Show everything</button>
        </div>
      ) : null}
      <section className="panel feed">
        <div className="panel-head"><div><h2>All changes</h2><p className="muted">Newest first · times in base time</p></div></div>
        {entries.length === 0 ? (
          <p className="empty" data-testid="log-empty">{area === "EDP"
            ? "Nothing from EDP yet. EDP's changes appear here once the shared server joins the apps (REACH SD2)."
            : "Nothing here yet."}</p>
        ) : (
          <LogList entries={entries.slice(0, shown)} w={w} when={when} open={(e) => setRec({ type: e.recordType, id: e.recordId })} />
        )}
        {entries.length > shown ? <button type="button" className="btn more" onClick={() => setShown(s => s + PAGE)}>Show {Math.min(PAGE, entries.length - shown)} more</button> : null}
        <p className="lock" data-testid="log-lock"><Icon name="lock" width={13} /> Nobody can edit or delete log entries, Manage level included.</p>
      </section>
    </div>
  );
}

/** The entries in plain words (F4); also used for an item's stock movements (F8.1). */
export function LogList({ entries, w, when, open, testid = "log" }) {
  return (
          <ol className="log" data-testid={testid}>
            {entries.map(e => (
              <li key={e.messageId} className={`entry${e.op === "delete" ? " del" : ""}`} data-op={e.op} data-record={e.recordId}>
                <span className="ic"><Icon name={e.op === "delete" ? "trash" : "clock"} width={15} /></span>
                <div className="tx">
                  <span className={`tagapp a-${String(e.area).toLowerCase()}`}>{String(e.area).toUpperCase()}</span>
                  <span className="what">{w.sentence(e, () => open(e))}</span>
                  {e.op === "delete" && e.was ? <span className="was" data-testid="was">What was there: {Object.entries(e.was).map(([k, v]) => `${w.field(k)} ${w.value(k, v)}`).join(" · ")}</span> : null}
                  {e.op !== "create" && e.changes.length ? (
                    <span className="changes">{e.changes.filter(c => !(c.field === "state" && (e.recordType === "item" || e.recordType === "line"))).map(c => (   // “deleted”, “removed” already say it
                      <span key={c.field} className="oldnew" data-field={c.field}>{w.field(c.field)}: {w.value(c.field, c.from)} → {w.value(c.field, c.to)}</span>
                    ))}</span>
                  ) : null}
                  <span className="src">{w.who(e.by)} · {when(e.at)}{e.app && e.app !== "MD" ? ` · from ${e.app}` : ""}</span>
                </div>
              </li>
            ))}
          </ol>
  );
}

// Plain words for an entry. Names are looked up by ID now, so a renamed item shows its current name everywhere (F4.2).
// here: the item whose own page shows this log (Q92 = A, 7 Dec 2026): its name is the page heading, so a line says “this item” or
// “stock line in Store” instead of repeating the (often long) name
export function words(door, log, dateStyle = "long", here = null) {
  // The last name each record had, from the log itself: a record deleted for good still has a name in its history.
  const lastName = new Map();
  for (let i = log.length - 1; i >= 0; i--) {
    const e = log[i];
    const n = e.changes.find(c => c.field === "name")?.to ?? e.was?.name;
    if (n) lastName.set(e.recordType + "|" + e.recordId, String(n));
  }
  const person = (id) => door.get("person", id);
  const name = (type, id, fallback) => {
    if (here && type === "item" && id === here) return "this item";
    if (here && type === "line") { const l = door.get("line", id) || fallback; if (l && l.itemId === here) return String(door.get("location", l.locationId)?.name ?? "?"); }
    if (type === "settings") return "the base settings";
    if (type === "line") {
      const l = door.get("line", id) || fallback;
      if (!l) return "a stock line";
      return `${door.get("item", l.itemId)?.name ?? "?"} in ${door.get("location", l.locationId)?.name ?? "?"}`;
    }
    const r = door.get(type, id) || fallback;
    if (r && r.name) return String(r.name);
    if (lastName.has(type + "|" + id)) return lastName.get(type + "|" + id);
    return r && r.caseNo ? String(r.caseNo) : `${KIND[type] || type} ${id.slice(0, 6)}`;
  };
  const who = (by) => by === "demo" ? "DEMO data" : by === "setup" ? "Set-up" : by === "system" ? "The program" : person(by)?.name ? String(person(by).name) : lastName.get("person|" + by) ?? String(by);
  const field = (k) => FIELD[k] || k;
  const value = (k, v) => {
    if (v === null || v === undefined || v === "") return "—";
    if (typeof v === "boolean") return v ? "yes" : "no";
    if (k === "itemId") return String(door.get("item", v)?.name ?? v);
    if (k === "locationId") return String(door.get("location", v)?.name ?? v);
    if (k === "departmentId") return String(door.get("department", v)?.name ?? lastName.get("department|" + v) ?? v);
    if ((k === "completedOn" || k === "expires") && isCalendarDate(v)) return formatCalendarDate(v, dateStyle === "short" ? "short" : "long");   // F15: plain dates read as dates
    if (k === "folderId" || k === "parentId") return String(door.get("libfolder", v)?.name ?? lastName.get("libfolder|" + v) ?? v);
    if (k === "ownerId") return String(person(v)?.name ?? lastName.get("person|" + v) ?? v);
    if (k === "checkBy" && isCalendarDate(v)) return formatCalendarDate(v, dateStyle === "short" ? "short" : "long");
    if (k === "courseId") return String(door.get("course", v)?.name ?? lastName.get("course|" + v) ?? v);
    if (k === "personId") return String(person(v)?.name ?? lastName.get("person|" + v) ?? v);
    if (k === "categoryId") return String(door.get("category", v)?.name ?? lastName.get("category|" + v) ?? v);
    return String(v);
  };
  const sentence = (e, open) => {
    const hereLine = here && e.recordType === "line" && (door.get("line", e.recordId) || e.was)?.itemId === here;
    // on the item's own page: "added stock line in Bag 1", "took 2 from Bag 1" (never "from in Bag 1")
    const k0 = here && e.recordType === "item" && e.recordId === here ? "" : hereLine ? `${KIND.line ?? "stock line"} in` : KIND[e.recordType] ?? e.recordType;
    const kind = k0 ? k0 + " " : "";
    const link = <button type="button" className="reclink" onClick={open} title="Show the history of this record">{name(e.recordType, e.recordId, e.was)}</button>;
    if (e.recordType === "event") {
      const about = e.data.personId ? name("person", String(e.data.personId)) : "";
      // B397 (final normal-use round 6): which computer, by the entry's own device (B381 names): never “this computer” for another one
      const pc = () => (!e.device ? null : e.device === door.device() ? "this computer" : typeof door.computerName === "function" ? door.computerName(e.device) : "another computer");
      if (e.data.what === "one-time password given") return <>gave {about} a one-time password{pc() ? ` on ${pc()}` : ""}</>;
      if (e.data.what === "this computer set up") return <>set up {pc() ?? "a computer"}</>;
      // B325: the doctor started setting a new PIN here; without a "PIN set" / "PIN changed" after it the PIN was not stored
      if (e.data.what === "PIN being set") {
        const who = String(e.data.personId ?? e.by);
        const done = door.messages().some(m => m.messageId !== e.messageId && m.recordType === "event" && (m.data?.what === "PIN set" || m.data?.what === "PIN changed") && String(m.data?.personId ?? m.by) === who && m.device === e.device && Number(m.at) >= Number(e.at));
        return <>started setting a new PIN (on {e.device && e.device === door.device() ? "this computer" : "that computer"}){done ? "" : <span data-testid="pin-not-stored">: it wasn't finished, so the new PIN was not stored</span>}</>;
      }
      if (e.data.what === "restored a backup") return <>restored the backup made {String(e.data.made ?? "")}: {Number(e.data.records)} {Number(e.data.records) === 1 ? "record" : "records"} set back; every earlier entry is still here</>;
      // Q73 = A: who printed (or saved) the controlled-drug register, which drugs, which period
      if (e.data.what === "printed the controlled-drug register") {
        const drugs = Array.isArray(e.data.itemIds) ? e.data.itemIds.map(id => name("item", String(id))).join(", ") : "";
        const day = (d) => isCalendarDate(d) ? formatCalendarDate(d, dateStyle === "short" ? "short" : "long") : null;
        const how = e.data.how === "csv" ? "saved as a spreadsheet" : e.data.how === "pdf" ? "saved as a PDF" : "printed";
        const n = Number(e.data.lines);
        return <>{how} the controlled-drug register{drugs ? ` of ${drugs}` : ""}, {day(e.data.from) ?? "from the first line"} to {day(e.data.to) ?? "the last"}{Number.isFinite(n) ? ` (${n} ${n === 1 ? "line" : "lines"})` : ""}</>;
      }
      { const mw = markWords(door, e.data); if (mw) return <span data-testid="mark-note">{mw}</span>; }   // Q80: who asked, who approved
      if (e.data.what === "imported a stock list") return <>imported the stock list {String(e.data.file)}: {Number(e.data.lines)} {Number(e.data.lines) === 1 ? "line" : "lines"} loaded, {Number(e.data.waiting)} waiting for a doctor</>;
      return <>{String(e.data.what)}{about ? ` (${about})` : ""}</>;
    }
    // F11.1: a stock take never changes; a message that tried to is kept in the log, and says it was ignored
    if (e.recordType === "stocktake" && e.op !== "create") return <>tried to change stock take {link}: ignored, a stock take never changes</>;
    // F12: the register. Lines and decisions never change; an attempt is kept and says it was ignored.
    if ((e.recordType === "cdline" || e.recordType === "cddecision") && e.op !== "create") return <>tried to change the controlled-drug register: ignored, register lines never change</>;
    if (e.recordType === "importwait") {
      if (e.op === "create") return <>{String(e.data.item)} from {String(e.data.file)} waits for a doctor ({Number(e.data.qty)})</>;
      return <>decided {String(door.get("importwait", e.recordId)?.item ?? "an import row")}: {e.data.decided === "controlled" ? "a controlled drug, into the register" : "not a controlled drug, loaded as ordinary stock"}</>;
    }
    // MD5 (F20.6): a new edition names its file and what changed
    if (e.recordType === "libedition") {
      const id = String(door.get("libedition", e.recordId)?.itemId ?? e.data.itemId ?? "");
      return <>added a new edition of {name("libitem", id)}{e.data.note ? `: ${String(e.data.note)}` : ""}</>;
    }
    // F15: training records read as sentences about the course and the person
    if (e.recordType === "training") {
      const t = door.get("training", e.recordId) ?? e.was ?? {};
      const course = String(door.get("course", String(t.courseId ?? e.data.courseId))?.name ?? "a course"), whom = who(String(t.personId ?? e.data.personId));
      if (e.op === "create") return <>assigned {course} to {whom}</>;
      if (e.op === "set" && e.data.completedOn) {
        const before = e.changes.find(c => c.field === "status")?.from;
        return <>{before === "required" || before === "in progress" ? "completed" : "renewed"} {course} for {whom}</>;
      }
    }
    if (e.recordType === "cdline") {
      const d = e.data, drug = String(door.get("item", String(d.itemId))?.name ?? "a controlled drug"), w = d.witness ? ` (witness ${who(String(d.witness))})` : "";
      if (d.kind === "opening") return <>opened the register for {drug}: {Number(d.qty)}{w}</>;
      if (d.kind === "in") return <>received {Number(d.qty)} {drug} into the register{w}</>;
      if (d.kind === "moved") return <>moved {Number(d.qty)} {drug}: {String(d.reason)}{w}</>;
      if (d.kind === "correction") return <>corrected the register for {drug}: {Number(d.qty) > 0 ? "+" : ""}{Number(d.qty)}{w}</>;
      if (d.how === "request") return <>asked {who(String(d.askedDoctor))} to approve taking out {Number(d.qty)} {drug}{w}</>;
      if (d.how === "emergency") return <>took out {Number(d.qty)} {drug} as an emergency, waiting for a doctor{w}</>;
      if (d.how === "pin") return <>took out {Number(d.qty)} {drug}, approved in the room by {who(String(d.doctor))}{w}</>;
      return <>took out {Number(d.qty)} {drug} as a doctor{w}</>;
    }
    if (e.recordType === "cddecision") {
      const l = door.get("cdline", String(e.data.cdlineId)), drug = l ? String(door.get("item", String(l.itemId))?.name ?? "") : "";
      const what = l ? `${Number(l.qty)} ${drug} for ${who(String(l.createdBy))}` : "a register line";
      if (e.data.decision === "approve") return <>approved {l?.how === "emergency" ? "afterwards the emergency of " : "taking out "}{what}</>;
      if (e.data.decision === "refuse") return <>refused taking out {what}</>;
      return <>asked about {what}: “{String(e.data.note ?? "")}”</>;
    }
    switch (e.op) {
      case "create": return e.recordType === "stocktake" ? <>froze a stock take: {link} ({Array.isArray(e.data.lines) ? e.data.lines.length : 0} lines)</> : <>added {kind}{link}</>;
      case "set": return <>changed {kind}{link}</>;
      case "delta": {
        const by = Number(e.data.by);
        // F8.2: a move is a take here and an add there; both say where the stock went or came from
        const placeOf = (lineId) => { const l = door.get("line", String(lineId)); return l ? String(door.get("location", l.locationId)?.name ?? "?") : "another place"; };
        if (e.data.moveTo) return <>moved {Math.abs(by)} from {link} to {placeOf(e.data.moveTo)}</>;
        if (e.data.moveFrom) return <>{Math.abs(by)} moved in to {link} from {placeOf(e.data.moveFrom)}</>;
        if (e.data.cdline) return <>{by < 0 ? "took" : "added"} {Math.abs(by)} {by < 0 ? "from" : "to"} {link} (controlled-drug register)</>;
        // Q78 = A: a restock that came as a new lot or expiry says so, old → new (the lot and expiry of the line it was pressed on → its own)
        if (e.data.kind === "restock" && ("lotFrom" in e.data || "expiryFrom" in e.data)) {
          const lx = (lot, exp) => `${lot ? `lot ${String(lot)}` : "no lot number"}${exp ? `, expires ${isCalendarDate(exp) ? formatCalendarDate(exp, dateStyle === "short" ? "short" : "long") : String(exp)}` : ""}`;
          return <>restocked {Math.abs(by)} to {link} as a new lot: {lx(e.data.lotFrom, e.data.expiryFrom)} → {lx(e.data.lot, e.data.expiry)}</>;
        }
        if (e.data.kind === "restock") return <>restocked {Math.abs(by)} to {link}</>;
        if (e.data.kind === "dispense") return <>took out {Math.abs(by)} from {link}</>;
        return <>{by < 0 ? "took" : "added"} {Math.abs(by)} {by < 0 ? "from" : "to"} {link}</>;
      }
      case "count": return e.changes.some(c => c.field === "qty") ? <>counted {link}</> : <>counted {link}: the same as before</>;
      case "archive": return e.recordType === "item" ? <>deleted {kind}{link}</> : e.recordType === "line" ? <>removed {kind}{link}</> : <>archived {kind}{link}</>;
      case "restore": return <>brought back {kind}{link}</>;
      // B209: a delete the rules turned into an archive (the person is named in the data, e.g. on a register line): she is kept
      case "delete": return door.get(e.recordType, e.recordId) ? <>archived {kind}{link} <span className="muted" data-testid="was-delete">(was a delete: kept, because the data names this person)</span></> : <>deleted {kind}{link} for good{e.data.reason === "mistake" ? " (a mistake, within 24 hours)" : ""}</>;
      default: return <>{e.op} {kind}{link}</>;
    }
  };
  return { name, who, field, value, sentence };
}

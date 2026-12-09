import { useEffect, useState } from "react";
import { can, programName, LEVELS, COUNTRIES, PROFESSIONS, formatCalendarDate, todayIn, mayApprove, needsMedicalCode, isClinical, sizeWords } from "@md/core";
import Icon from "../components/Icon.jsx";
import BackupImport from "./BackupImport.jsx";
import SharePanel from "../components/SharePanel.jsx";
import ModeSwitch from "../components/ModeSwitch.jsx";
import Dialog from "../components/Dialog.jsx";
import MyPin, { needsMyPin } from "../components/MyPin.jsx";
import { archiveWords } from "../state/archiveWords.js";

// Settings (F5) and People and access (F2). Everyone may look at the base's settings and lists; only Manage level
// changes them, and only Manage level sees People and access (Q23 = C). Every rule is checked again where the
// change is saved (SettingsStore, Accounts), not only here.

export default function Settings({ me, accounts, store, door, tick, toast, backups, register, inventory, timeZone, dateStyle }) {
  const edit = can(me.level, "changeSettings");
  return (
    <div className="settings">
      {edit ? null : <div className="lockm" data-testid="settings-readonly"><Icon name="lock" width={14} /> Only Manage level changes settings. You can look.</div>}
      {store.base() ? null : <div className="form-err" data-testid="base-unset">The base's settings aren't set yet. Until they are, dates follow this computer's own time zone.</div>}
      <div className="setgrid">
        <BaseForm me={me} store={store} edit={edit} toast={toast} tick={tick} />
        <div className="setcol">
          <ListPanel kind="department" title="Departments" me={me} store={store} edit={edit} toast={toast} tick={tick} />
          <ListPanel kind="category" title="Inventory categories" me={me} store={store} edit={edit} toast={toast} tick={tick} />
          <ListPanel kind="course" title="Courses" me={me} store={store} edit={edit} toast={toast} tick={tick} />
          <ListPanel kind="bag" title="Bags" me={me} store={store} edit={edit} toast={toast} tick={tick} />
        </div>
      </div>
      {can(me.level, "seePeopleAccess") ? <PeopleAccess me={me} accounts={accounts} tick={tick} toast={toast} register={register} /> : null}
      {edit ? <ModeSwitch /> : null}
      <SharePanel door={door} tick={tick} toast={toast} timeZone={timeZone} dateStyle={dateStyle} edit={edit} me={me} />
      <LibrarySize />
      {can(me.level, "changeSettings") && backups ? <BackupImport me={me} store={backups} tick={tick} toast={toast} door={door} inventory={inventory} accounts={accounts} timeZone={timeZone} dateStyle={dateStyle} /> : null}
    </div>
  );
}

// Run a change; a refusal shows in the panel it came from, a failed save as a red message (F3.6).
function useRun(toast) {
  const [refusal, setRefusal] = useState("");
  const run = async (fn) => {
    setRefusal("");
    try { await fn(); return true; }
    catch (e) { const msg = String(e.message || e); if (/^Not saved/.test(msg)) toast(msg, "danger"); else setRefusal(msg); return false; }
  };
  return [refusal, run, setRefusal];
}

const ZONES = (() => { try { return Intl.supportedValuesOf("timeZone"); } catch { return COUNTRIES.map(c => c.timeZone); } })();
const offsetOf = (tz) => { try { return new Intl.DateTimeFormat("en-GB", { timeZone: tz, timeZoneName: "shortOffset" }).formatToParts(new Date()).find(p => p.type === "timeZoneName")?.value.replace("GMT", "UTC") || ""; } catch { return ""; } };

function BaseForm({ me, store, edit, toast, tick }) {
  const cur = store.base();
  const fromStore = () => ({ programName: programName(cur), baseName: String(cur?.baseName ?? ""), country: String(cur?.country ?? ""), timeZone: String(cur?.timeZone ?? ""), dateStyle: String(cur?.dateStyle ?? "long"), dayShift: String(cur?.dayShift ?? ""), nightShift: String(cur?.nightShift ?? "") });
  const [v, setV] = useState(fromStore);
  // B393 (final normal-use round 6): what the form showed when it was opened (or last followed the store). Only the fields typed
  // against it are saved, so a setting another Manager changed meanwhile isn't sent back with the old value.
  const [opened, setOpened] = useState(fromStore);
  const [refusal, run] = useRun(toast);
  const [saved, setSaved] = useState(false);
  const stored = fromStore();
  const dirty = Object.keys(v).some(k => v[k] !== stored[k]);
  // Follow changes from other computers, and show what was stored after a save (a shift typed with "-" is stored with "–").
  // B393: while something is typed, the fields not typed in still follow (so the form shows another Manager's change).
  useEffect(() => {
    const now = fromStore();
    if (!dirty || saved) { setV(now); setOpened(now); return; }
    setV(o => Object.fromEntries(Object.keys(o).map(k => [k, o[k] === opened[k] ? now[k] : o[k]])));
    setOpened(now);
  }, [tick, saved]);
  const countries = store.countries();   // B59: the built-in ones plus those Management added
  const set = (k) => (e) => { setSaved(false); const val = e.target.value; setV(o => k === "country" ? { ...o, country: val, timeZone: countries.find(c => c.code === val)?.timeZone || o.timeZone } : { ...o, [k]: val }); };
  const sample = todayIn(v.timeZone && ZONES.includes(v.timeZone) ? v.timeZone : "UTC");
  return (
    <section className="panel" data-testid="base-settings">
      <div className="panel-head"><div><h2>Country and base</h2><p className="muted">Every country thing is a setting. “Today” and every expiry follow this time zone.</p></div></div>
      <form className="form" onSubmit={async (e) => { e.preventDefault(); if (await run(() => store.saveBase(me, v, opened))) setSaved(true); }}>
        <label className="field"><span>Program name</span><input id="set-program" value={v.programName} onChange={set("programName")} disabled={!edit} aria-label="Program name" /><small className="hint">Shown in the menu, the sign-in screen and the window title.</small></label>
        <label className="field"><span>Base name</span><input id="set-base" value={v.baseName} onChange={set("baseName")} disabled={!edit} aria-label="Base name" /></label>
        <div className="form-grid">
          <label className="field"><span>Country</span>
            <select id="set-country" value={v.country} onChange={set("country")} disabled={!edit} aria-label="Country">
              {v.country ? null : <option value="">Pick…</option>}
              {countries.map(c => <option key={c.code} value={c.code}>{c.name}</option>)}
            </select></label>
          <label className="field wide"><span>Time zone</span>
            <select id="set-tz" value={v.timeZone} onChange={set("timeZone")} disabled={!edit} aria-label="Time zone">
              {v.timeZone ? null : <option value="">Pick…</option>}
              {ZONES.map(z => <option key={z} value={z}>{z.replace(/_/g, " ")} ({offsetOf(z)})</option>)}
            </select></label>
          <label className="field"><span>Date style</span>
            <select id="set-ds" value={v.dateStyle} onChange={set("dateStyle")} disabled={!edit} aria-label="Date style">
              <option value="long">{formatCalendarDate(sample, "long")}</option>
              <option value="short">{formatCalendarDate(sample, "short")}</option>
            </select></label>
          <label className="field"><span>Day shift</span><input id="set-day" value={v.dayShift} onChange={set("dayShift")} disabled={!edit} aria-label="Day shift" placeholder="07:00–19:00" /></label>
          <label className="field"><span>Night shift</span><input id="set-night" value={v.nightShift} onChange={set("nightShift")} disabled={!edit} aria-label="Night shift" placeholder="19:00–07:00" /></label>
        </div>
        {refusal ? <div className="form-err" role="alert" data-testid="refusal">{refusal}</div> : null}
        {edit ? <div className="row"><button type="submit" className="btn primary" disabled={!dirty}>Save</button>
          {dirty ? <button type="button" className="btn" onClick={() => { setV(stored); setOpened(stored); }}>Undo changes</button> : saved ? <span className="saved" data-testid="saved">Saved</span> : null}</div> : null}
      </form>
      {edit ? <AddCountry me={me} store={store} toast={toast} /> : null}
    </section>
  );
}

// B59: a country not in the list is added here (code, name, time zone), never in the code.
function AddCountry({ me, store, toast }) {
  const [open, setOpen] = useState(false);
  const [c, setC] = useState({ code: "", name: "", timeZone: "" });
  const [refusal, run, setRefusal] = useRun(toast);
  if (!open) return <button type="button" className="btn small" style={{ alignSelf: "flex-start" }} onClick={() => setOpen(true)}>Country not in the list? Add it</button>;
  const set = (k) => (e) => { setRefusal(""); const val = e.target.value; setC(o => ({ ...o, [k]: val })); };
  return (
    <form className="form" data-testid="add-country" onSubmit={async (e) => { e.preventDefault(); if (await run(() => store.addCountry(me, c))) { setOpen(false); setC({ code: "", name: "", timeZone: "" }); toast("Country added. Pick it above and save."); } }}>
      <div className="form-grid">
        <label className="field"><span>Code</span><input value={c.code} onChange={set("code")} aria-label="Country code" placeholder="CL" maxLength={2} /></label>
        <label className="field"><span>Name</span><input value={c.name} onChange={set("name")} aria-label="Country name" placeholder="Chile" /></label>
        <label className="field wide"><span>Time zone</span><select value={c.timeZone} onChange={set("timeZone")} aria-label="Country time zone"><option value="">Pick…</option>{ZONES.map(z => <option key={z} value={z}>{z.replace(/_/g, " ")} ({offsetOf(z)})</option>)}</select></label>
      </div>
      {refusal ? <div className="form-err" role="alert" data-testid="refusal">{refusal}</div> : null}
      <div className="row"><button type="submit" className="btn primary">Add country</button><button type="button" className="btn" onClick={() => setOpen(false)}>Cancel</button></div>
    </form>
  );
}

function ListPanel({ kind, title, me, store, edit, toast, tick }) {
  void tick;
  const [refusal, run] = useRun(toast);
  const [showArchived, setShowArchived] = useState(false);
  const [adding, setAdding] = useState(""); const [months, setMonths] = useState("12");
  const [renaming, setRenaming] = useState(null);      // { id, name, months }
  const all = store.entries(kind);
  const shown = all.filter(e => showArchived || e.state === "Active");
  const archivedCount = all.length - all.filter(e => e.state === "Active").length;
  const word = store.word(kind);
  return (
    <section className="panel" data-testid={`list-${kind}`}>
      <div className="panel-head"><h2>{title}</h2>
        {archivedCount ? <label className="check inline small"><input type="checkbox" checked={showArchived} onChange={e => setShowArchived(e.target.checked)} aria-label={`Show archived ${title.toLowerCase()}`} /><span>Show archived ({archivedCount})</span></label> : null}</div>
      <ul className="entries">
        {shown.map(e => {
          const archived = e.state !== "Active";
          const uses = store.uses(kind, e.id);
          return (
            <li key={e.id} className={archived ? "archived" : ""} data-entry={e.id}>
              {renaming && renaming.id === e.id ? (
                <form className="rename" onSubmit={async (ev) => { ev.preventDefault();
                  const ok = await run(async () => { await store.rename(me, kind, e.id, renaming.name); if (kind === "course" && Number(renaming.months) !== Number(e.validMonths)) await store.setCourseMonths(me, e.id, Number(renaming.months)); });
                  if (ok) setRenaming(null); }}>
                  <input value={renaming.name} onChange={ev => setRenaming(r => ({ ...r, name: ev.target.value }))} aria-label={`New name for ${e.name}`} autoFocus />
                  {kind === "course" ? <label className="months"><input type="number" min="1" max="120" value={renaming.months} onChange={ev => setRenaming(r => ({ ...r, months: ev.target.value }))} aria-label={`Months valid for ${e.name}`} /> months</label> : null}
                  <button type="submit" className="btn small primary">Save</button><button type="button" className="btn small" onClick={() => setRenaming(null)}>Cancel</button>
                </form>
              ) : (<>
                <span className="en">{String(e.name)}
                  <small className="uses">{kind === "course" ? `valid ${Number(e.validMonths)} month${Number(e.validMonths) === 1 ? "" : "s"} · ` : ""}{archived ? "archived" : uses.length ? `used by ${uses.length}` : "not used"}</small></span>
                {edit ? <span className="acts">
                  {archived ? <button type="button" className="btn small" onClick={() => run(() => store.restore(me, kind, e.id))}>Restore</button> : (<>
                    <button type="button" className="btn small" onClick={() => setRenaming({ id: e.id, name: String(e.name), months: String(e.validMonths ?? "") })}>{kind === "course" ? "Change" : "Rename"}</button>
                    <button type="button" className="btn small" onClick={() => run(() => store.archive(me, kind, e.id))}>Archive</button>
                    <button type="button" className="btn small danger" onClick={() => run(() => store.delete(me, kind, e.id))}>Delete</button>
                  </>)}
                </span> : null}
              </>)}
            </li>
          );
        })}
        {shown.length === 0 ? <li className="none">None yet.</li> : null}
      </ul>
      {refusal ? <div className="form-err" role="alert" data-testid="refusal">{refusal}</div> : null}
      {edit ? (
        <form className="addrow" onSubmit={async (ev) => { ev.preventDefault(); if (await run(() => store.add(me, kind, adding, kind === "course" ? { validMonths: Number(months) } : {}))) setAdding(""); }}>
          <input value={adding} onChange={ev => setAdding(ev.target.value)} placeholder={`Add a ${word}…`} aria-label={`New ${word}`} />
          {kind === "course" ? <label className="months"><input type="number" min="1" max="120" value={months} onChange={ev => setMonths(ev.target.value)} aria-label="Valid for (months)" /> months</label> : null}
          <button type="submit" className="btn small">Add</button>
        </form>
      ) : null}
    </section>
  );
}


const PW_TEXT = { own: "Own password", "one-time": "One-time, not used yet", demo: "DEMO password", none: "No password on this computer" };

// Profession (Management sets it), the doctor's medical code (the doctor types it), Head Doctor (Management names it).
// Danny with the medical staff, 28 Nov: F12.12–F12.14. Management can do nothing else around controlled drugs.
function Profession({ p, me, accounts, register, run, askHead }) {
  const head = register ? register.heads().some(h => h.id === p.id) : false;
  const auto = head && p.headDoctor !== true;
  return (
    <div className="prof">
      <select aria-label={`Profession of ${p.name}`} disabled={p.id === me.id} title={p.id === me.id ? "Nobody changes their own profession" : undefined} value={String(p.profession ?? "")} onChange={e => run(() => accounts.setProfession(me, p.id, e.target.value))}>
        {p.profession ? null : <option value="">Not set</option>}
        {PROFESSIONS.map(x => <option key={x} value={x}>{x}</option>)}
      </select>
      {can(p.level, "changeStock") && p.state === "Active" && !isClinical(p) ? <span className="muted small" data-testid="no-stock">{p.profession === "Doctor" ? "can't change stock until the medical code is typed" : p.profession ? "can't change stock (not a doctor or nurse)" : "profession not set: can't change stock"}</span> : null}
      {p.profession === "Doctor" ? (needsMedicalCode(p) ? <span className="badge b-warning nodot" data-testid="code-missing">medical code not typed yet</span> : <span className="muted small">code {String(p.medicalCode)}</span>) : null}
      {mayApprove(p) ? (
        <label className="check inline small"><input type="checkbox" aria-label={`Head Doctor: ${p.name}`} checked={p.headDoctor === true || auto} disabled={auto} onChange={e => { const on = e.target.checked; const cur = typeof register.namedHead === "function" ? register.namedHead() : null; const head = cur && cur.id !== me.id && (on ? cur.id !== p.id : cur.id === p.id) ? cur : null; /* B179 (Q64 = A): a handover asks the current Head Doctor's PIN */ if (needsMyPin(me) || head) askHead({ p, on, head }); else run(() => register.setHead(me, p.id, on)); }} />
          <span>Head Doctor{auto ? " (the only doctor)" : ""}</span></label>
      ) : null}
    </div>
  );
}

function PeopleAccess({ me, accounts, tick, toast, register }) {
  const [code, setCode] = useState(null);            // { name, code }: shown once
  const [refusal, run] = useRun(toast);
  const [adding, setAdding] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [otpAsk, setOtpAsk] = useState(null);         // B367: a one-time password for someone with her own password here asks first
  const [archiving, setArchiving] = useState(null);   // B359: Archive asks first, naming the person (and who is Head Doctor after)
  const [headAsk, setHeadAsk] = useState(null);       // B125: a doctor at Manage level naming the Head Doctor types their PIN
  const [headPin, setHeadPin] = useState("");
  const [headWhy, setHeadWhy] = useState("");     // B313: a refusal shows inside the box, which stays open with the PINs typed
  const [headBusy, setHeadBusy] = useState(false);
  const [handPin, setHandPin] = useState("");     // B179: the current Head Doctor's PIN for a handover     // B126 (Q55 = A): deleting a mistake asks first, naming the person
  void tick;

  const people = accounts.people(true).filter(p => showArchived || p.state === "Active");

  return (
    <>
      <section className="panel" data-testid="people-access">
        <div className="panel-head">
          <div><h2>People and access</h2>
            <p className="muted">Levels: <b>View</b> looks · <b>Work</b> counts and moves stock · <b>Manage</b> also changes settings and levels. Controlled-drug rights don't follow levels: they come from the doctors' list under Controlled drugs.</p></div>
          <button type="button" className="btn primary" onClick={() => setAdding(a => !a)}>Add a person</button>
        </div>
        {adding ? <AddPerson onAdd={(o) => run(async () => { await accounts.addPerson(me, o); setAdding(false); })} onCancel={() => setAdding(false)} /> : null}
        {refusal ? <div className="form-err" role="alert" data-testid="refusal">{refusal}</div> : null}
        {code ? (
          <div className="code-box" data-testid="one-time">
            <div>One-time password for <b>{code.name}</b> on this computer:</div>
            <div className="code" data-testid="one-time-code">{code.code}</div>
            {code.ownGone ? <div data-testid="one-time-own-gone"><b>{code.name}'s own password on this computer no longer works.</b></div> : null}
            <div className="muted">Shown once. Write it down for {code.name}. They must choose their own password when they first sign in.</div>
            <button type="button" className="btn" onClick={() => setCode(null)}>Done</button>
          </div>
        ) : null}
        <div className="tscroll">   {/* B423: in a narrow window this table scrolls sideways instead of squeezing */}
        <table className="table fixed people-table">
          <thead><tr><th className="c-name">Name</th><th className="c-job">Job</th><th>Profession</th><th className="c-level">Level</th><th className="c-pw" title="Password on this computer">Password here</th><th className="c-acts2" /></tr></thead>
          <tbody>
            {people.map(p => {
              const archived = p.state !== "Active";
              return (
                <tr key={p.id} data-person={p.id} className={archived ? "archived" : ""}>
                  <td>{String(p.name)}{p.id === me.id ? <span className="you">you</span> : null}</td>
                  <td>{String(p.job ?? "")}</td>
                  <td>{archived ? null : <Profession p={p} me={me} accounts={accounts} register={register} run={run} askHead={setHeadAsk} />}</td>
                  <td>{archived ? <span className="muted">Archived</span> : (
                    <select aria-label={`Level of ${p.name}`} value={String(p.level)} onChange={e => run(() => accounts.setLevel(me, p.id, e.target.value))}>
                      {LEVELS.map(l => <option key={l} value={l}>{l}</option>)}
                    </select>)}</td>
                  <td className="muted">{archived ? "" : PW_TEXT[accounts.passwordState(p)]}{!archived && typeof accounts.signInLocked === "function" && accounts.signInLocked(p.id) ? <> · <span data-testid="signin-paused">signing in paused ({accounts.signInLocked(p.id)} min)</span> <button type="button" className="btn small" onClick={() => run(() => accounts.liftPause(me, p.id))}>Lift pause</button></> : null}</td>
                  <td className="actions">
                    {archived ? <button type="button" className="btn small" onClick={() => run(() => accounts.restore(me, p.id))}>Restore</button> : (<>
                      <button type="button" className="btn small" onClick={() => { if (accounts.passwordState(p) === "own") setOtpAsk(p); else run(async () => setCode({ name: String(p.name), code: await accounts.giveOneTime(me, p.id) })); }}>One-time password</button>
                      {p.id === me.id ? null : <button type="button" className="btn small" onClick={() => setArchiving(p)}>Archive</button>}   {/* B266: nobody archives themselves */}
                      {accounts.canDelete(me, p.id) ? <button type="button" className="btn small danger" title="Only for a mistake, within 24 hours of adding" onClick={() => setDeleting(p)}>Delete (mistake)</button> : null}
                    </>)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        </div>
        <label className="check inline"><input type="checkbox" checked={showArchived} onChange={e => setShowArchived(e.target.checked)} aria-label="Show archived people" /><span>Show archived people</span></label>
      </section>
      {headAsk ? (
        <Dialog title={headAsk.on ? `Name ${String(headAsk.p.name)} Head Doctor?` : `${String(headAsk.p.name)}: no longer Head Doctor?`} onClose={() => { setHeadAsk(null); setHeadPin(""); setHandPin(""); setHeadWhy(""); }} testid="head-pin" footer={<>
          <button type="button" className="btn" onClick={() => { setHeadAsk(null); setHeadPin(""); setHandPin(""); setHeadWhy(""); }}>Cancel</button>
          {/* B311: never sent with an empty PIN (it would count as a wrong one). B313: the box closes only once it is done */}
          <button type="button" className="btn primary" disabled={headBusy || (!!headAsk.head && !handPin) || (needsMyPin(me) && !headPin)} onClick={async () => {
            const a = headAsk, pin = headPin, hp = handPin;
            if ((a.head && !hp) || (needsMyPin(me) && !pin)) return;
            setHeadWhy(""); setHeadBusy(true);
            try { await register.setHead(me, a.p.id, a.on, pin || undefined, hp || undefined); setHeadAsk(null); setHeadPin(""); setHandPin(""); }
            catch (e) { setHeadWhy(String(e.message || e)); }
            finally { setHeadBusy(false); }
          }}>{headAsk.on ? "Name Head Doctor" : "Take it away"}</button></>}>
          {headAsk.head ? <>
            <p data-testid="head-handover">Changing the Head Doctor is a handover: <b>{String(headAsk.head.name)}</b> (Head Doctor now) types their PIN here. If the Head Doctor has left or can't approve any more, archive them or take them off the doctors' list first; then Management names the next one without it.</p>
            <label className="field"><span>{String(headAsk.head.name)}'s PIN</span><input aria-label="Head Doctor's PIN" type="password" inputMode="numeric" autoComplete="off" value={handPin} onChange={e => setHandPin(e.target.value)} /></label>
          </> : null}
          {needsMyPin(me) ? <><p>You're a doctor, so this controlled-drug step needs your PIN.</p>
          <MyPin me={me} reg={register} value={headPin} onChange={setHeadPin} /></> : null}
          {headWhy ? <div className="form-err" role="alert" data-testid="head-refusal">{headWhy}</div> : null}
        </Dialog>
      ) : null}
      {otpAsk ? (() => { const close = () => setOtpAsk(null); const n = String(otpAsk.name); return (
        <Dialog title={`Give ${n} a one-time password?`} onClose={close} testid="confirm-one-time" footer={<>
          <button type="button" className="btn" onClick={close}>Cancel</button>
          <button type="button" className="btn primary" onClick={() => { const p = otpAsk; close(); run(async () => setCode({ name: String(p.name), code: await accounts.giveOneTime(me, p.id), ownGone: true })); }}>Give a one-time password</button></>}>
          <p>{n}'s own password on this computer stops working; {n} chooses a new one at the next sign-in.</p>
        </Dialog>); })() : null}
      {archiving ? (() => { const w = archiveWords(archiving, accounts.people(true)); const close = () => setArchiving(null); return (
        <Dialog title={`Archive ${String(archiving.name)}?`} onClose={close} testid="confirm-archive" footer={<>
          <button type="button" className="btn" onClick={close}>Cancel</button>
          <button type="button" className="btn primary" onClick={async () => { const p = archiving; close(); if (await run(() => accounts.archive(me, p.id))) toast(`${String(p.name)} archived.`, "success"); }}>Archive {String(archiving.name)}</button></>}>
          <p>{w.text}</p>
          {w.head ? <p data-testid="archive-head"><b>{w.head}</b></p> : null}
        </Dialog>); })() : null}
      {deleting ? (
        <Dialog title={`Delete ${String(deleting.name)}?`} onClose={() => setDeleting(null)} testid="delete-person" footer={<>
          <button type="button" className="btn" onClick={() => setDeleting(null)}>Cancel</button>
          <button type="button" className="btn danger-fill" disabled={!!(accounts.deleteProblem && accounts.deleteProblem(me, deleting.id))} onClick={async () => { const p = deleting; setDeleting(null); if (await run(() => accounts.deleteMistake(me, p.id))) toast(`${String(p.name)} deleted.`, "success"); }}>Delete {String(deleting.name)}</button></>}>
          <p>Only for a person added by mistake: <b>{String(deleting.name)}</b> is removed for good, on every computer. This can't be undone.</p>
          {accounts.deleteProblem && accounts.deleteProblem(me, deleting.id) ? <div className="form-err" role="alert" data-testid="delete-problem">{accounts.deleteProblem(me, deleting.id)}</div> : null}
          <p className="muted">Someone who has worked here is archived instead (Archive keeps their history).</p>
        </Dialog>
      ) : null}
    </>
  );
}

function AddPerson({ onAdd, onCancel }) {
  const [name, setName] = useState(""); const [job, setJob] = useState(""); const [level, setLevel] = useState("Work");
  return (
    <form className="add-person" onSubmit={e => { e.preventDefault(); onAdd({ name, job, level }); }}>
      <label className="field"><span>Name</span><input value={name} onChange={e => setName(e.target.value)} aria-label="New person's name" /></label>
      <label className="field"><span>Job</span><input value={job} onChange={e => setJob(e.target.value)} aria-label="New person's job" /></label>
      <label className="field"><span>Level</span><select value={level} onChange={e => setLevel(e.target.value)} aria-label="New person's level">{LEVELS.map(l => <option key={l}>{l}</option>)}</select></label>
      <div className="row"><button type="submit" className="btn primary">Add</button><button type="button" className="btn" onClick={onCancel}>Cancel</button></div>
    </form>
  );
}

// MD5 (F20.3): how much room the Library's offline copies take on this computer
function LibrarySize() {
  const [bytes, setBytes] = useState(null);
  useEffect(() => { if (window.md && window.md.library) window.md.library.size().then(setBytes, () => setBytes(null)); }, []);
  if (!bytes) return null;
  return (
    <section className="panel" data-testid="library-size">
      <h2>Medical Library</h2>
      <div className="kv"><span>On this computer</span><b>{sizeWords(bytes)}</b></div>
    </section>
  );
}

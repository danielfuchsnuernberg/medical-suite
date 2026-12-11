import { useEffect, useState } from "react";
import { readXlsx, checkStockList, problemsText, planImport, rowKey, juneStaff, XlsxError, XLSX_LIMITS, findDuplicates, formatCalendarDate, formatTimeIn, todayIn } from "@md/core";
import Icon from "../components/Icon.jsx";
import Dialog from "../components/Dialog.jsx";
import { dupText, restoreWords, undoneWords, unsureWords, refusedAfterWords } from "../state/words.js";

// F13 — Settings › Backup and import (June J11). Manage level only (F13.8); the store checks that again.
// Backups: export a file, the daily backups on this computer, restore from either with a preview and a tick (B15, B2).
// Stock lists: an Excel file is checked first, problems listed (B6); loading it waits for Q26 (how the sheets are read).

// B221: the file's content as a hash, so the same list is never loaded twice (also when renamed)
async function contentHash(bytes) {
  try { return [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map(b => b.toString(16).padStart(2, "0")).join(""); } catch { return null; }
}

// B282: a moment on screen in the base's time and the country's date style (never UTC, never the Mac's own zone)
const baseMoment = (at, timeZone, dateStyle) => { const t = Number(at); if (!Number.isFinite(t) || !t) return ""; const z = timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone; return `${formatCalendarDate(todayIn(z, t), dateStyle === "short" ? "short" : "long")}, ${formatTimeIn(t, z)}`; };

// B319: a backup file named the way people read it ("2026-11-29 · before a restore at 05:06"), never the raw .json name
export const backupLabel = (name) => /^medical-suite-backup-\d{4}-\d{2}-\d{2}/.test(String(name)) ? String(name).replace(/^medical-suite-backup-/, "").replace(/\.json$/, "").replace("-before-restore-", " · before a restore at ").replace(/ at (\d\d)(\d\d)(\d\d)(-\d+)?$/, (_m, h, mi, _s, n) => ` at ${h}:${mi}${n ? ` (${n.slice(1)})` : ""}`) : String(name);
// B319: a size in plain words: "under 1 KB", never "0 KB"
export const sizeWords = (bytes) => { const n = Number(bytes) || 0; return n < 1024 ? "under 1 KB" : n < 1048576 ? `${Math.round(n / 1024).toLocaleString("en")} KB` : `${(n / 1048576).toLocaleString("en", { maximumFractionDigits: 1 })} MB`; };
// B315: the store's refusal of a backup without stock never says "all 0 stock lines" (there is nothing it could delete)
const plainRefusal = (why) => String(why ?? "").replace(/ Restoring it would delete all 0 stock lines, the stock takes and the register\./, "");
const ROWS = [["people", "People"], ["items", "Items"], ["lines", "Stock lines"], ["register", "Controlled-drug register lines"], ["stockTakes", "Stock takes"], ["messages", "Activity log entries"]];

export default function BackupImport({ me, store, tick, toast, door, inventory, accounts, timeZone, dateStyle }) {
  const trial = !!(window.md && window.md.trial);
  const [people, setPeople] = useState(null);       // B76: what loading the June people did
  // B76 (A7, Q42 = A): the real-data trial only. Names, jobs and emails from the archived June app; professions from the job.
  const loadJune = async (file) => {
    setWhy(""); setPeople(null);
    // B160: a file that is too big, or that can't be read, gives a plain message, never a crash or a frozen screen
    if (file.size > 20_000_000) { setWhy("That file is too big to be the June app (more than 20 MB). Nothing was added."); return; }
    let found;
    try { found = juneStaff(await file.text()); }
    catch { setWhy("That file can't be read as the June app. Nothing was added."); return; }
    if (!found.length) { setWhy("That isn't the June app: no people found in it. Nothing was added."); return; }
    const out = [];
    for (const p of found) {
      try {
        const added = await accounts.addPerson(me, { name: p.name, job: p.job, level: "Work", email: p.email || undefined });
        if (p.profession !== "Other") await accounts.setProfession(me, added.id, p.profession);
        out.push({ name: p.name, ok: `added: ${p.job || "no job"} → ${p.profession}${p.profession === "Doctor" ? " (types their medical code at first sign-in)" : ""}` });
      } catch (e) { out.push({ name: p.name, ok: `not added: ${String(e.message || e)}` }); }
    }
    setPeople(out);
  };
  const [saved, setSaved] = useState([]);
  const [preview, setPreview] = useState(null);     // { label, check, text }
  const [list, setList] = useState(null);           // { file, checked }
  const [why, setWhy] = useState("");
  const refresh = () => store.list().then(setSaved, () => setSaved([]));
  useEffect(() => { refresh(); }, [tick]);

  const download = (name, text, type) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const exportNow = () => { setWhy(""); try { const f = store.exportFile(me); download(f.name, f.text, "application/json"); toast(`Backup saved: ${f.name}`, "success"); } catch (e) { setWhy(e.message); } };
  // B131: a restore that can't happen (sharing is on, or not Manage level) is refused before the "Restore?" box opens
  const refusedUpFront = () => { const no = store.restoreProblem(me); if (no) { setPreview(null); setWhy(no); return true; } return false; };
  const openFile = async (file) => {
    setWhy("");
    if (refusedUpFront()) return;
    const text = await file.text();
    setPreview({ label: file.name, text, check: store.check(me, text) });
  };
  const openSaved = async (name) => {
    setWhy("");
    if (refusedUpFront()) return;
    try { setPreview({ label: name, text: null, name, check: await store.readSaved(me, name) }); } catch (e) { setWhy(e.message); }
  };
  const checkList = async (file) => {
    setWhy("");
    // B159: a file over the limit is refused before it is read; any reading problem shows the reader's plain message
    if (file.size > XLSX_LIMITS.fileBytes) { setWhy(`This Excel file is too big to read here (more than ${XLSX_LIMITS.fileBytes / 1_000_000} MB). Split it into smaller files.`); return; }
    try { const bytes = new Uint8Array(await file.arrayBuffer()); const hash = await contentHash(bytes); setList({ file: file.name, hash, checked: checkStockList(await readXlsx(bytes), { trial: !!(window.md && window.md.trial) }) }); }
    catch (e) { setWhy(e instanceof XlsxError ? e.message : "This Excel file can't be read: it is damaged or has something in it that isn't allowed. Open it in Excel, save it again as .xlsx, and try once more."); }
  };

  return (
    <section className="panel" data-testid="backup-import">
      <div className="panel-head"><div><h2>Backup and import</h2><p className="muted">Manage level only. Everything: stock, the register, stock takes, people, settings and the activity log.</p></div></div>
      <div className="bk-row">
        <button type="button" className="btn" onClick={exportNow}><Icon name="download" width={14} stroke={2} />Export backup</button>
        <label className="btn filebtn"><input type="file" accept=".json,application/json" aria-label="Restore from a backup file" onChange={e => { const f = e.target.files?.[0]; e.target.value = ""; if (f) openFile(f); }} />Restore from a file…</label>
        <label className="btn filebtn"><input type="file" accept=".xlsx" aria-label="Check a stock list (Excel)" onChange={e => { const f = e.target.files?.[0]; e.target.value = ""; if (f) checkList(f); }} />Check a stock list (Excel)…</label>
      </div>
      {trial && accounts ? <div className="trial-people" data-testid="june-people">
        <label className="btn filebtn"><input type="file" accept=".html,text/html" aria-label="Load people from the June app" onChange={e => { const f = e.target.files?.[0]; e.target.value = ""; if (f) loadJune(f); }} /><Icon name="users" width={14} stroke={2} />Load people from the June app…</label>
        <span className="muted small">Real-data trial only. Names, jobs and emails; the June training records were made up by that app and are not loaded. Everyone comes in at Work level with no password: give each a one-time password in People and access.</span>
        {people ? <ul data-testid="june-result">{people.map((p, i) => <li key={i}><b>{p.name}</b>: {p.ok}</li>)}</ul> : null}
      </div> : null}
      {why ? <div className="form-err" role="alert" data-testid="refusal">{why}</div> : null}
      {(() => { // B221: after computers that were apart meet, things made twice are listed to check (nothing is merged by itself)
        const dups = door ? findDuplicates({ location: door.records("location"), item: door.records("item"), person: door.records("person"), event: door.records("event") }).map(d => ({ ...d, text: dupText(door, d) })) : [];   // B316
        return dups.length ? <div className="lp-out" data-testid="duplicates"><b>To check: made twice? ({dups.length})</b><ul>{dups.map((d, i) => <li key={i} data-kind={d.kind}>{d.text}</li>)}</ul></div> : null; })()}
      <div className="bk-saved">
        <b>Backups on this computer</b>
        <span className="muted small">One a day, the last 30 kept, plus a copy before every restore. Once the shared server exists, it keeps nightly backups too.</span>
        {saved.length ? (
          <ul className="entries" data-testid="saved-backups">
            {saved.map(f => (
              <li key={f.name} data-backup={f.name}><span className="en"><span>{backupLabel(f.name)}</span><small>{f.writtenAt ? `written ${baseMoment(f.writtenAt, timeZone, dateStyle)} · ` : ""}{sizeWords(f.size)}</small></span>
                <button type="button" className="btn small" onClick={() => openSaved(f.name)}>Restore…</button></li>
            ))}
          </ul>
        ) : <span className="muted small">None yet.</span>}
      </div>
      {preview ? <RestoreDialog me={me} store={store} door={door} timeZone={timeZone} dateStyle={dateStyle} preview={preview} close={() => setPreview(null)} done={(r) => { setPreview(null); refresh(); toast(`Restored. A copy of what was there before is kept in the backups list: ${backupLabel(r.safety)}.`, "success"); }} /> : null}
      {list && !list.load ? <ListCheck list={list} close={() => setList(null)} toast={toast} prepare={() => setList(l => ({ ...l, load: true }))} /> : null}
      {list?.load ? <LoadPreview list={list} door={door} me={me} inventory={inventory} timeZone={timeZone} dateStyle={dateStyle} close={() => setList(null)} done={(r) => { setList(null); toast(`Loaded ${r.loaded} ${r.loaded === 1 ? "line" : "lines"}${r.newBags ? `, ${r.newBags} new ${r.newBags === 1 ? "bag" : "bags"}` : ""}. ${r.waiting ? `${r.waiting} wait for the Head Doctor under Controlled drugs.` : ""}`, "success"); }} /> : null}
    </section>
  );
}

function RestoreDialog({ me, store, door, timeZone, dateStyle, preview, close, done }) {
  const [tick, setTick] = useState(false);
  const [why, setWhy] = useState("");
  const c = preview.check;
  const now = store.current();
  // B222: "after" is what the restore would really do (worked out on a copy of this computer's data), never the backup's own
  // counts: people stay as they are now and nothing is deleted
  const [dry, setDry] = useState(null);
  useEffect(() => {
    let on = true;
    if (!c.ok || typeof store.restorePreview !== "function") return undefined;
    (async () => { try { const text = preview.text ?? await window.md.backups.read(preview.name); const p = await store.restorePreview(me, text); if (on) setDry(p); } catch (e) { if (on) setDry({ ok: false, why: String(e.message || e) }); } })();
    return () => { on = false; };
  }, [preview]);   // eslint-disable-line react-hooks/exhaustive-deps
  const after = dry && dry.ok ? dry.after : null;
  const restore = async () => {
    setWhy("");
    try { const text = preview.text ?? await window.md.backups.read(preview.name); done(await store.restore(me, text, tick)); }
    catch (e) { setWhy(String(e.message || e)); }
  };
  if (!c.ok) return (
    <Dialog title="Restore refused" onClose={close} testid="restore" footer={<button type="button" className="btn primary" onClick={close}>OK</button>}>
      <p className="muted">{backupLabel(preview.label)}</p>
      <div className="form-err" data-testid="restore-refused">{plainRefusal(c.why)}</div>
    </Dialog>
  );
  return (
    <Dialog title="Restore this backup?" onClose={close} testid="restore" footer={<><button type="button" className="btn" onClick={close}>Cancel</button><button type="button" className="btn primary danger-fill" disabled={!tick} onClick={restore}>Restore</button></>}>
      <p className="muted">{backupLabel(preview.label)}{c.exportedAt ? ` · made ${store.madeAt(c.exportedAt)} (base time)` : ""}</p>
      <table className="table nowafter" data-testid="now-after">
        <thead><tr><th></th><th className="n">Now</th><th className="n">After the restore</th></tr></thead>
        <tbody>
          {ROWS.map(([k, l]) => <tr key={k} data-row={k} className={after && now[k] !== after[k] ? "diff" : ""}><td>{l}</td><td className="n">{now[k]}</td><td className="n">{after ? after[k] : "…"}</td></tr>)}
          <tr data-row="baseName"><td>Base</td><td className="n">{now.baseName ?? "—"}</td><td className="n">{after ? after.baseName ?? "—" : "…"}</td></tr>
        </tbody>
      </table>
      {dry && dry.ok ? <div className="muted small" data-testid="restore-what">{dry.changes.length ? <><b>{dry.records} {dry.records === 1 ? "record" : "records"} set back:</b><ul>{dry.changes.slice(0, 12).map(x => <li key={x.recordType + x.recordId}>{restoreWords(x.what, x.recordType, x.name, x.data)}</li>)}{dry.changes.length > 12 ? <li>and {dry.changes.length - 12} more</li> : null}</ul></> : "Nothing would change: this computer already matches the backup."}</div>
        : null}
      {dry && dry.ok && Array.isArray(dry.keptControlled) && dry.keptControlled.length ? <div className="att att-warning" data-testid="restore-kept-cd" style={{ flexDirection: "column", alignItems: "stretch" }}>
        <span><b>Controlled drugs are never changed by a restore.</b> Only a doctor changes them, so these stay as they are now:</span>
        <ul className="tocheck-list">{dry.keptControlled.map(k => <li key={k.name}>{k.text}</li>)}</ul></div> : null}
      {dry && dry.ok && Array.isArray(dry.undone) && dry.undone.length ? <div className="att att-warning" data-testid="restore-undone" style={{ flexDirection: "column", alignItems: "stretch" }}>
        {/* B387 (final normal-use round 5): every change made after the backup that the restore undoes, by whom and on which computer */}
        <span><b>It also undoes work done after the backup</b>, on every computer. Note it before you restore: work that really happened (not the mistake you are undoing) has to be entered again afterwards:</span>
        <ul className="tocheck-list">{undoneWords(dry.undone.map(x => ({ x, name: x.name, who: x.by === me.id ? "your" : x.byName, where: x.where }))).map((w, i) => <li key={i}>{w}</li>)}</ul></div> : null}
      {/* Q79 = A (B391, B392): work kept now that the rules refuse once the restore is made: named before, so it can be done again after */}
      {dry && dry.ok && Array.isArray(dry.refusedAfter) && dry.refusedAfter.length ? <div className="att att-warning" data-testid="restore-refuse" style={{ flexDirection: "column", alignItems: "stretch" }}>
        <span><b>Will be refused after the restore:</b> this work counts now, but once the restore is made the rules refuse it. Nothing is blocked: note it, and do it again after the restore:</span>
        <ul className="tocheck-list">{refusedAfterWords(door, dry.refusedAfter.map(x => ({ x, name: x.name, who: x.by === me.id ? "your" : x.byName, where: x.where, when: baseMoment(x.at, timeZone, dateStyle) }))).map((w, i) => <li key={i}>{w}. Do it again after the restore.</li>)}</ul></div> : null}
      {dry && dry.ok && dry.unsure ? <div className="att att-warning" data-testid="restore-unsure" style={{ flexDirection: "column", alignItems: "stretch" }}><span>Some later changes were too many to work out one by one here, so this list may not name every change the restore undoes or keeps. Check the stock after the restore.</span>
        {/* B403 (final normal-use round 7): each such record is still named: who made how many later changes, the number now and after */}
        {Array.isArray(dry.unsureRecs) && dry.unsureRecs.length ? <ul className="tocheck-list" data-testid="restore-unsure-list">{unsureWords(dry.unsureRecs.map(r => ({ name: r.name, now: r.now, after: r.after, who: r.who.map((w, i) => ({ who: w.by === me.id ? "your" : r.byNames[i], n: w.n, where: r.wheres[i] })) }))).map((w, i) => <li key={i}>{w}</li>)}</ul> : null}</div> : null}
      {dry && dry.ok ? null
        : dry ? <div className="form-err" data-testid="restore-what">{plainRefusal(dry.why)}</div> : <p className="muted small" data-testid="restore-what">Working out what the restore would change…</p>}
      <label className="check"><input type="checkbox" checked={tick} onChange={e => setTick(e.target.checked)} /><span>I understand: every record is set back to how it was in this backup, with new changes. Nothing is deleted: the Activity log keeps every entry, and a copy of today is saved first.</span></label>
      {why ? <div className="form-err" role="alert" data-testid="refusal">{plainRefusal(why)}</div> : null}
    </Dialog>
  );
}

function ListCheck({ list, close, toast, prepare }) {
  const c = list.checked;
  const copy = async () => {
    try { await navigator.clipboard.writeText(problemsText(c, list.file)); toast("Copied. Paste it into an email or message for the medics.", "success"); }
    catch { toast("Couldn't copy here. Select the list and copy it by hand.", "danger"); }
  };
  return (
    <Dialog title={`Stock list: ${list.file}`} onClose={close} testid="list-check" footer={<><button type="button" className="btn" onClick={copy}>Copy the list for the medics</button>
      {c.blocking || c.nothing ? <button type="button" className="btn primary" onClick={close}>Close</button> : <><button type="button" className="btn" onClick={close}>Close</button><button type="button" className="btn primary" onClick={prepare}>Prepare loading…</button></>}</>}>
      <p data-testid="list-summary"><b>{c.rows}</b> rows in {c.sheets.filter(s => s.rows.length).length} {c.sheets.filter(s => s.rows.length).length === 1 ? "sheet" : "sheets"} · <b className="danger">{c.blocking}</b> must be fixed in the spreadsheet · {c.notes} with notes only</p>
      {c.nothing ? <div className="form-err" data-testid="list-nothing">{c.nothing}. Check that each sheet has a header row naming the item column (for example “Item”, “Consumables” or “Medication”), then check the file again.</div> : null}
      <p className="muted small" data-testid="list-next">Nothing has been loaded. {c.nothing ? "" : c.blocking ? `Loading is possible once the ${c.blocking} “must fix” ${c.blocking === 1 ? "row is" : "rows are"} corrected in the medics' spreadsheet and the file is checked again, so the file stays the true list.` : "No row has to be fixed: the next step shows exactly what would be loaded, before anything is."}</p>
      <div className="listcheck">
        {c.sheets.map(s => (
          <div key={s.name} className="lc-sheet" data-sheet={s.name}>
            <b>{s.name}</b> <span className="muted small">{s.note ?? `${s.rows.length} ${s.rows.length === 1 ? "row" : "rows"} · ${s.rows.filter(r => r.flags.some(f => f.blocking)).length} must fix`}</span>
            {s.rows.filter(r => r.flags.length).length ? (
              <table className="table lc-table"><tbody>
                {s.rows.filter(r => r.flags.length).map(r => (
                  <tr key={r.row} data-row={r.row}><td className="n nowrap">row {r.row}</td><td><b>{r.tidied}</b></td>
                    <td>{r.flags.map((f, i) => <span key={i} className={`badge nodot ${f.blocking ? "b-danger" : "b-muted"}`} data-blocking={f.blocking}>{f.blocking ? "must fix: " : ""}{f.text}</span>)}</td></tr>
                ))}
              </tbody></table>
            ) : null}
          </div>
        ))}
      </div>
    </Dialog>
  );
}

// F13.6 — what would be loaded, before anything is (Q26 = A, A, A; Head Doctor page part 6 = A). One save; Manage only.
function LoadPreview({ list, door, me, inventory, close, done, timeZone, dateStyle }) {
  const places = door.records("location").filter(l => l.state === "Active").map(l => ({ id: l.id, name: String(l.name), kind: l.kind, state: l.state }))
    .sort((a, b) => (a.kind === "store" ? 0 : 1) - (b.kind === "store" ? 0 : 1) || a.name.localeCompare(b.name));
  const items = door.records("item").map(i => ({ id: i.id, name: String(i.name), unit: i.unit, controlled: i.controlled, state: i.state }));
  const [targets, setTargets] = useState({});
  const [suggested, setSuggested] = useState(() => new Set());
  const [why, setWhy] = useState("");
  const plan = planImport(list.checked, list.file, places, items, { targets, suggested, waiting: door.records("importwait") });   // B358: a drug that waits already waits here too
  const pick = (sheet, v) => setTargets(t => ({ ...t, [sheet]: v === "skip" ? { kind: "skip" } : v === "new" ? { kind: "new", name: sheet.trim().replace(/\s+/g, " ") } : { kind: "place", id: v } }));
  const toggle = (key) => setSuggested(s => { const n = new Set(s); n.has(key) ? n.delete(key) : n.add(key); return n; });
  const load = async () => { setWhy(""); try { done(await inventory.loadImport(me, plan, list.file, list.checked.blocking, { hash: list.hash || undefined })); } catch (e) { setWhy(String(e.message || e)); } };
  const before = list.hash && inventory.loadedBefore ? inventory.loadedBefore(list.hash) : null;   // B221
  return (
    <Dialog title={`Load: ${list.file}`} onClose={close} testid="load-preview" footer={<><button type="button" className="btn" onClick={close}>Cancel</button><button type="button" className="btn primary" onClick={load} disabled={!!(plan.samePlace || plan.nameTaken || before || (!plan.load && !plan.waiting))} data-testid="load-go">Load {plan.load} {plan.load === 1 ? "line" : "lines"}</button></>}>
      <p data-testid="load-summary"><b>{plan.load}</b> {plan.load === 1 ? "line loads" : "lines load"} now · <b>{plan.waiting}</b> {plan.waiting === 1 ? "waits" : "wait"} for a doctor · {plan.newItems} new {plan.newItems === 1 ? "item" : "items"}{plan.newBags.length ? ` · new ${plan.newBags.length === 1 ? "bag" : "bags"}: ${plan.newBags.join(", ")}` : ""}{plan.skipped ? ` · ${plan.skipped} skipped` : ""}</p>
      <p className="muted small">For each row the newest month with a number is loaded. A line already there (same item, place, lot and expiry) gets this number as a count. Tick a row if it is a controlled drug: it then waits for the Head Doctor, who confirms it in the register. Controlled drugs never come in as ordinary stock.</p>
      <div className="listcheck">
        {plan.sheets.map(s => (
          <div key={s.name} className="lc-sheet" data-sheet={s.name}>
            <div className="lp-head"><b>{s.name}</b>
              <select aria-label={`Place for ${s.name}`} value={s.target.kind === "place" ? s.target.id : s.target.kind} onChange={e => pick(s.name, e.target.value)}>
                {places.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                <option value="new">New bag: {s.name.trim().replace(/\s+/g, " ")}</option>
                <option value="skip">Skip this sheet</option>
              </select></div>
            {s.target.kind === "skip" ? <span className="muted small">Skipped: nothing from this sheet is loaded.</span> : (
              <table className="table lc-table"><tbody>
                {s.rows.map(r => (
                  <tr key={r.key} data-row={r.row} className={r.waits ? "waits" : ""}>
                    <td className="n nowrap">row {r.row}</td>
                    <td><b>{r.item}</b>{r.itemId ? null : <span className="badge b-accent nodot">new item</span>}
                      {r.check ? <div className="lp-check" data-testid="lp-check"><span className="badge b-warning nodot">To check</span> {r.check}</div> : null}
                      {r.near ? <div className="lp-check" data-testid="lp-near"><span className="badge b-warning nodot">To check</span> {r.near}</div> : null}</td>
                    <td className="n nowrap" data-testid="lp-qty">{r.qty}{r.unit ? ` ${r.unit}` : ""} <span className="muted">{r.month ? `(${r.month})` : "(no count)"}</span></td>
                    <td className="muted">{[r.lot && `lot ${r.lot}`, r.expiry && `exp ${r.expiry}`, r.required !== null && `required ${r.required}`].filter(Boolean).join(" · ")}</td>
                    <td>{r.waits === "controlled" || r.like ? <span className="badge b-warning nodot">controlled drug: waits for a doctor</span>
                      : <label className="check inline small"><input type="checkbox" aria-label={`Controlled drug: ${r.item} (${s.name})`} checked={r.waits === "suggested"} onChange={() => toggle(r.key)} /><span>controlled drug?</span></label>}</td>
                  </tr>
                ))}
              </tbody></table>
            )}
            {(() => { const out = (list.checked.sheets.find(x => x.name === s.name)?.rows ?? []).filter(r => r.skip && r.joined === undefined); return out.length && s.target.kind !== "skip" ? <div className="lp-out" data-testid="lp-left-out"><b>Left out ({out.length}):</b> {out.map(r => `row ${r.row} ${r.tidied}: ${(r.check ?? []).join("; ")}`).join(" · ")}</div> : null; })()}
          </div>
        ))}
      </div>
      {plan.samePlace ? <div className="form-err" data-testid="same-place">{plan.samePlace.join(" and ")} go to the same place: pick another place for one of them, or skip it.</div> : null}
      {before ? <div className="form-err" data-testid="loaded-before">This file (the same content) was already loaded{before.file && before.file !== list.file ? ` as “${before.file}”` : ""}{before.at ? ` on ${typeof inventory.baseDate === "function" ? inventory.baseDate(Number(before.at)) : baseMoment(before.at, timeZone, dateStyle)}` : ""}{before.who ? ` by ${before.who}` : ""}. Loading it again would make its new bags and items twice.</div> : null}
      {plan.nameTaken ? <div className="form-err" data-testid="name-taken">{plan.nameTaken.join(", ")}: there is already a place with {plan.nameTaken.length === 1 ? "this name" : "these names"}. Pick that place, or skip the sheet.</div> : null}
      {why ? <div className="form-err" role="alert" data-testid="refusal">{why}</div> : null}
    </Dialog>
  );
}

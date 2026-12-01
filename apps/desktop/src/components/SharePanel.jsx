import { useEffect, useState } from "react";
import { formatTimeIn, formatCalendarDate, todayIn } from "@md/core";
import { folderTransport, sharing } from "../state/useDoor.js";
import { changeWords, computerName, plainReason, personName } from "../state/words.js";

// B79 (A10, Q1 = A): Settings › Sharing (real data only). A shared folder (iCloud) keeps the computers the same until the
// server exists. Each computer writes only its own file there; passwords and PINs never go into it.
// B132: everyone sees the panel (how the sharing is doing); only Manage level picks or stops (edit).
// B263: in plain words (computers by who uses them, never their ids); the folder's place on this computer and other people's
// refused changes only for Manage level (everyone else sees their own refused changes).
export default function SharePanel({ door, tick, timeZone, dateStyle, toast, edit = true, me = null }) {
  const [info, setInfo] = useState(null);
  const [why, setWhy] = useState("");
  const [asking, setAsking] = useState(false);
  const [repick, setRepick] = useState(false);       // B132: picking another folder splits the computers, so it asks first
  useEffect(() => { window.md.share.get().then(setInfo, () => setInfo(null)); }, []);
  void tick;
  if (!window.md || !window.md.share || !window.md.trial) return null;
  const t = door.transport();
  const when = (at) => at ? `${formatCalendarDate(todayIn(timeZone, at), dateStyle === "short" ? "short" : "long")}, ${formatTimeIn(at, timeZone)}` : "never";
  const pick = async () => {
    setWhy(""); setRepick(false);
    try {
      const i = await window.md.share.pick();
      if (!i.folder) { setInfo(i); return; }
      if (info && info.folder && i.folder === info.folder && door.transport()) { setInfo(i); return; }   // cancelled, or the same folder again: nothing changes
      const t = folderTransport(i);
      // B90 / B118: the store says whether this computer may share that folder (another set-up in it, or a restore made here
      // while the other computer shared); if not, the folder is forgotten at once and the reason shown
      const no = await door.folderProblem(t);
      if (no) { setInfo(await window.md.share.forget()); setWhy(no); return; }
      sharing.startProblem = null;
      setInfo(i);
      await door.setTransport(t, { all: true });                     // B86: this computer's whole history goes into the folder
      toast("Sharing on. Everything on this computer is being written to the folder.", "success");
    } catch (e) { setWhy(String(e.message || e)); }
  };
  const stop = async () => { setAsking(false); const i = await window.md.share.forget(); setInfo(i); await door.setTransport(null); toast("Sharing off. This computer keeps its data."); };
  const refused = door.refused().filter(r => edit || (me && r.by === me.id));
  const nameOf = (id) => personName(door, id);   // B319: never a raw id
  const st = door.status();
  // B170: the refused changes stay visible after sharing stops (they are this computer's record of what it didn't use)
  const refusedList = refused.length ? <div className="refused" data-testid="share-refused"><b>{refused.length} {refused.length === 1 ? "change was" : "changes were"} refused</b> (not used, not passed on):
    <ul>{refused.slice(-10).reverse().map(r => <li key={r.messageId}>{when(r.at)} · {nameOf(r.by)} · {changeWords(r.recordType, r.op)}: {plainReason(r.why)}{r.device ? ` (from ${computerName(door, r.device)})` : ""}{r.source && String(r.source).replace(/\.changes$/, "") !== r.device ? ` · read from the file of ${computerName(door, String(r.source).replace(/\.changes$/, ""))}` : ""}</li>)}</ul></div> : null;
  // B158: files in the folder that weren't read (too big, or the folder holds too much in all)
  // B337 (hostile round 8): a computer's file gone from the folder (retired and tidied away, or lost): said, with what this computer passes on
  const gone = typeof door.missingFiles === "function" ? door.missingFiles() : [];
  const missing = gone.length ? <div className="att att-warning" data-testid="share-missing"><span>{gone.map(m => { const n = computerName(door, m.device); return `${n.charAt(0).toUpperCase() + n.slice(1)}'s file is missing from the shared folder (${m.file}). This computer passes on the ${m.changes} ${m.changes === 1 ? "change" : "changes"} from it that it has, so the other computers still get ${m.changes === 1 ? "it" : "them"}.`; }).join(" ")} If that computer is still in use, check the shared folder.</span></div> : null;
  // Q67 = A: a restore from another computer refused here keeps the computers apart until it is taken over here (or undone there)
  const refusedRestores = typeof door.refusedRestores === "function" ? door.refusedRestores() : [];
  const takeOver = (save) => door.acceptRestore(me, save).then(() => toast("Restore taken over on this computer. The computers are together again.", "success"), e => toast(String(e.message || e), "danger"));
  const apartList = refusedRestores.length ? <div className="att att-danger" data-testid="share-refused-restores" style={{ flexDirection: "column", alignItems: "stretch" }}>
    <b>Refused here: the computers are apart</b>
    <ul>{refusedRestores.map(h => <li key={h.save}>{personName(door, h.by)}&apos;s restore{h.device ? ` on ${computerName(door, h.device)}` : ""} ({h.records} {h.records === 1 ? "record" : "records"}, {when(h.at)}) {edit && me ? <button type="button" className="btn small" onClick={() => takeOver(h.save)}>Take it over</button> : <span className="muted small">Someone at Manage level decides this.</span>}</li>)}</ul>
  </div> : null;
  // B350: a file iCloud keeps in the cloud for now is read at a later sync: said plainly, not as a problem
  const all = t && Array.isArray(t.unread) ? t.unread : [];
  const loading = all.filter(u => /still being downloaded/.test(String(u.why))), bad = all.filter(u => !loading.includes(u));
  const unread = <>{loading.length ? <p className="muted small" data-testid="share-downloading">Still downloading from iCloud: {loading.map(u => computerName(door, String(u.file).replace(".changes", ""))).join(", ")}. Read at a later sync.</p> : null}{bad.length ? <div className="form-err" data-testid="share-unread"><b>Not read from the shared folder:</b> {bad.map(u => `${computerName(door, String(u.file).replace(".changes", ""))}: ${u.why}`).join(" · ")}. Tell the person who looks after the program.</div> : null}</>;
  return (
    <section className="panel" data-testid="share-panel">
      <div className="panel-head"><div><h2>Sharing with other computers</h2>
        <p className="muted">Until REACH has its server, a shared folder (for example in iCloud) keeps the computers the same. Each computer writes only its own file there. Passwords and PINs never go into it: each computer keeps its own.</p></div></div>
      {info && info.folder ? <>
        {edit ? <><div className="kv"><span>Folder</span><b data-testid="share-folder">{info.folder}</b></div>
        <div className="kv"><span>This computer's file</span><span className="mono">{info.device}.changes</span></div></> : <div className="kv"><span>Folder</span><b data-testid="share-folder">shared (Manage level sees where)</b></div>}
        <div className="kv"><span>Last read</span><span data-testid="share-last">{t && t.lastReadAt ? when(t.lastReadAt) : "not yet"}{st.server === "offline" ? " · the folder can't be reached right now" : ""}</span></div>
        <div className="kv"><span>Other computers</span><span data-testid="share-others">{t && t.others && t.others.length
          ? t.others.map(o => `${computerName(door, o.file.replace(".changes", ""))}: ${o.messages} ${o.messages === 1 ? "change" : "changes"}, latest ${when(o.lastAt)}`).join(" · ")
          : "none yet: the other computer appears once it has picked this folder"}</span></div>
        {door.later ? <div className="form-err" data-testid="share-later">{door.later} {door.later === 1 ? "change is" : "changes are"} dated more than 20 minutes ahead of this computer's clock. {door.later === 1 ? "It waits" : "They wait"} until the time is reached. Check the date and time on the other computer.</div> : null}
        {apartList}
        {unread}
        {missing}
        {refusedList}
        {edit ? <div className="acts">{repick ? <div className="att att-warning" data-testid="share-repick"><span>Pick another folder? This computer then stops reading and writing the folder above. The other computers stay with it, so the computers split until every one of them picks the same new folder.</span>
            <button type="button" className="btn small" onClick={() => setRepick(false)}>Cancel</button><button type="button" className="btn small" onClick={pick}>Pick another folder</button></div>
          : <button type="button" className="btn small" onClick={() => { setAsking(false); setRepick(true); }}>Pick another folder…</button>}
          {repick ? null : asking ? <><span className="muted small">Stop sharing? This computer keeps its data; changes stop travelling.</span><button type="button" className="btn small" onClick={() => setAsking(false)}>Cancel</button><button type="button" className="btn small danger" onClick={stop}>Stop sharing</button></>
            : <button type="button" className="btn small" onClick={() => setAsking(true)}>Stop sharing…</button>}</div> : <p className="muted small" data-testid="share-readonly">Only Manage level picks or stops the shared folder.</p>}
      </> : <>
        {info && info.chosen ? <div className="form-err">The folder chosen before can't be found{edit ? ` (${info.chosen})` : ""}. Is iCloud Drive on? {edit ? "Pick it again." : "Tell a Manage-level person."}</div> : null}
        {refusedList}
        {edit ? <div className="acts"><button type="button" className="btn primary" onClick={pick} data-testid="share-pick">Pick the shared folder…</button></div> : <p className="muted small" data-testid="share-readonly">This computer isn't sharing. Only Manage level picks the shared folder.</p>}
      </>}
      {!why && sharing.startProblem && !door.transport() ? <div className="form-err" role="alert" data-testid="share-start-problem">Not sharing: {sharing.startProblem}</div> : null}
      {why ? <div className="form-err" role="alert">{why}</div> : null}
    </section>
  );
}

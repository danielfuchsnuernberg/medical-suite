import { useEffect, useState } from "react";
import { checkBackup, summaryOf } from "@md/store";
import { formatCalendarDate, formatTimeIn, todayIn } from "@md/core";
import { Frame } from "./SignIn.jsx";
import { refillFromFolder, startAgain } from "../state/useDoor.js";
import { ownAfterRestore, clockBehindBy } from "../state/recoverOwn.js";

// B183: this computer was set up (main.cjs keeps the mark outside the database), but its data is now empty or can't be read.
// The program never shows “Set up this computer” over data that was there: it says so and offers this computer's backups.
// A restore here puts back this computer's own messages exactly as the backup holds them (nothing is set back on another
// computer: no restore event is made). Passwords are never in a backup, so afterwards a Manage-level person from the backup
// chooses a new password on this computer (the set-up screen), which every computer logs and shows (B85).
// B220: on a computer that shares a folder this screen comes first too (the folder is one of the choices here, never taken
// unasked), and it says that passwords and PINs were only on this computer.
// B231: the backups newest written first, each with when it was written (the date in its name can be a wrong clock's).
// B238: a backup made by an older version (changes marked “this-computer” or not marked) counts as this computer's own.
// B235: only this computer's own backups are put back here; one made on another computer would set the other computers back
// without asking them, so it goes through Settings › Backup (the others are asked first).
// B234: with no backup and no shared folder there is nothing to put back: setting up as a new computer is offered, after a
// plain warning.
const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const written = (t) => { if (!Number.isFinite(Number(t)) || !t) return ""; const z = zone(); return `written ${formatCalendarDate(todayIn(z, Number(t)), "long")}, ${formatTimeIn(Number(t), z)}`; };

export default function DataLost({ backend, error, door, onFound }) {
  const [list, setList] = useState(null);
  const [pick, setPick] = useState("");
  const [ok, setOk] = useState(false);
  const [why, setWhy] = useState("");
  const [busy, setBusy] = useState(false);
  const [share, setShare] = useState(null);       // { device, folder, chosen } from main.cjs
  const [folderWhy, setFolderWhy] = useState("");
  const [fresh, setFresh] = useState(false);       // B234: the warning before setting up as a new computer
  const [freshOk, setFreshOk] = useState(false);
  useEffect(() => { window.md.backups.list().then(l => { setList(l); if (l[0]) setPick(l[0].name); }, () => setList([])); }, []);
  useEffect(() => { window.md.share.get().then(setShare, () => setShare({})); }, []);
  const device = share && typeof share.device === "string" ? share.device : null;
  const sharedFolder = share && share.chosen ? String(share.chosen) : null;
  const restore = async (e) => {
    e.preventDefault(); setWhy("");
    if (!pick) { setWhy("Pick a backup."); return; }
    if (!ok) { setWhy("Tick the box to confirm. Nothing was changed."); return; }
    setBusy(true);
    try {
      const text = await window.md.backups.read(pick);
      let c = checkBackup(text, undefined, { real: true });
      // a backup made before any stock was entered is still this computer's data (nothing here can be wiped by it)
      if (!c.ok && /has no stock in it/.test(c.why)) { const o = JSON.parse(text); if (summaryOf(o.data.messages).people > 0) c = { ok: true, messages: o.data.messages, dataVersion: o.dataVersion }; }
      if (!c.ok) { setWhy(c.why); return; }
      // B235: this computer's own backup only (it holds changes this computer made)
      // B238: a backup of an older version (up to 143d8e6, before computers had names) marks its changes "this-computer" or
      // not at all: it was made on this computer (that version shared nothing), so it is this computer's own too
      const named = c.messages.filter(m => m && typeof m.device === "string" && /^mac-/.test(m.device));
      const olderOwn = !named.length && c.messages.some(m => m && (m.device === undefined || m.device === "this-computer"));
      if (!olderOwn && (!device || !c.messages.some(m => m && m.device === device))) {
        setWhy("This backup was made on another computer, so it isn't put back here: that would set the other computers back without asking them. Take the data from the shared folder instead, or restore this backup later in Settings › Backup, where the other computers are asked first. Nothing was changed.");
        return;
      }
      if (!backend) throw new Error("This computer's data store can't be opened at all. Nothing was changed.");
      await backend.replace(c.messages, { toOutbox: true });   // shared again if this computer shares a folder (each message is kept once)
      await backend.setMeta({ schemaVersion: c.dataVersion, seeded: true });
      // B336: how much this computer itself wrote (the backup and its own file in the shared folder), so its own later changes in
      // that file are taken back as its own, never as "another computer using this name"
      if (device) {
        let fileText = null;
        if (sharedFolder) try { fileText = await window.md.share.read(`${device}.changes`); } catch { /* not there (yet): the backup alone */ }
        const own = ownAfterRestore(c.messages, fileText, device);
        if (own) await backend.setMeta({ own });
      }
      startAgain();   // B275: never after a failed write
    } catch (e2) { setWhy(String(e2 && e2.message || e2)); }
    finally { setBusy(false); }
  };
  // B338: the folder holds changes, but even the oldest is dated after this computer's clock (a clock set back)
  const clockWrong = async () => {
    try { const names = await window.md.share.list(); const texts = []; for (const n of names) { try { texts.push(await window.md.share.read(n)); } catch { /* not readable now */ } } return clockBehindBy(texts, Date.now()) > 0; } catch { return false; }
  };
  const refill = async () => {
    setFolderWhy(""); setBusy(true);
    try {
      if (!door) throw new Error("This computer's data store can't be opened at all. Nothing was changed.");
      const no = await refillFromFolder(door);
      if (no) { setFolderWhy(no); return; }
      if (!door.records("person").length && await clockWrong()) { setFolderWhy("Nothing came back from the shared folder because this computer's date and time are wrong: everything in the folder is dated later than this computer's clock. Set the date and time right (System Settings › General › Date & Time, set automatically), then press this button again. Nothing was changed."); return; }
      if (!door.records("person").length) { setFolderWhy("Nothing came back from the shared folder yet. Has iCloud finished downloading it? Try again in a moment."); return; }
      onFound();
    } catch (e2) { setFolderWhy(String(e2 && e2.message || e2)); }
    finally { setBusy(false); }
  };
  const nothing = list !== null && list.length === 0 && !sharedFolder;
  return (
    <Frame title="This computer's data couldn't be read" testid="data-lost"
      sub="This computer was set up before, but its data is now missing or damaged. Nothing was changed. Put it back below. Don't set the computer up again: that would start empty.">
      {error ? <p className="muted small" data-testid="data-lost-error">What the computer said: {String(error).slice(0, 200)}</p> : null}
      <p className="muted small" data-testid="data-lost-passwords">Passwords and PINs are kept only on this computer, never in a backup or the shared folder, so they are gone. After the data is back, a Manage-level person chooses a new password here, and gives everyone else a one-time password in Settings › People and access. Doctors set their PIN again. Every computer is told.</p>
      {sharedFolder ? <div className="joinbox" data-testid="data-lost-folder">
        <b>This computer shares a folder.</b> The other computers still have the shared data: take it from the folder again.
        <button type="button" className="btn small" onClick={refill} disabled={busy || !door} data-testid="data-lost-refill">Take the data from the shared folder</button>
        {folderWhy ? <span className="form-err" role="alert" data-testid="data-lost-folder-why">{folderWhy}</span> : null}
      </div> : null}
      {list === null ? <p className="muted">Looking for backups…</p>
        : list.length === 0 ? <div className="form-err" role="alert" data-testid="data-lost-none">There are no backups on this computer.{sharedFolder ? " Take the data from the shared folder above." : " Tell the person who looks after the program."} Don't set the computer up again unless you are sure there was nothing on it.</div>
        : <form className="form" onSubmit={restore}>
          <label className="field"><span>Backup to restore (newest written first)</span>
            <select aria-label="Backup to restore" value={pick} onChange={e => { setPick(e.target.value); setWhy(""); }} data-testid="data-lost-pick">
              {list.map(b => <option key={b.name} value={b.name}>{b.name.replace(/^medical-suite-backup-/, "").replace(/\.json$/, "")} · {written(b.writtenAt) || "written ?"} · {Math.max(1, Math.round(b.size / 1024)).toLocaleString("en")} KB</option>)}
            </select>
          </label>
          <label className="check"><input type="checkbox" checked={ok} onChange={e => setOk(e.target.checked)} /> <span>Put this computer's data back as it was in this backup. Changes made after it are lost unless another computer still has them.</span></label>
          {why ? <div className="form-err" role="alert" data-testid="data-lost-why">{why}</div> : null}
          <button type="submit" className="btn primary" disabled={busy} data-testid="data-lost-restore">{busy ? "Restoring…" : "Restore this backup"}</button>
        </form>}
      {nothing && door ? <div className="joinbox" data-testid="data-lost-new">
        {!fresh ? <><span>Nothing here can be put back.</span> <button type="button" className="btn small" onClick={() => setFresh(true)}>Set up as a new computer…</button></>
          : <>
            <b>Set up as a new computer?</b> This computer was set up before, but no data, no backup and no shared folder are left. If it really held nothing of value (for example a new computer, or a mark copied by mistake), it can start again with no data. If it held real data, stop here and tell the person who looks after the program.
            <label className="check"><input type="checkbox" checked={freshOk} onChange={e => setFreshOk(e.target.checked)} data-testid="data-lost-new-ok" /> <span>I understand: this computer starts with no data.</span></label>
            <button type="button" className="btn small" disabled={!freshOk} onClick={onFound} data-testid="data-lost-new-go">Set up as a new computer</button>
          </>}
      </div> : null}
    </Frame>
  );
}

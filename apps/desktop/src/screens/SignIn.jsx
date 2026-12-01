import { useEffect, useState } from "react";
import { folderTransport, storageBroken, DISK_FULL } from "../state/useDoor.js";
import { DoorError } from "@md/store";
import { MIN_PASSWORD, OFFICES } from "@md/core";
import Icon from "../components/Icon.jsx";
import { appName } from "../state/appName.js";
import ModeSwitch from "../components/ModeSwitch.jsx";
import { newestAheadBy, clockBehindText } from "../state/recoverOwn.js";

// B353 (hostile round 9): how many minutes the shared folder's newest change is ahead of this clock (0: none more than 20 minutes, B383)
async function minutesBehind() {
  try {
    const texts = [];
    for (const n of await window.md.share.list()) { try { texts.push(await window.md.share.read(n)); } catch { /* not readable now */ } }
    const ms = newestAheadBy(texts, Date.now());
    return ms ? Math.max(11, Math.round(ms / 60000)) : 0;
  } catch { return 0; }
}

// F2 — before the program opens: first start (set up), sign in, and "choose your own password" after a one-time one.
// Until the server exists, passwords live on this computer only (Q22 = A). There is no "Acting as" (B12).

export function Frame({ title, sub, children, demo, testid }) {
  return (
    <div className="signin" data-testid={testid}>
      <div className="signin-card">
        <div className="signin-head">
          <span className="mark"><Icon name="plus" stroke={2.4} /></span>
          <div><div className="signin-app">{appName()}</div><h1>{title}</h1></div>
        </div>
        {sub ? <p className="signin-sub">{sub}</p> : null}
        {children}
        <ModeSwitch compact />
      </div>
      {demo ? <span className="demo-mark">DEMO DATA</span> : null}
    </div>
  );
}

// B296: when the store refuses while signing in (the person was archived on another computer during the check, or this computer
// couldn't keep the note), a plain answer: never the store's own "Refused: … Nothing was saved." text
const storeRefused = (e) => e instanceof DoorError || /^Refused: /.test(String(e && e.message || ""));
export function plainSignInTrouble(e, accounts, personId, what) {
  if (storageBroken()) return DISK_FULL;
  const p = accounts.person(personId);
  if (p && p.state !== "Active") return `${String(p.name)} was archived on another computer. Ask Management.`;
  if (!p) return "This person is no longer on this computer's list. Ask Management.";
  if (storeRefused(e)) return what;
  return String(e && e.message || e);
}

const Problem = ({ text }) => text ? <div className="form-err" role="alert" data-testid="signin-error">{text}</div> : null;

// B148: the picked name is kept outside the screen too, so a redraw of the screen just after the program opens never loses it
let picked = "";
export function SignIn({ accounts, demo, baseName, onSignedIn }) {
  const people = accounts.people();
  const [who, setWhoState] = useState(() => picked && people.some(p => p.id === picked) ? picked : "");
  const setWho = (v) => { picked = v; setWhoState(v); };
  const [pw, setPw] = useState("");
  const [stay, setStay] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (!who) { setErr("Pick your name from the list."); return; }
    if (!pw) { setErr("Type your password."); return; }   // B311: never sent empty (it would count as a wrong password)
    setBusy(true); setErr("");
    try {
      const r = await accounts.signIn(who, pw);
      if (!r.ok) { setErr(r.why); setPw(""); return; }
      picked = "";
      onSignedIn(who, { stay, mustChange: r.mustChange, proof: r.mustChange ? pw : "" });
    } catch (e2) { setErr(plainSignInTrouble(e2, accounts, who, "Not signed in: this computer couldn't finish signing in just now. Try again; if it happens again, tell a Manage-level person.")); }
    finally { setBusy(false); }
  };
  return (
    <Frame title="Sign in" sub={baseName} demo={demo} testid="signin">
      {/* B207: set up before, but nobody here can sign in any more (everyone with a password on this computer was archived or
          deleted elsewhere): set-up is not offered again (anyone could make themselves Management) */}
      {typeof accounts.nobodyCanSignIn === "function" && accounts.nobodyCanSignIn() ? <div className="form-err" role="alert" data-testid="nobody-can-sign-in">Nobody can sign in on this computer: no active person has a password here any more. A one-time password can only be given by someone signed in on this computer, so tell the person who looks after the program. They can clear this computer's data and join the shared folder again (passwords are kept per computer).</div> : null}
      <form className="form" onSubmit={submit}>
        <label className="field"><span>Your name</span>
          <select value={who} onChange={e => { setWho(e.target.value); setErr(""); }} aria-label="Your name">
            <option value="">Pick your name…</option>
            {people.map(p => <option key={p.id} value={p.id}>{String(p.name)}{p.job ? ` · ${String(p.job)}` : ""}</option>)}
          </select>
        </label>
        <label className="field"><span>Password</span>
          <input type="password" value={pw} onChange={e => setPw(e.target.value)} aria-label="Password" autoComplete="current-password" />
        </label>
        <label className="check"><input type="checkbox" checked={stay} onChange={e => setStay(e.target.checked)} aria-label="Stay signed in on this computer" />
          <span>Stay signed in on this computer<small>Only on your own computer. The program then also opens without internet.</small></span>
        </label>
        <Problem text={err} />
        <button type="submit" className="btn primary" disabled={busy}>Sign in</button>
        <p className="form-note">No password on this computer yet, or forgotten it? A Manage-level person gives you a one-time password in Settings › People and access.</p>
        {demo ? <p className="form-note demo-note" data-testid="demo-password">DEMO: every DEMO person's password is <b>demo</b>.</p> : null}
      </form>
    </Frame>
  );
}

export function ChooseOwn({ accounts, person, proof, demo, onDone, onCancel }) {
  const [pw, setPw] = useState(""); const [again, setAgain] = useState("");
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr("");
    try { await accounts.setOwnPassword(person.id, proof, pw, again); onDone(); }
    catch (e2) { setErr(plainSignInTrouble(e2, accounts, person.id, "This couldn't be finished just now. Press Cancel and sign in again: with your new password if it works, otherwise with the one-time password.")); }
    finally { setBusy(false); }
  };
  return (
    <Frame title="Choose your own password" sub={`${person.name}: you signed in with a one-time password. Choose your own now; the one-time password then stops working.`} demo={demo} testid="choose-own">
      <form className="form" onSubmit={submit}>
        <label className="field"><span>New password (at least {MIN_PASSWORD} characters)</span>
          <input type="password" value={pw} onChange={e => setPw(e.target.value)} aria-label="New password" autoComplete="new-password" /></label>
        <label className="field"><span>The same again</span>
          <input type="password" value={again} onChange={e => setAgain(e.target.value)} aria-label="New password again" autoComplete="new-password" /></label>
        <Problem text={err} />
        <div className="row"><button type="submit" className="btn primary" disabled={busy}>Save and open</button>
          <button type="button" className="btn" onClick={onCancel}>Cancel</button></div>
      </form>
    </Frame>
  );
}

/** F12.12: someone entered as a doctor types their own medical code before they open the program. */
export function MedicalCode({ accounts, person, demo, onDone, onCancel }) {
  const [code, setCode] = useState("");
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr("");
    try { await accounts.setMedicalCode(person, code); onDone(); }
    catch (e2) { setErr(String(e2.message || e2)); }
    finally { setBusy(false); }
  };
  return (
    <Frame title="Your medical code" sub={`${person.name}: Management entered you as a doctor. Type your medical code (your registration number). Only with it do you count as a doctor here: on the doctors' list, and as Head Doctor.`} demo={demo} testid="medical-code">
      <form className="form" onSubmit={submit}>
        <label className="field"><span>Medical code</span>
          <input value={code} onChange={e => setCode(e.target.value)} aria-label="Medical code" autoComplete="off" /></label>
        <p className="muted small">The program can't check it with the Medical Board: it's taken on trust and logged. Only Management and you see it.</p>
        <Problem text={err} />
        <div className="row"><button type="submit" className="btn primary" disabled={busy}>Save and open</button>
          <button type="button" className="btn" onClick={onCancel}>Sign out</button></div>
      </form>
    </Frame>
  );
}

export function SetUp({ accounts, baseName, demo, onDone, door }) {
  const managers = accounts.people().filter(p => p.level === "Manage");
  const [who, setWho] = useState(managers.length ? "" : "new");
  useEffect(() => { setWho(w => managers.length && w === "new" ? "" : w); }, [managers.length]);   // people arrived from the shared folder
  // B79 (A10): a second computer joins the shared folder before setting up, so its person comes from there (never twice)
  const [joinWhy, setJoinWhy] = useState("");
  const [joined, setJoined] = useState(false);
  // B219: once a folder was picked, the new-person form is never offered on this screen (someone following it would start a
  // second, separate set of data); the folder is to be fixed and picked again
  const [tried, setTried] = useState(false);
  const [behind, setBehind] = useState(0);   // B353: minutes this clock is behind the folder's newest change
  // B118: a folder that doesn't work out (no Management person in it, or it can't be read) is forgotten at once, so this
  // computer never keeps writing to a wrong folder; and once a folder was picked, only a name from it can be set up here.
  const forget = async () => { try { await door.setTransport(null); } catch { /* nothing to stop */ } try { await window.md.share.forget(); } catch { /* not remembered anyway */ } setJoined(false); };
  const join = async () => {
    setJoinWhy("");
    let i = null;
    try {
      i = await window.md.share.pick();
      if (!i || !i.folder) { await forget(); return; }
      setTried(true);
      const t = folderTransport(i);
      const no = await door.folderProblem(t);                      // B118: the store's check, before anything is read in
      if (no) { await forget(); setJoinWhy(`This computer didn't join that folder: ${no}`); return; }
      await door.setTransport(t);
      if (!accounts.people().some(p => p.level === "Manage")) {
        try { await door.sync(); } catch { /* the reason below still holds */ }
        // B219: the other computers' changes wait because they look dated in the future: this Mac's clock is behind
        const ahead = Number(door.later) || 0;
        await forget();
        setJoinWhy(ahead && !accounts.people().some(p => p.level === "Manage")
          ? `This computer's date and time are behind the other computers' (${ahead} ${ahead === 1 ? "change" : "changes"} in that folder ${ahead === 1 ? "is" : "are"} dated ahead of this computer's clock), so it didn't join. Set the date and time right in System Settings › General › Date & Time (switch on “Set time and date automatically”), then pick the folder again. The folder itself is fine.`
          : "Nobody from Management is in that folder yet, so this computer didn't join it. Is it the right folder, and has iCloud finished downloading it? Pick it again when it is.");
        return;
      }
      // B353: the other computer's newest changes are dated more than 20 minutes (B383) ahead of this clock: they wait here (until this
      // clock reaches them), so setting up can fail for a while. The clock is named, above the form; the folder stays joined.
      setBehind(Number(door.later) ? await minutesBehind() : 0);
      setJoined(true);
    } catch (e) { if (i && i.folder) await forget(); setJoinWhy(`This computer didn't join that folder: ${String(e.message || e)}`); }
  };
  const canJoin = !!(window.md && window.md.trial && window.md.share && door);
  const [name, setName] = useState(""); const [job, setJob] = useState(""); const [office, setOffice] = useState("Management");
  const [pw, setPw] = useState(""); const [again, setAgain] = useState("");
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr("");
    try {
      if (!who) throw new Error("Pick your name from the list.");
      const p = await accounts.setUp(who === "new" ? { name, job, office } : { personId: who }, pw, again);
      onDone(p.id);
    } catch (e2) {
      // B353: the person was refused while changes from the shared folder wait because this clock is behind: the clock is named
      const who = /Only an active Manage-level person|Pick your name from the list of Manage-level people/.test(String(e2 && e2.message || ""));
      const n = who && door && Number(door.later) && window.md && window.md.share ? await minutesBehind() : 0;
      setBehind(n);
      setErr(n ? clockBehindText(n) : String(e2.message || e2));
    }
    finally { setBusy(false); }
  };
  return (
    <Frame title="Set up this computer" sub={`Nobody can sign in on this computer yet. The first person from Management sets it up with their own account. After that, you give everyone else a one-time password in Settings › People and access.`} demo={demo} testid="setup">
      {canJoin && !managers.length ? <div className="joinbox" data-testid="join-share">
        <b>Joining another computer?</b> If someone already set up the trial and shares a folder with you, pick that folder first. Your name then appears below.
        <button type="button" className="btn small" onClick={join}>Pick the shared folder…</button>
        {joinWhy ? <span className="form-err" role="alert">{joinWhy}</span> : null}
      </div> : null}
      {behind > 0 && !err && door && Number(door.later) ? <div className="form-err" role="alert" data-testid="clock-behind">{clockBehindText(behind)}</div> : null}
      {tried && !managers.length && !joined ? (
        <p className="form-note" data-testid="join-first">Join the shared folder first (above). Once it works, your name appears here. If this computer is really the first of the trial, close the program and open it again to set it up on its own.</p>
      ) : <form className="form" onSubmit={submit}>
        {managers.length || joined ? (
          <label className="field"><span>You (Manage level)</span>
            <select value={who} onChange={e => setWho(e.target.value)} aria-label="You">
              <option value="">Pick your name…</option>
              {managers.map(p => <option key={p.id} value={p.id}>{String(p.name)}</option>)}
            </select></label>
        ) : (<>
          <label className="field"><span>Your name</span><input value={name} onChange={e => setName(e.target.value)} aria-label="Your name" autoComplete="name" /></label>
          <label className="field"><span>Your job</span><input value={job} onChange={e => setJob(e.target.value)} aria-label="Your job" placeholder="e.g. Base manager" /></label>
          <label className="field"><span>Your REACH office</span><select value={office} onChange={e => setOffice(e.target.value)} aria-label="Your REACH office">{OFFICES.map(o => <option key={o}>{o}</option>)}</select></label>
          <p className="form-note">You get Manage level.</p>
        </>)}
        <label className="field"><span>Your password (at least {MIN_PASSWORD} characters)</span>
          <input type="password" value={pw} onChange={e => setPw(e.target.value)} aria-label="New password" autoComplete="new-password" /></label>
        <label className="field"><span>The same again</span>
          <input type="password" value={again} onChange={e => setAgain(e.target.value)} aria-label="New password again" autoComplete="new-password" /></label>
        <Problem text={err} />
        <button type="submit" className="btn primary" disabled={busy}>Set up and sign in</button>
        <p className="form-note">{baseName}</p>
      </form>}
    </Frame>
  );
}

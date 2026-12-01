import { useCallback, useEffect, useState } from "react";
import Icon from "./Icon.jsx";
import { appName } from "../state/appName.js";

// Q57 = A (gate 5, data at rest): on a Mac the real side opens only when FileVault encrypts the disk (main.cjs asks
// /usr/bin/fdesetup). Until then the real data is not opened at all: this screen says why and how, with "Check again" and
// "Switch to DEMO". The DEMO side never waits for this.
const OPEN = new Set(["on", "not-needed", "not-checked"]);
export default function FileVaultGate({ children }) {
  const real = !!(window.md && window.md.trial);
  const [state, setState] = useState(real ? null : "not-needed");
  const [busy, setBusy] = useState(false);
  const [why, setWhy] = useState("");
  const check = useCallback(async () => {
    setBusy(true);
    try { const r = await window.md.security.fileVault(); setState(r && typeof r.state === "string" ? r.state : "unknown"); }
    catch { setState("unknown"); }
    finally { setBusy(false); }
  }, []);
  useEffect(() => { if (real) check(); }, [real, check]);
  if (OPEN.has(state)) return children;
  if (state === null) return <div className="opening" data-testid="opening"><div><div className="mark"><Icon name="plus" stroke={2.4} /></div>Opening…</div></div>;
  const toDemo = async () => { setWhy(""); try { await window.md.mode.set("demo"); } catch (e) { const t = String(e.message || e); setWhy(/one kind of data only/.test(t) ? (state === "unpacked" ? "This copy was started for the real data only (npm run trial or the old launcher): close it. Open REACH Medical Suite from the Applications folder." : "This copy of the program opens the real data only. For the DEMO data, start the REACH Medical Suite program itself.") : t.replace(/^Error invoking remote method '[^']+': (Error: )?/, "")); } };
  // Q70 = A (B227): the unpacked program (the source folder, npm run trial, the old launcher) never opens the real data
  if (state === "unpacked") return (
    <div className="signin" data-testid="real-refused" role="alert">
      <div className="signin-card">
        <div className="signin-head">
          <span className="mark"><Icon name="plus" stroke={2.4} /></span>
          <div><div className="signin-app">{appName()}</div><h1>Real data opens only in the installed program</h1></div>
        </div>
        <p className="signin-sub" data-testid="real-refused-text">Real data opens only in the installed REACH Medical Suite (Applications).</p>
        <p className="muted small">This copy was started from the program&apos;s source folder. It is for the DEMO data and for tests: it doesn&apos;t have all of the installed program&apos;s protections. Nothing of the real data was opened or changed. Open <b>REACH Medical Suite</b> from the Applications folder; the real data opens there with <b>Use real data…</b>.</p>
        {why ? <div className="form-err" role="alert">{why}</div> : null}
        <div className="fv-actions">
          <button type="button" className="btn" onClick={toDemo} data-testid="refused-demo">Switch this copy to DEMO</button>
        </div>
      </div>
    </div>
  );
  return (
    <div className="signin" data-testid="filevault-off" role="alert">
      <div className="signin-card">
        <div className="signin-head">
          <span className="mark"><Icon name="plus" stroke={2.4} /></span>
          <div><div className="signin-app">{appName()}</div><h1>Turn on FileVault first</h1></div>
        </div>
        <p className="signin-sub">{state === "off"
        ? "The real data stays closed: this Mac's disk is not encrypted (FileVault is off). If the Mac were lost or stolen, anyone could read the stock, controlled-drug and staff records on it."
        : "The real data stays closed: the program couldn't find out whether this Mac's disk is encrypted (FileVault). If the Mac were lost or stolen, anyone could read the stock, controlled-drug and staff records on it."}</p>
      <ol className="fv-steps" data-testid="filevault-steps">
        <li>Open <b>System Settings › Privacy &amp; Security › FileVault</b> and click <b>Turn On…</b></li>
        <li>Follow the Mac's steps (it asks for your Mac password and how to keep the recovery key). Then come back here and click <b>Check again</b>.</li>
      </ol>
      <p className="muted small">The DEMO data (invented) works without FileVault.</p>
      {why ? <div className="form-err" role="alert">{why}</div> : null}
      <div className="fv-actions">
        <button type="button" className="btn primary" onClick={check} disabled={busy} data-testid="filevault-check">{busy ? "Checking…" : "Check again"}</button>
        <button type="button" className="btn" onClick={toDemo} data-testid="filevault-demo">Switch to DEMO</button>
      </div>
      </div>
    </div>
  );
}

import { useState } from "react";

// B79 (A10, Q3 = B): one program, two kinds of data on this computer: DEMO (invented, for showing and trying) and real
// (the trial). The switch asks first, then the program restarts into the other side. The real side has the red stripe.
export default function ModeSwitch({ compact = false }) {
  const real = !!(window.md && window.md.trial);
  const [asking, setAsking] = useState(false);
  const [why, setWhy] = useState("");
  if (!window.md || !window.md.mode) return null;
  const to = real ? "demo" : "real";
  // Q70 = A (B227): the unpacked program (the source folder) never opens real data: it says where real data opens instead
  if (!real && window.md.source) return (
    <div className={`modesw${compact ? " compact" : ""}`} data-testid="mode-switch">
      <span><b>DEMO data</b> (invented) on this computer. Real data opens only in the installed REACH Medical Suite (Applications).</span>
    </div>
  );
  const go = async () => { setWhy(""); try { await window.md.mode.set(to); } catch (e) { setWhy(String(e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, "")); } };
  return (
    <div className={`modesw${compact ? " compact" : ""}`} data-testid="mode-switch">
      <span>{real ? <><b>Real data</b> (trial) on this computer.</> : <><b>DEMO data</b> (invented) on this computer.</>}</span>
      {asking ? <>
        <span className="ask">{real ? "Switch to DEMO data? The program restarts. The real data stays where it is." : "Switch to real data? The program restarts into the real-data trial."}</span>
        <button type="button" className="btn small" onClick={() => setAsking(false)}>Cancel</button>
        <button type="button" className={`btn small ${real ? "" : "danger"}`} onClick={go}>{real ? "Switch to DEMO" : "Switch to real data"}</button>
      </> : <button type="button" className="btn small" onClick={() => setAsking(true)}>{real ? "Use DEMO data…" : "Use real data…"}</button>}
      {why ? <span className="form-err" role="alert">{why}</span> : null}
    </div>
  );
}

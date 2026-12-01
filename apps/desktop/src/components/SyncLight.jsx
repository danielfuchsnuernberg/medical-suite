import { useEffect, useRef, useState } from "react";

import { formatTimeIn } from "@md/core";
const TIME = (t, tz) => (t ? formatTimeIn(t, tz) : "never");

// The light top right (F3.3): grey = this computer only (no server yet), green = up to date,
// amber = offline with the number waiting, red = a save failed. A click shows the details.
// B241: amber when another computer runs a different version of the program (versionWarn, from the store).
export default function SyncLight({ status, waiting, describe, timeZone, versionWarn = [], apart = 0 }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  // B314: at phone width the details are placed against the window's right edge (below the light), never off its left edge
  const [at, setAt] = useState(null);
  useEffect(() => {
    if (!open) return undefined;
    const place = () => { const b = box.current && box.current.querySelector("button.sync"); setAt(window.innerWidth <= 720 && b ? Math.round(b.getBoundingClientRect().bottom + 6) : null); };
    place(); window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [open]);
  useEffect(() => {
    const close = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    // B147: Escape closes the details too, and the cursor goes back to the light
    const esc = (e) => { if (e.key === "Escape" && box.current && box.current.querySelector(".pop") && !document.querySelector('[role="dialog"][aria-modal="true"]')) { setOpen(false); box.current.querySelector("button.sync")?.focus(); } };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, []);
  let cls = "sl-none", text = "This computer only";
  if (status.error) { cls = "sl-err"; text = "Not saved"; }
  else if (status.server === "online") { cls = status.waiting ? "sl-busy" : "sl-ok"; text = status.waiting ? "Sending…" : "Up to date"; }
  else if (status.server === "offline") { cls = "sl-off"; text = status.waiting ? `Offline · ${status.waiting} waiting` : "Offline"; }
  if (!status.error && versionWarn.length) { cls = "sl-off"; text = "Versions differ"; }
  // Q67 = A: this computer refused a restore: its own changes wait (it still reads the folder) until the computers are together again
  if (!status.error && apart && status.server !== "none") { cls = "sl-off"; text = `Apart · ${apart} waiting`; }
  return (
    <div className="sync-wrap" ref={box}>
      <button type="button" className={`sync ${cls}`} data-testid="sync" data-state={cls} aria-label={`Sync: ${text}`} aria-expanded={open} onClick={() => setOpen(o => !o)}>
        <i aria-hidden="true" /><span className="sync-text">{text}</span>
      </button>
      {open ? (
        <div className={`pop${at !== null ? " pop-narrow" : ""}`} style={at !== null ? { top: at } : undefined} role="dialog" aria-label="Sync details" data-testid="sync-pop">
          <div className="line"><span>Shared server</span><b>{status.server === "none" ? "not set up yet" : status.server === "online" ? "connected" : "no internet"}</b></div>
          <div className="line"><span>Last sync</span><b>{TIME(status.lastSyncAt, timeZone)}</b></div>
          <div className="line"><span>Changes waiting</span><b>{status.waiting}</b></div>
          {status.error ? <div className="pop-err">{status.error}</div> : null}
          {apart ? <div className="pop-err" data-testid="sync-apart">{apart} {apart === 1 ? "change is" : "changes are"} waiting: the computers are apart (a restore was refused here). They are sent once it is settled (Home says how).</div> : null}
          {versionWarn.map(v => <div key={v.key} className="pop-err" data-testid="sync-version">{v.text}</div>)}
          {status.server === "none" ? <p className="pop-note">Everything is saved on this computer. When the shared server exists (a REACH decision), waiting changes are sent by themselves.</p> : null}
          {status.server !== "none" && waiting.length ? <ul className="pop-list">{waiting.slice(-8).reverse().map(c => <li key={c.messageId}>{describe(c)}</li>)}</ul> : null}
        </div>
      ) : null}
    </div>
  );
}

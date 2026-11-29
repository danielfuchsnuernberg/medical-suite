import { useState } from "react";
import { Frame } from "./SignIn.jsx";
import { startAgain } from "../state/useDoor.js";

// B237: the data of the older version (kept under file:// up to 143d8e6) couldn't be carried over completely: the program goes
// no further, says so plainly, and changes nothing (the older data stays where it is).
// B240: an older version was opened again after the update and holds changes this one hasn't: carry them over? (merged by
// message id; nothing here is overwritten). "Not now" asks again only once the older data changes again.
export default function CarryOver({ carry }) {
  const [busy, setBusy] = useState(false);
  const [why, setWhy] = useState(carry.problem || "");
  if (carry.problem || !carry.offer) return (
    <Frame title="This computer's data couldn't be carried over" testid="carry-problem" sub="This version of the program keeps its data in a new place. Bringing the data of the older version over didn't work.">
      <div className="form-err" role="alert" data-testid="carry-problem-why">{why || "No answer came back."}</div>
    </Frame>
  );
  const o = carry.offer;
  const go = async (yes) => {
    setBusy(true); setWhy("");
    try {
      if (yes) { const no = await o.accept(); if (no) { setWhy(no); return; } }
      else await o.decline();
      startAgain();   // B275: never after a failed write
    } catch (e) { setWhy(String(e && e.message || e)); }
    finally { setBusy(false); }
  };
  const n = o.missing.toLocaleString("en");
  return (
    <Frame title="The older version was used on this computer" testid="carry-offer"
      sub={`An older version of the program was opened on this computer after the update, and it holds ${n} ${o.missing === 1 ? "change" : "changes"} this version doesn't have.`}>
      <p className="muted small">Carry them over: they are added to this version's data, nothing here is overwritten. Passwords and PINs stay as they are in this version. From now on, open only this version (an older one doesn't see what this one does).</p>
      {why ? <div className="form-err" role="alert" data-testid="carry-offer-why">{why}</div> : null}
      <div className="row">
        <button type="button" className="btn primary" disabled={busy} onClick={() => go(true)} data-testid="carry-offer-yes">{busy ? "Carrying over…" : `Carry the ${n} ${o.missing === 1 ? "change" : "changes"} over`}</button>
        <button type="button" className="btn" disabled={busy} onClick={() => go(false)} data-testid="carry-offer-no">Not now</button>
      </div>
    </Frame>
  );
}

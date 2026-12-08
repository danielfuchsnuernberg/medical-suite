import { useState } from "react";
import { mayApprove } from "@md/core";

// B125 (Q53 = A): every controlled-drug action by a doctor (on the doctors' list) asks for her own PIN, in the same box.
// Ordinary stock never asks. Shown only to a doctor; the store checks it again (registerStore.ownPin).
// B445 (Q101 = A, 8 Dec 2026): a doctor with no PIN on this computer yet (the first time, or after a reset) chooses it right here,
// twice; the value is then { newPin, repeat } and the store saves the PIN with the action. She never has to leave the box.
export const needsMyPin = (me) => mayApprove(me);
export default function MyPin({ me, reg, value, onChange, label = "Your PIN" }) {
  const none = needsMyPin(me) && reg.hasPin(me.id) === "none";
  const [a, setA] = useState(""); const [b, setB] = useState("");
  if (!needsMyPin(me)) return null;
  if (none) {
    const put = (x, y) => { setA(x); setB(y); onChange(x && y ? { newPin: x, repeat: y } : ""); };
    return (
      <div className="field" data-testid="my-pin" data-first-pin="1">
        <div className="form-grid">
          <label className="field"><span>Choose your PIN (6–8 digits)</span><input aria-label="Choose your PIN" type="password" inputMode="numeric" autoComplete="new-password" value={a} onChange={e => put(e.target.value, b)} /></label>
          <label className="field"><span>PIN again</span><input aria-label="Your new PIN again" type="password" inputMode="numeric" autoComplete="new-password" value={b} onChange={e => put(a, e.target.value)} /></label>
        </div>
        <small className="hint">You have no PIN on this computer yet. It is saved with this step, kept on this computer only, and asked for every controlled-drug action.</small>
      </div>
    );
  }
  return (
    <label className="field" data-testid="my-pin"><span>{label}</span>
      <input aria-label="Your PIN" type="password" inputMode="numeric" autoComplete="off" value={typeof value === "string" ? value : ""} onChange={e => onChange(e.target.value)} />
      <small className="hint">Every controlled-drug action by a doctor needs it.</small>
    </label>
  );
}

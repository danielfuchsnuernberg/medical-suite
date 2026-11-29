import { mayApprove } from "@md/core";

// B125 (Q53 = A): every controlled-drug action by a doctor (on the doctors' list) asks for her own PIN, in the same box.
// Ordinary stock never asks. Shown only to a doctor; the store checks it again (registerStore.ownPin).
export const needsMyPin = (me) => mayApprove(me);
export default function MyPin({ me, reg, value, onChange, label = "Your PIN" }) {
  if (!needsMyPin(me)) return null;
  const none = reg.hasPin(me.id) === "none";
  return (
    <label className="field" data-testid="my-pin"><span>{label}</span>
      <input aria-label="Your PIN" type="password" inputMode="numeric" autoComplete="off" value={value} onChange={e => onChange(e.target.value)} />
      <small className="hint">{none ? "You have no PIN on this computer yet: set it first under Controlled drugs › Set my PIN." : "Every controlled-drug action by a doctor needs it."}</small>
    </label>
  );
}

import { useState } from "react";
import { mayApprove } from "@md/core";
import Dialog from "./Dialog.jsx";
import MyPin, { needsMyPin } from "./MyPin.jsx";

// B505, B506 (Q124 = A, Q125 = B, 11 Dec 2026): one "Delete item" for doctors and nurses, whatever the stock, with one confirm.
// Nothing is erased: the history stays and "Bring back" returns the item. A controlled drug is deleted by a doctor, with their PIN;
// what is on the shelves is taken out in the register in the same step.

/** The stock of an item in use, per place: [{ place, qty }]. */
export const stockOf = (door, itemId) => door.records("line").filter(l => l.itemId === itemId && l.state === "Active")
  .map(l => ({ place: String(door.get("location", l.locationId)?.name ?? "?"), qty: Number(l.qty) }));

export default function DeleteItem({ item, me, door, store, register, close, done }) {
  const places = stockOf(door, item.id);
  const total = places.reduce((s, p) => s + p.qty, 0);
  const cd = item.controlled === true;
  const blocked = cd && !mayApprove(me);
  const [reason, setReason] = useState("");
  const [pin, setPin] = useState("");
  const [why, setWhy] = useState("");
  const [busy, setBusy] = useState(false);
  const gap = blocked || (cd && needsMyPin(me) && !pin) || (cd && !reason.trim());
  const go = async () => {
    setWhy(""); setBusy(true);
    try {
      if (cd) await register.deleteDrug(me, item.id, { reason, myPin: pin }); else await store.deleteItem(me, item.id);
      done(`${String(item.name)} deleted. To bring it back: Item list › Show deleted.`);
    } catch (e) { setWhy(String(e.message || e)); setBusy(false); }
  };
  const unit = item.unit ? ` ${String(item.unit)}` : "";
  return (
    <Dialog title={`Delete ${String(item.name)}?`} onClose={close} testid="delete-item" footer={<>
      <button type="button" className="btn" onClick={close}>Cancel</button>
      <button type="button" className={`btn danger${cd ? " danger-fill" : ""}`} disabled={gap || busy} onClick={go}>Delete item</button></>}>
      <p>{places.length ? <>It has <b>{total}{unit} in stock</b>: {places.map(p => `${p.place} ${p.qty}`).join(", ")}.</> : <>It is in no place.</>}</p>
      <p>It disappears from every list and bag. You can bring it back.</p>
      {blocked ? <div className="form-err" data-testid="delete-why">This is a controlled drug: only a doctor deletes it.</div> : null}
      {cd && !blocked ? <label className="field"><span>Why (kept in the register)</span><input aria-label="Why it is deleted" value={reason} onChange={e => setReason(e.target.value)} placeholder="e.g. expired, destroyed" />
        <small className="hint">The {total}{unit} in stock are recorded as taken out.</small></label> : null}
      {cd && !blocked ? <MyPin me={me} reg={register} value={pin} onChange={setPin} /> : null}
      {why ? <div className="form-err" role="alert" data-testid="refusal">{why}</div> : null}
    </Dialog>
  );
}

/** Several ticked items at once (ordinary items only; a controlled drug is deleted on its own page). */
export function DeleteMany({ ids, me, door, store, close, done }) {
  const items = ids.map(id => door.get("item", id)).filter(Boolean);
  const ordinary = items.filter(i => i.controlled !== true);
  const skipped = items.length - ordinary.length;
  const [why, setWhy] = useState("");
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setWhy(""); setBusy(true);
    let n = 0;
    try { for (const i of ordinary) { await store.deleteItem(me, i.id); n++; } done(`${n} ${n === 1 ? "item" : "items"} deleted. To bring one back: Item list › Show deleted.`); }
    catch (e) { setWhy(`${n} of ${ordinary.length} deleted. ${String(e.message || e)}`); setBusy(false); }
  };
  return (
    <Dialog title={`Delete ${ordinary.length} ${ordinary.length === 1 ? "item" : "items"}?`} onClose={close} testid="delete-many" footer={<>
      <button type="button" className="btn" onClick={close}>Cancel</button>
      <button type="button" className="btn danger" disabled={!ordinary.length || busy} onClick={go}>Delete {ordinary.length === 1 ? "item" : "items"}</button></>}>
      <ul className="del-list">{ordinary.map(i => <li key={i.id}>{String(i.name)} · {stockOf(door, i.id).reduce((s, p) => s + p.qty, 0)} in stock</li>)}</ul>
      <p>They disappear from every list and bag. You can bring them back.</p>
      {skipped ? <p className="muted">{skipped} controlled {skipped === 1 ? "drug is" : "drugs are"} left out: a doctor deletes {skipped === 1 ? "it" : "them"} on the item's page.</p> : null}
      {why ? <div className="form-err" role="alert" data-testid="refusal">{why}</div> : null}
    </Dialog>
  );
}

import { useState } from "react";
import { isCalendarDate, formatCalendarDate } from "@md/core";
import Dialog from "./Dialog.jsx";
import { restockDone } from "../state/words.js";

// F9 — Restock (+) and dispense (−) (June J7). One box for both, from Store and bags and from the item page.
// The rules (whole number, 1 or more; never more out than is there; controlled drugs only through the register)
// are checked in the inventory store; this box shows its answer and changes nothing on a refusal (B17).
export default function AdjustDialog({ line, item, placeName, kind, store, me, close, done, openRegister }) {
  const out = kind === "dispense";
  const [v, setV] = useState("1");
  const [why, setWhy] = useState("");
  // Q78 = A (B399): a delivery may bring a new lot or expiry; empty = the line's own (the amount joins this line, as before)
  const [lot, setLot] = useState("");
  const [exp, setExp] = useState("");
  const verb = out ? "Take out" : "Restock";
  const unit = item.unit ? ` ${String(item.unit)}` : "";

  if (item.controlled) {
    return (
      <Dialog title={`${verb}: ${String(item.name)}`} onClose={close} testid="adjust" footer={<>
        <button type="button" className="btn" onClick={close}>Close</button>
        <button type="button" className="btn primary" onClick={openRegister}>Open the register</button></>}>
        <p data-testid="cd-note">This is a <b>controlled drug</b>. {out ? "Taking it out" : "Receiving it"} goes through the controlled-drug register, with the running balance (a nurse: with {out ? "a doctor's approval and " : ""}a witness). There is no plain {out ? "take out" : "restock"}.</p>
      </Dialog>
    );
  }

  const go = async () => {
    setWhy("");
    try {
      if (!out && typeof store.restock === "function") {
        const r = await store.restock(me, line.id, v, { lot, expiry: exp });
        done(restockDone(r, { amount: v.trim(), item: String(item.name), place: placeName(line.locationId), wasLot: line.lot ?? "", date: (d) => (isCalendarDate(d) ? formatCalendarDate(d, "long") : String(d)) }));
      } else { const now = await store.adjust(me, line.id, kind, v); done(`${out ? "Taken out:" : "Restocked"} ${v.trim()} · ${String(item.name)} now ${now}`); }
    }
    catch (e) { setWhy(String(e.message || e)); }
  };
  return (
    <Dialog title={`${verb}: ${String(item.name)}`} onClose={close} testid="adjust" footer={<>
      <button type="button" className="btn" onClick={close}>Cancel</button>
      <button type="button" className="btn primary" onClick={go}>{verb}</button></>}>
      <p className="muted">{placeName(line.locationId)} · currently <b>{Number(line.qty)}</b>{unit}</p>
      <label className="field"><span>{out ? "How many to take out" : "How many to add"}</span>
        <input aria-label={out ? "How many to take out" : "How many to add"} inputMode="numeric" value={v} onChange={e => setV(e.target.value)} onKeyDown={e => { if (e.key === "Enter") go(); }} />
        <small className="hint">Whole numbers, 1 or more{out ? `, at most ${Number(line.qty)}` : ""}.</small></label>
      {out ? null : <>
        <label className="field"><span>Lot (if it's a new lot)</span>
          <input aria-label="Lot (if it's a new lot)" value={lot} onChange={e => setLot(e.target.value)} placeholder={line.lot ? String(line.lot) : "no lot number"} />
          <small className="hint">Empty = this line's lot{line.lot ? ` (${String(line.lot)})` : " (none)"}.</small></label>
        <label className="field"><span>Expiry</span><input aria-label="Expiry" type="date" value={exp} onChange={e => setExp(e.target.value)} />
          {/* The box follows the Mac's own date order; the line below says it plainly (as in Edit) */}
          <small className="hint" data-testid="restock-expiry-reads">{exp ? (isCalendarDate(exp) ? `Expires ${formatCalendarDate(exp, "long")}` : "Not a date") : `Empty = this line's expiry${line.expiry && isCalendarDate(String(line.expiry)) ? ` (${formatCalendarDate(String(line.expiry), "long")})` : " (none)"}`}</small></label>
        {newLot(line, lot, exp) ? <p className="muted small" data-testid="restock-new-lot">{lot.trim() && lot.trim().toLowerCase() !== String(line.lot ?? "").trim().toLowerCase() ? `New lot ${lot.trim()}` : "New expiry"}: the {v.trim() || "amount"} go onto that lot's own line in {placeName(line.locationId)}, a new line if there is none yet. This line stays as it is.</p> : null}
      </>}
      {why ? <div className="form-err" role="alert" data-testid="refusal">{why} Nothing was changed.</div> : null}
    </Dialog>
  );
}

// Q78: the typed lot or expiry differs from the line's own (empty = the line's own)
function newLot(line, lot, exp) {
  const l = lot.trim(), e = exp.trim();
  return (!!l && l.toLowerCase() !== String(line.lot ?? "").trim().toLowerCase()) || (!!e && e !== String(line.expiry ?? ""));
}

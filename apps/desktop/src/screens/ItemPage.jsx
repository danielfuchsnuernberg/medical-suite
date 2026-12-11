import { useMemo, useState } from "react";
import { can, mayApprove, mayChangeStock, shownNumbers, stockStatus, placeStatus, todayIn, formatCalendarDate, formatTimeIn, isCalendarDate, SAME_DRUG_ANSWERS } from "@md/core";
import Icon from "../components/Icon.jsx";
import ExpiryBadge from "../components/ExpiryBadge.jsx";
import Dialog from "../components/Dialog.jsx";
import MyPin, { needsMyPin } from "../components/MyPin.jsx";
import AdjustDialog from "../components/AdjustDialog.jsx";
import DeleteItem from "../components/DeleteItems.jsx";
import { LogList, words } from "./Activity.jsx";

// F8 — Item page (June J6): stock per place with lot, expiry and status; the item's movements; move, edit, add a place,
// archive / reactivate, delete a mistake. Every rule is checked again in the inventory store, not only here.
// Restock and dispense (F9) and the EDP panel (F17) come later.

// B394 (final normal-use round 6): archiving the line that held the required amount passes it to the item's other line in that place
const archivedWords = (r, where, isStore, door) => {
  if (!r || !r.carriedTo) return "Removed from this place. It can be brought back.";
  const h = door.get("line", r.carriedTo);
  const lot = h && h.lot ? ` (lot ${String(h.lot)})` : "";
  return isStore ? `Removed. ${where} keeps its reorder level of ${r.required}: it moved to the other entry there${lot}.` : `Removed. ${where} still has to carry ${r.required}: the required amount moved to the other entry there${lot}.`;
};

const STOCK_WORDS = {
  out: () => ["b-danger", "Out of stock"],
  low: (store) => ["b-warning", store ? "Below reorder level" : "Below required"],
  none: (store) => ["b-muted nodot", store ? "No reorder level" : "No required amount"],
  ok: (store) => ["b-success", store ? "In stock" : "At or above required"],
};

export default function ItemPage({ itemId, me, door, inv, store, tick, today, timeZone, dateStyle, back, backLabel = "Back to Store and bags", toast, openRegister, register, countAt }) {
  const item = door.get("item", itemId);
  const [dlg, setDlg] = useState(null);          // { kind: "move" | "edit" | "add" | "delete", lineId?, type? }
  const [why, setWhy] = useState("");
  const work = mayChangeStock(me);   // A9 (B78)
  const all = useMemo(() => door.log(), [door, tick]);
  const w = useMemo(() => words(door, all, "long", itemId), [door, all, itemId]);   // Q92 = A: the name once, as the heading
  if (!item) return <div className="placeholder" data-testid="item-page"><h2>This item isn't there any more.</h2><button type="button" className="btn" onClick={back}>{backLabel}</button></div>;

  const place = (id) => door.get("location", id);
  const placeName = (id) => String(place(id)?.name ?? "?");
  const lines = door.records("line").filter(l => l.itemId === itemId)
    .sort((a, b) => (a.state === "Active" ? 0 : 1) - (b.state === "Active" ? 0 : 1) || (place(a.locationId)?.kind === "store" ? 0 : 1) - (place(b.locationId)?.kind === "store" ? 0 : 1) || placeName(a.locationId).localeCompare(placeName(b.locationId)));
  const active = lines.filter(l => l.state === "Active");
  const total = active.reduce((s, l) => s + Number(l.qty), 0);
  // B386: a line's stock word is the item's in that place, over all its active lines (a second lot restocked from the Store counts too)
  const ps = placeStatus(active.filter(l => place(l.locationId)?.state !== "Archived"), (id) => place(id)?.kind === "store");
  // B386: the place already has a line of this item with an amount set: it counts for a new lot's line too (no Edit needed)
  const setThere = (to, destId) => door.records("line").some(x => x.itemId === itemId && x.locationId === to && x.id !== destId && x.state === "Active" && x.required !== null && x.required !== undefined);
  const statusOf = (l, isStore) => ps.get(l.id) ?? stockStatus(l, { store: isStore });
  const places = inv.locations;                                 // places in use, Store first
  const cat = item.categoryId ? String(door.get("category", item.categoryId)?.name ?? "") : "";
  // The item's movements: everything logged for the item and for every line it ever had (by the line's first message).
  const lineIds = new Set(all.filter(e => e.recordType === "line" && e.op === "create" && e.data.itemId === itemId).map(e => e.recordId));
  const moves = all.filter(e => (e.recordType === "item" && e.recordId === itemId) || (e.recordType === "line" && lineIds.has(e.recordId)));
  const when = (at) => `${formatCalendarDate(todayIn(timeZone, at), dateStyle === "short" ? "short" : "long")}, ${formatTimeIn(at, timeZone)}`;

  const run = async (fn, ok) => {
    setWhy("");
    try { const r = await fn(); setDlg(null); if (ok) toast(typeof ok === "function" ? ok(r) : ok, "success"); return true; }
    catch (e) { setWhy(String(e.message || e)); return false; }
  };
  const open = (d) => { setWhy(""); setDlg(d); };
  const itemDel = store.deleteProblem(me, "item", itemId) === null;
  // B261: an item named like a controlled drug waits for a doctor (Q80); until then its stock can't change here (the store refuses it)
  const frozen = typeof store.sameDrugProblem === "function" ? store.sameDrugProblem(itemId) : null;

  return (
    <div className="itempage" data-testid="item-page" data-item={itemId}>
      <button type="button" className="btn small backlink" onClick={back}><Icon name="back" width={14} stroke={2} />{backLabel}</button>
      {/* Q93 = A (7 Dec 2026): no banner here; Home says it once (and the controlled-drug box says it where it applies) */}
      {frozen ? <div className="att att-warning" data-testid="same-drug-wait"><Icon name="clock" width={16} stroke={2} /><span>{frozen}</span></div> : null}
      <div className="prof-head">
        <span className="appcard-ic"><Icon name="box" /></span>
        <div className="prof-main">
          <h2>{String(item.name)}</h2>
          <div className="muted">{cat || "No category"}{item.unit ? ` · counted in ${String(item.unit)}` : ""}</div>
          <div className="badges">
            <span className="badge b-accent nodot" data-testid="total">{total} in stock · in {new Set(active.map(l => l.locationId)).size} {new Set(active.map(l => l.locationId)).size === 1 ? "place" : "places"}</span>
            {item.itemNo ? <span className="badge b-muted nodot" data-testid="item-no">{shownNumbers(door.records("item"), "itemNo").get(item.id)}</span> : null}
            {item.controlled ? <span className="badge b-warning nodot">Controlled drug</span> : null}
            {item.controlled !== true && item.controlledNote ? <span className="badge b-muted nodot">no longer controlled: {String(item.controlledNote)}</span> : null}
            {item.state !== "Active" ? <span className="badge b-muted nodot">Deleted</span> : null}
          </div>
        </div>
        {work ? (
          <div className="acts">
            {register && item.state === "Active" ? <ControlledButton item={item} me={me} register={register} onClick={() => open({ kind: "cd" })} onAsk={() => open({ kind: "cd-ask" })} /> : null}
            {/* B415–B417 (Q82, Q83 = A): name, category and unit; a controlled drug only by a doctor, with her PIN; B418: not while it waits for a doctor */}
            {item.state === "Active" && !frozen && (item.controlled !== true || (register && mayApprove(me))) ? <button type="button" className="btn" data-testid="edit-item" onClick={() => open({ kind: "item-edit" })}>Edit item</button> : null}
            {item.state === "Active" && item.controlled !== true ? <button type="button" className="btn" onClick={() => open({ kind: "add" })}><Icon name="plus" width={14} stroke={2.2} />Add a place</button> : null}
            {item.state === "Active"
              ? <button type="button" className="btn danger" data-testid="delete-item-button" onClick={() => open({ kind: "item-delete" })}>Delete item</button>
              : item.controlled !== true || mayApprove(me) ? <button type="button" className="btn" onClick={() => run(() => store.bringBack(me, itemId), "Brought back.")}>Bring back</button>
              : <span className="muted small">Only a doctor brings back a controlled drug.</span>}
            {itemDel ? <button type="button" className="btn danger" onClick={() => open({ kind: "delete", type: "item", id: itemId })}>Erase (mistake)</button> : null}
          </div>
        ) : null}
      </div>
      {register && item.state === "Active" ? <ControlledNote item={item} me={me} register={register} /> : null}
      {register && typeof register.deleteClashes === "function" ? register.deleteClashes().filter(c => c.itemId === itemId).map(c => <div key="c" className="form-err" role="alert" data-testid="delete-clash">{c.text}</div>) : null}
      {why && !dlg ? <div className="form-err" role="alert" data-testid="refusal">{why}</div> : null}

      <div className="prof-grid">
        <section className="panel">
          <div className="panel-head"><div><h2>Stock by place</h2></div></div>
          {lines.length === 0 ? <p className="empty">No stock anywhere yet.</p> : (
            <ul className="plines" data-testid="lines">
              {lines.map(l => {
                const isStore = place(l.locationId)?.kind === "store";
                const [cls, word] = Number(l.qty) < 0 ? ["b-danger", "Below zero: count it"] : STOCK_WORDS[statusOf(l, isStore)](isStore);   // Q27 = A
                const arch = l.state !== "Active";
                const del = store.deleteProblem(me, "line", l.id) === null;
                return (
                  <li key={l.id} data-line={l.id} className={arch ? "archived" : ""}>
                    <div className="pl-main">
                      <div className="t">{placeName(l.locationId)}{arch ? " · removed" : ""}</div>
                      <div className="d"><b>{Number(l.qty)}</b>{item.unit ? ` ${String(item.unit)}` : ""}
                        {l.required !== null && l.required !== undefined ? ` · ${isStore ? "reorder at" : "required"} ${Number(l.required)}` : ""}
                        {l.lot ? ` · lot ${String(l.lot)}` : ""}</div>
                      <div className="badges"><span className={`badge ${cls}`} data-stock={Number(l.qty) < 0 ? "below" : statusOf(l, isStore)}>{word}</span><ExpiryBadge expiry={l.expiry} bad={l.expiryBad} today={today} dateStyle={dateStyle} /></div>
                      {l.toCheck ? <div className="tocheck" data-testid="to-check"><span className="badge b-warning nodot">To check</span> <span>{String(l.toCheck)}</span>
                        {work ? <button type="button" className="btn small" onClick={() => run(() => store.markChecked(me, l.id), "Marked as checked.")}>Checked</button> : null}</div> : null}
                      {Number(l.qty) < 0 ? <div className="form-err" data-testid="below-zero">Below zero: two computers took the same stock. Count {placeName(l.locationId)}.</div> : null}
                    </div>
                    {work ? (
                      <div className="pl-acts">
                        {arch ? (item.state !== "Active" ? null : <button type="button" className="btn small" onClick={() => run(() => store.restore(me, "line", l.id), "Brought back.")}>Bring back</button>) : frozen ? null : <>
                          <button type="button" className="btn small" aria-label={`Restock ${placeName(l.locationId)}`} title="Restock (+)" onClick={() => open({ kind: "restock", lineId: l.id })}><Icon name="plus" width={13} stroke={2.4} />Restock</button>
                          <button type="button" className="btn small" aria-label={`Take out ${placeName(l.locationId)}`} disabled={Number(l.qty) <= 0} title={Number(l.qty) <= 0 ? "Nothing in stock to take out" : "Take out (−)"} onClick={() => open({ kind: "dispense", lineId: l.id })}><Icon name="minus" width={13} stroke={2.4} />Take out</button>
                          <button type="button" className="btn small" disabled={Number(l.qty) <= 0} title={Number(l.qty) <= 0 ? "Nothing in stock to move" : undefined} onClick={() => open({ kind: "move", lineId: l.id })}>Move</button>
                          <button type="button" className="btn small" onClick={() => open({ kind: "edit", lineId: l.id })}>Edit</button>
                          {item.controlled === true && Number(l.qty) !== 0 ? null : <button type="button" className="btn small" onClick={() => open({ kind: "archive", type: "line", id: l.id })}>Remove</button>}
                        </>}
                        {del ? <button type="button" className="btn small danger" onClick={() => open({ kind: "delete", type: "line", id: l.id })}>Erase (mistake)</button> : null}
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
        <div className="prof-side">
          <section className="panel feed">
            <div className="panel-head"><div><h2>Stock movements</h2><p className="muted">Everything logged for this item, newest first</p></div></div>
            {moves.length ? <LogList entries={moves.slice(0, 50)} w={w} when={when} open={() => {}} testid="moves" /> : <p className="empty">No movements yet.</p>}
          </section>
          {/* Q94 = A (7 Dec 2026): the "Used on EDP cases" panel shows once it works (F17); no empty box until then */}
        </div>
      </div>

      {dlg?.kind === "restock" || dlg?.kind === "dispense" ? <AdjustDialog line={door.get("line", dlg.lineId)} item={item} placeName={placeName} kind={dlg.kind} store={store} me={me}
        close={() => setDlg(null)} done={(t) => { setDlg(null); toast(t, "success"); }} openRegister={openRegister} /> : null}
      {dlg?.kind === "move" ? <MoveDialog line={door.get("line", dlg.lineId)} item={item} places={places} placeName={placeName} why={why} close={() => { setDlg(null); setWhy(""); }}
        go={(to, qty) => run(() => store.move(me, dlg.lineId, to, qty), (r) => `Moved ${qty} to ${placeName(to)}${r.joined ? " (added to the line already there)" : setThere(to, r.destId) ? ` (a new line for its own lot and expiry; the ${place(to)?.kind === "store" ? "reorder level" : "required amount"} already set there counts for both)` : ` (a new line; set its ${place(to)?.kind === "store" ? "reorder level" : "required amount"} with Edit)`}${r.archived ? ". The emptied entry had no amount set, so it was removed." : ""}`)} /> : null}
      {dlg?.kind === "edit" ? <LineDialog dateStyle={dateStyle} title={`Edit: ${placeName(door.get("line", dlg.lineId)?.locationId)}`} line={door.get("line", dlg.lineId)} placeName={placeName} why={why} close={() => { setDlg(null); setWhy(""); }}
        go={(v) => run(() => store.editLine(me, dlg.lineId, v), (changed) => changed ? "Saved." : "Nothing changed.")} /> : null}
      {dlg?.kind === "add" ? <LineDialog dateStyle={dateStyle} title="Add a place" free={places.filter(p => !active.some(l => l.locationId === p.id))} placeName={placeName} why={why} close={() => { setDlg(null); setWhy(""); }}
        go={(v) => run(() => store.addLine(me, itemId, v.locationId, v), "Place added.")} /> : null}
      {dlg?.kind === "cd" ? <ControlledConfirm door={door} me={me} item={item} register={register} countAt={countAt} close={() => { setDlg(null); setWhy(""); }}
        done={(t) => { setDlg(null); toast(t, "success"); }} /> : null}
      {dlg?.kind === "item-edit" ? <EditItemDialog item={item} me={me} inv={inv} store={store} register={register} door={door} close={() => { setDlg(null); setWhy(""); }} done={(m) => { setDlg(null); setWhy(""); toast(m, "success"); }} /> : null}
      {dlg?.kind === "cd-ask" ? <AskControlled item={item} me={me} register={register} close={() => { setDlg(null); setWhy(""); }}
        done={(t) => { setDlg(null); toast(t, "success"); }} /> : null}
      {dlg?.kind === "item-delete" ? <DeleteItem item={item} me={me} door={door} store={store} register={register} close={() => setDlg(null)} done={(t) => { setDlg(null); toast(t, "success"); back(); }} /> : null}
      {dlg?.kind === "archive" ? (
        <Dialog title={`Remove from ${placeName(door.get("line", dlg.id)?.locationId)}?`} onClose={() => { setDlg(null); setWhy(""); }} testid="confirm" footer={<>
          <button type="button" className="btn" onClick={() => { setDlg(null); setWhy(""); }}>Cancel</button>
          <button type="button" className="btn danger" onClick={() => { const ln = door.get("line", dlg.id); const where = placeName(ln?.locationId); const isStore = place(ln?.locationId)?.kind === "store"; return run(() => store.archive(me, "line", dlg.id), (r) => archivedWords(r, where, isStore, door)).then((ok) => { if (ok) setDlg(null); }); }}>Remove</button></>}>
          <p>{String(item.name)} ({Number(door.get("line", dlg.id)?.qty)} in stock) is taken off <b>{placeName(door.get("line", dlg.id)?.locationId)}</b>. You can bring it back; nothing is erased.</p>
          {why ? <div className="form-err" role="alert" data-testid="refusal">{why}</div> : null}
        </Dialog>
      ) : null}
      {dlg?.kind === "delete" ? (
        <Dialog title="Erase for good?" onClose={() => { setDlg(null); setWhy(""); }} testid="confirm" footer={<>
          <button type="button" className="btn" onClick={() => { setDlg(null); setWhy(""); }}>Cancel</button>
          <button type="button" className="btn primary danger-fill" onClick={() => run(() => store.deleteMistake(me, dlg.type, dlg.id), "Erased. The activity log keeps a record.").then((ok) => { if (ok && dlg.type === "item") back(); })}>Erase for good</button></>}>
          <p>{dlg.type === "item" ? <><b>{String(item.name)}</b> will be erased</> : <>{String(item.name)} in <b>{placeName(door.get("line", dlg.id)?.locationId)}</b> ({Number(door.get("line", dlg.id)?.qty)} in stock) will be erased</>} and can't be brought back.</p>
          <p className="muted">Only for a mistake, within 24 hours of adding it. The activity log keeps who, when and what was there.</p>
          {why ? <div className="form-err" role="alert" data-testid="refusal">{why}</div> : null}
        </Dialog>
      ) : null}
    </div>
  );
}

// B514 (Danny's GO, 11 Dec 2026): one button that says what it does, on the item page and on the register (was: a tick box in its own
// strip). A doctor opens the confirm box; a nurse asks a doctor (nothing changes until one approves); others see no button.
export function ControlledButton({ item, me, register, small, onClick, onAsk }) {
  const on = item.controlled === true;
  const cls = small ? "btn small" : "btn";
  if (register.isDoctor(me.id)) return <button type="button" className={cls} data-testid="cd-button" onClick={onClick}>{on ? "Make ordinary item" : "Make controlled drug"}</button>;
  const asks = typeof register.mayAskMark === "function" && register.mayAskMark(me.id);
  const waiting = typeof register.markRequestFor === "function" ? register.markRequestFor(item.id) : undefined;
  return asks && !waiting ? <button type="button" className={cls} data-testid="cd-ask" onClick={onAsk}>{on ? "Ask to make ordinary" : "Ask to make controlled"}</button> : null;
}
// under the heading, only when there is something to say: a request waiting, or why a doctor can't do it (B427)
function ControlledNote({ item, me, register }) {
  const waiting = typeof register.markRequestFor === "function" ? register.markRequestFor(item.id) : undefined;
  const why = register.isDoctor(me.id) ? "" : whyNotDoctor(register.person(me.id) || me);
  if (waiting) return <p className="muted small" data-testid="cd-asked">{register.isDoctor(me.id) ? `${waiting.byName} asked for this (Controlled drugs).` : `Sent to the doctors by ${waiting.byName}. Nothing changes until a doctor approves it.`}</p>;
  return why ? <p className="muted small" data-testid="cd-why">{why}</p> : null;
}

function whyNotDoctor(p) {
  if (!p || p.profession !== "Doctor") return "";
  if (typeof p.medicalCode !== "string" || !p.medicalCode.trim()) return "You're a doctor, but your medical code isn't typed yet. The program asks for it when you sign in.";
  if (p.level !== "Work" && p.level !== "Manage") return "You're a doctor, but at View level you only look. Management raises your level: Settings › People and access.";
  return "You're a doctor, but not on the doctors' list yet. A doctor on the list adds you: Controlled drugs › Who may approve controlled drugs.";
}

// Q80: a nurse's request: a reason (needed to make it not controlled), sent to the doctors; nothing changes until one approves
export function AskControlled({ item, me, register, close, done }) {
  const on = item.controlled !== true;          // what the request asks for
  const [reason, setReason] = useState("");
  const [why, setWhy] = useState("");
  const go = async () => {
    setWhy("");
    try { await register.askControlled(me, item.id, on, reason); done(`Sent to the doctors. Nothing changes until a doctor approves it.`); }
    catch (e) { setWhy(String(e.message || e)); }
  };
  return (
    <Dialog title={on ? `Ask a doctor to make ${String(item.name)} a controlled drug?` : `Ask a doctor: ${String(item.name)} no longer a controlled drug?`} onClose={close} testid="cd-ask-box" footer={<>
      <button type="button" className="btn" onClick={close}>Cancel</button>
      <button type="button" className="btn primary" disabled={!on && !reason.trim()} onClick={go}>Send to the doctors</button></>}>
      <p>Only a doctor makes a drug controlled or not controlled. Your request goes to the doctors (Home and Controlled drugs); nothing changes until one approves it.</p>
      <label className="field"><span>{on ? "Why (optional)" : "Why"}</span><input aria-label="Why" placeholder={on ? "e.g. an opioid" : "e.g. ticked by mistake"} value={reason} onChange={e => setReason(e.target.value)} /></label>
      {why ? <div className="form-err" role="alert" data-testid="refusal">{why} Nothing was sent.</div> : null}
    </Dialog>
  );
}

export function ControlledConfirm({ door, me, item, register, close, done, countAt }) {
  const on = item.controlled !== true;          // what the button will do
  const [reason, setReason] = useState("");
  const [pin, setPin] = useState("");                  // B125: the doctor's own PIN (Q80: no witness)
  const [why, setWhy] = useState("");
  const shelves = register.onShelves(item.id);
  // B215: items with the same (or a close) name are asked about in the same box: the same drug (controlled too) or a different one
  const twins = on && typeof register.sameDrug === "function" ? register.sameDrug(item.id) : [];
  const [answers, setAnswers] = useState({});
  const go = async () => {
    setWhy("");
    try {
      const open = await register.setControlled(me, item.id, on, { reason, myPin: pin, sameDrug: answers });
      const left = Array.isArray(open) ? open.length : 0;
      done(on ? `${String(item.name)} is now a controlled drug. Its register opened at ${shelves}.${left ? ` ${left} ${left === 1 ? "item with a similar name waits" : "items with a similar name wait"} for an answer under Controlled drugs; until then ${left === 1 ? "its" : "their"} stock can't change.` : ""}` : `${String(item.name)} is no longer a controlled drug. Its register history stays.`);
    }
    catch (e) { setWhy(String(e.message || e)); }
  };
  return (
    <Dialog title={on ? `Make ${String(item.name)} a controlled drug?` : `${String(item.name)}: no longer a controlled drug?`} onClose={close} testid="cd-confirm" footer={<>
      <button type="button" className="btn" onClick={close}>Cancel</button>
      <button type="button" className="btn primary" disabled={needsMyPin(me) && !pin} onClick={go}>{on ? "Yes, make it controlled" : "Yes, no longer controlled"}</button></>}>
      {on ? <>
        {/* B401 (final normal-use round 6): a line below zero can't open the register: said first, with the way to its Count */}
        {(() => { const low = door.records("line").filter(l => l.itemId === item.id && l.state === "Active" && Number(l.qty) < 0); if (!low.length) return null;
          const placeOf = (l) => String(door.get("location", String(l.locationId))?.name ?? "a place");
          return <div className="att att-warning" data-testid="cd-below-zero"><span>{String(item.name)} has a line below zero in {low.map(placeOf).join(" and ")}: count it first, then mark it controlled.</span>
            {countAt ? low.map(l => <button type="button" key={l.id} className="btn small" onClick={() => { close(); countAt(String(l.locationId)); }}>Count {placeOf(l)}</button>) : null}</div>; })()}
        <p>From now on its stock changes only through the controlled-drug register (a nurse's bookings need a witness). You mark it alone, with your PIN: no witness needed. The register opens at what the Store and bags hold now: <b data-testid="cd-shelves">{shelves}</b>{item.unit ? ` ${String(item.unit)}` : ""}.</p>
        {twins.length ? <div className="tocheck" data-testid="cd-same-drug"><b>{twins.length === 1 ? "This item has" : "These items have"} the same or a close name. The same drug?</b>
          <ul className="tocheck-list">{twins.map(t => <li key={t.item.id} data-same={t.item.id}><span>{String(t.item.name)}{t.how === "near" ? " (close name)" : ""}</span>{" "}
            <select aria-label={`Same drug: ${String(t.item.name)}`} value={answers[t.item.id] ?? ""} onChange={e => { const v = e.target.value; setAnswers(a => { const n = { ...a }; if (v) n[t.item.id] = v; else delete n[t.item.id]; return n; }); }}>
              <option value="">Decide later</option>{SAME_DRUG_ANSWERS.filter(a => a.value !== "strength" || t.how === "near").map(a => <option key={a.value} value={a.value}>{a.label}</option>)}</select></li>)}</ul>
          <small className="hint">Left for later, its stock can't change until you answer under Controlled drugs.</small></div> : null}
      </> : <>
        <p>Its stock moves like any item again. The register history stays, read-only, under Controlled drugs.</p>
        <label className="field"><span>Why</span><input aria-label="Why" placeholder="e.g. ticked by mistake" value={reason} onChange={e => setReason(e.target.value)} /></label>
      </>}
      <MyPin me={me} reg={register} value={pin} onChange={setPin} />
      {why ? <div className="form-err" role="alert" data-testid="refusal">{why} Nothing was changed.</div> : null}
    </Dialog>
  );
}

function MoveDialog({ line, item, places, placeName, why, close, go }) {
  const targets = places.filter(p => p.id !== line.locationId);
  const [to, setTo] = useState(targets[0]?.id ?? "");
  const [qty, setQty] = useState(String(line.qty));
  return (
    <Dialog title={`Move: ${String(item.name)}`} onClose={close} testid="move" footer={<>
      <button type="button" className="btn" onClick={close}>Cancel</button>
      <button type="button" className="btn primary" onClick={() => go(to, qty)} disabled={!to}>Move</button></>}>
      <p className="muted">From <b>{placeName(line.locationId)}</b> · {Number(line.qty)} in stock{line.lot ? ` · lot ${String(line.lot)}` : ""}</p>
      <div className="form-grid">
        <label className="field"><span>Move to</span><select aria-label="Move to" value={to} onChange={e => setTo(e.target.value)}>{targets.map(p => <option key={p.id} value={p.id}>{String(p.name)}</option>)}</select></label>
        <label className="field"><span>How many</span><input aria-label="How many" inputMode="numeric" value={qty} onChange={e => setQty(e.target.value)} onKeyDown={e => { if (e.key === "Enter") go(to, qty); }} /><small className="hint">All {Number(line.qty)}, or part of them</small></label>
      </div>
      <p className="muted small">It joins a line in that place with the same lot and expiry, or starts a new one there.</p>
      {why ? <div className="form-err" role="alert" data-testid="refusal">{why} Nothing was moved.</div> : null}
    </Dialog>
  );
}

function LineDialog({ title, line, free, placeName, why, close, go, dateStyle }) {
  const [v, setV] = useState({
    locationId: line ? line.locationId : (free[0]?.id ?? ""),
    qty: line ? String(line.qty) : "0",
    required: line && line.required !== null && line.required !== undefined ? String(line.required) : "",
    lot: line ? String(line.lot ?? "") : "",
    expiry: line && line.expiry ? String(line.expiry) : "",
  });
  const set = (k) => (e) => setV(x => ({ ...x, [k]: e.target.value }));
  const none = !line && free.length === 0;
  return (
    <Dialog title={title} onClose={close} testid="line" footer={<>
      <button type="button" className="btn" onClick={close}>Cancel</button>
      <button type="button" className="btn primary" onClick={() => go(v)} disabled={none}>{line ? "Save changes" : "Add place"}</button></>}>
      {none ? <p>This item is already in every place.</p> : (
        <div className="form-grid">
          {line
            ? <label className="field"><span>Place</span><input aria-label="Place" value={placeName(line.locationId)} disabled /><small className="hint">To change the place, use Move.</small></label>
            : <label className="field"><span>Place</span><select aria-label="Place" value={v.locationId} onChange={set("locationId")}>{free.map(p => <option key={p.id} value={p.id}>{String(p.name)}</option>)}</select></label>}
          <label className="field"><span>In stock</span><input aria-label="In stock" inputMode="numeric" value={v.qty} onChange={set("qty")} /></label>
          <label className="field"><span>Required amount / reorder level</span><input aria-label="Required amount / reorder level" inputMode="numeric" value={v.required} onChange={set("required")} placeholder="empty = not set" /></label>
          <label className="field"><span>Lot</span><input aria-label="Lot" value={v.lot} onChange={set("lot")} /></label>
          <label className="field wide"><span>Expiry</span><input aria-label="Expiry" type="date" value={v.expiry} onChange={set("expiry")} />
            {/* The box follows the Mac's own date order (it may show 12/01/2027 for 1 Dec); the line below says it plainly (B13 kind). */}
            <small className="hint" data-testid="expiry-reads">{v.expiry ? (isCalendarDate(v.expiry) ? `Expires ${formatCalendarDate(v.expiry, "long")}` : "Not a date") : "Empty = no expiry"}</small></label>
        </div>
      )}
      {why ? <div className="form-err" role="alert" data-testid="refusal">{why} Nothing was saved.</div> : null}
    </Dialog>
  );
}

// B415–B417 (Q82 = A, Q83 = A, Danny 1 Dec 2026): change an item's name, category and unit. A controlled drug: a doctor, with her
// PIN (the register keeps its earlier name). The stores check everything again.
function EditItemDialog({ item, me, inv, store, register, door, close, done }) {
  const cd = item.controlled === true;
  const [v, setV] = useState({ name: String(item.name ?? ""), categoryId: item.categoryId ? String(item.categoryId) : "", unit: String(item.unit ?? "") });
  const [pin, setPin] = useState("");
  const [why, setWhy] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setV(x => ({ ...x, [k]: e.target.value }));
  const cats = [...inv.categories];
  if (v.categoryId && !cats.some(c => c.id === v.categoryId)) cats.push({ id: v.categoryId, name: `${String(door.get("category", v.categoryId)?.name ?? "a category")} (archived)` });
  const go = async () => {
    setWhy(""); setBusy(true);
    try {
      const changed = cd ? await register.editControlled(me, item.id, v, pin) : await store.editItem(me, item.id, v);
      done(changed ? `${v.name.trim().replace(/\s+/g, " ") || String(item.name)} saved.${cd && v.name.trim() !== String(item.name) ? " The register shows its earlier name too." : ""}` : "Nothing was changed.");
    } catch (e) { setWhy(String(e.message || e)); }
    finally { setBusy(false); }
  };
  return (
    <Dialog title={cd ? `Edit controlled drug: ${String(item.name)}` : `Edit: ${String(item.name)}`} onClose={close} testid="item-edit" footer={<>
      <button type="button" className="btn" onClick={close}>Cancel</button>
      <button type="button" className="btn primary" disabled={busy || !v.name.trim() || (cd && needsMyPin(me) && !pin)} onClick={go}>Save</button></>}>
      <label className="field"><span>Name</span><input aria-label="Item name" value={v.name} onChange={set("name")} /></label>
      <label className="field"><span>Category</span><select aria-label="Item category" value={v.categoryId} onChange={set("categoryId")}>
        <option value="">No category</option>{cats.map(c => <option key={c.id} value={c.id}>{String(c.name)}</option>)}</select></label>
      <label className="field"><span>Unit</span><input aria-label="Item unit" placeholder="e.g. box, amp, bag" value={v.unit} onChange={set("unit")} /></label>
      {cd ? <><p className="muted">Lines already in the register stay as they are; the register shows the earlier name under the new one.</p>
        <MyPin me={me} reg={register} value={pin} onChange={setPin} /></> : null}
      {why ? <div className="form-err" role="alert" data-testid="refusal">{why}</div> : null}
    </Dialog>
  );
}

import { useState } from "react";
import { can, todayIn, formatCalendarDate, formatTimeIn, isDoctorByProfession, mayApprove, mayChangeStock, witnessProblem, visibleFields, sameDrugOf, SAME_DRUG_ANSWERS, sameDrugDone, witnessWords, waitAnswers, waitAnswerDone } from "@md/core";
import Icon from "../components/Icon.jsx";
import Dialog from "../components/Dialog.jsx";
import { ControlledButton, ControlledConfirm, AskControlled } from "./ItemPage.jsx";
import MyPin, { needsMyPin } from "../components/MyPin.jsx";
import { registerRows, registerHtml, registerCsv } from "../state/registerPrint.js";

// F12 — Controlled-drug register (Q8, Q13–Q16, Q25). Every rule is checked again in the register store (packages/store/src/registerStore.ts).
// Lines are never edited or deleted; a doctor adds a correction line. The doctors' list, not the level, gives the rights.

const KIND = { opening: "Opening", in: "In", out: "Out", moved: "Moved", correction: "Correction" };
const HOW = { self: "took it out personally", pin: "in the room (PIN)", remote: "from own device", after: "approved afterwards" };

export default function Register({ door, me, reg, tick, timeZone, dateStyle, toast, lossIds, lossNotes = null }) {
  const former = reg.formerDrugs();                 // no longer controlled: register kept, read-only (F12.15)
  const drugs = [...reg.drugs(), ...former];
  const [sel, setSel] = useState(null);
  const [dlg, setDlg] = useState(null);           // { kind: "out" | "in" | "move" | "correct" | "ask" | "revoke" | "pin", ... }
  const drug = drugs.find(d => d.id === sel) ?? drugs[0];
  const readOnly = former.some(d => d.id === drug?.id);
  const doctor = reg.isDoctor(me.id) && !readOnly;
  const work = mayChangeStock(me) && !readOnly;   // B95 (Q49 = A): booking controlled drugs needs a doctor or nurse
  const name = (id) => id ? String(door.get("person", id)?.name ?? id) : "—";
  const when = (at) => `${formatCalendarDate(todayIn(timeZone, at), dateStyle === "short" ? "short" : "long")}, ${formatTimeIn(at, timeZone)}`;
  // B316: never a bare "?": a line without a place (an opening balance, lines of the older program) covers all places
  const place = (lineId) => { if (lineId === undefined || lineId === null || lineId === "") return "all places"; const l = door.get("line", String(lineId)); const n = l ? door.get("location", String(l.locationId))?.name : null; return n ? String(n) : "no place"; };
  const waitingAll = reg.waitingAll();
  const mine = drugs.flatMap(d => reg.ledger(d.id)).filter(r => r.line.createdBy === me.id && r.line.how === "request" && r.status === "pending");
  const close = () => setDlg(null);
  const done = (t) => { setDlg(null); toast(t, "success"); };

  const imports = reg.waitingImports();
  // B215: ordinary items with the same name as a controlled drug are frozen until a doctor decides (Q80: any doctor)
  const items = door.records("item");
  const twins = typeof reg.sameDrugOpen === "function" ? reg.sameDrugOpen() : items.filter(i => i.state === "Active" && i.controlled !== true).map(i => ({ item: i, drug: sameDrugOf(i, items), how: "same" })).filter(x => x.drug);
  // Q80: a nurse's request to make a drug controlled or not waits for a doctor here
  const asks = typeof reg.markRequests === "function" ? reg.markRequests() : [];
  const importPanel = imports.length || twins.length || asks.length ? <>{asks.length ? <MarkRequests me={me} reg={reg} asks={asks} when={when} toast={toast} /> : null}{imports.length ? <ImportWaits door={door} me={me} reg={reg} waits={imports} name={name} when={when} toast={toast} /> : null}{twins.length ? <SameDrugWaits door={door} me={me} reg={reg} twins={twins} toast={toast} /> : null}</> : null;
  // B130: with no controlled drugs yet, the doctors' list still shows: Management names the first doctor here, she is then
  // Head Doctor (the only one) and (Q80: like any doctor) can mark the first drug controlled. Without it nobody could ever start (guide step 10).
  if (!drugs.length) return (
    <div className="register" data-testid="register">
      {importPanel}
      <div className="placeholder" data-testid="no-drugs"><Icon name="pill" width={42} /><h2>No controlled drugs yet</h2><p>An item marked as a controlled drug gets its register here. A doctor marks it, on the item's page (a nurse asks a doctor there).</p></div>
      <Doctors door={door} me={me} reg={reg} name={name} when={when} setDlg={setDlg} toast={toast} />
      {dlg?.kind === "revoke" ? <Revoke me={me} reg={reg} person={dlg.person} close={close} done={done} /> : null}
      {dlg?.kind === "pin" ? <SetPin me={me} reg={reg} close={close} done={done} /> : null}
      {dlg?.kind === "grant" ? <Grant door={door} me={me} reg={reg} name={name} close={close} toast={toast} /> : null}
      {dlg?.kind === "reset-pin" ? <ResetPin me={me} reg={reg} person={dlg.person} close={close} done={done} /> : null}
    </div>
  );
  const rows = reg.ledger(drug.id);
  const struck = typeof reg.refusedLines === "function" ? reg.refusedLines(drug.id) : [];   // B259: refused or set-aside lines, struck through
  // B255: names as they were when the line was written (names now only for older lines)
  const nm = (r, k, id) => (r.names && r.names[k]) || name(id);
  const late = (r) => typeof reg.lateNote === "function" ? reg.lateNote(r) : null;   // B256
  const bal = reg.balance(drug.id), shelves = reg.onShelves(drug.id);
  // Q68 = A (B218): a register line kept although made after its author lost the right, however late: "kept · check: N days after …"
  const lossNote = (key) => { const x = lossNotes && lossNotes.get(key); return x ? x : "made after a right was lost: check"; };

  return (
    <div className="register" data-testid="register">
      {reg.pinAlerts(me.id).length ? <div className="form-err" role="alert" data-testid="pin-alert">Someone typed a wrong PIN for you {Number(reg.pinAlerts(me.id)[0].tries)} times ({when(reg.pinAlerts(me.id)[0].createdAt)}, by {name(String(reg.pinAlerts(me.id)[0].createdBy))}), so PIN approval for you was paused for 15 minutes on that computer. If that wasn't a mistake, change your PIN.</div> : null}
      {reg.isDoctor(me.id) && waitingAll.length ? (
        <section className="panel waitpanel" data-testid="waiting">
          <div className="panel-head"><div><h2>Waiting for a doctor ({waitingAll.length})</h2><p className="muted">You're a doctor, so these come to you</p></div></div>
          <ul className="reqs">
            {waitingAll.map(r => {
              const it = door.get("item", r.line.itemId);
              const blocked = r.line.createdBy === me.id || r.line.witness === me.id;
              return (
                <li key={r.line.id} data-req={r.line.id}>
                  <div><b>{name(r.line.createdBy)}</b> {r.status === "emergency" ? <b className="danger">gave as an emergency</b> : "asks to take out"} <b>{r.line.qty} × {String(it?.name)}</b> from {place(r.line.lineId)} · {r.line.reason}</div>
                  <div className="muted small">{when(r.line.createdAt)} · witness {name(r.line.witness)}{r.line.askedDoctor ? ` · sent to ${name(r.line.askedDoctor)}` : ""}{r.status === "emergency" ? " · already booked, waiting for approval afterwards" : ""}
                    {r.queries.length ? ` · asked: “${r.queries.at(-1).note}”` : ""}</div>
                  {blocked ? <div className="muted small">You {r.line.createdBy === me.id ? "made" : "witnessed"} this, so another doctor answers it.</div>
                    : typeof reg.mayAnswer === "function" && !reg.mayAnswer(me.id, r.line.id) ? <div className="muted small" data-testid="asked-of">{reg.answeredBy(r.line.id) ?? "Another doctor answers this."}</div> : (
                    <div className="acts">
                      <button type="button" className="btn small ok-fill" onClick={() => setDlg({ kind: "decide", row: r, decision: "approve" })}>Approve</button>
                      <button type="button" className="btn small" onClick={() => setDlg({ kind: "ask", row: r })}>Ask {name(r.line.createdBy).split(" ")[0]}</button>
                      {r.line.how === "request" ? <button type="button" className="btn small danger" onClick={() => setDlg({ kind: "decide", row: r, decision: "refuse" })}>Refuse</button> : null}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
      {importPanel}
      {mine.length ? (
        <div className="att att-warning" data-testid="my-requests"><Icon name="clock" width={16} stroke={2} /><span>
          {mine.map(r => <span key={r.line.id} className="myreq">Your request: {r.line.qty} × {String(door.get("item", r.line.itemId)?.name)} is waiting for {name(r.line.askedDoctor)}{r.queries.length ? <> · {name(r.queries.at(-1).createdBy)} asked: “{r.queries.at(-1).note}”</> : null}. </span>)}
        </span></div>
      ) : null}

      {/* Q73 = A (B253): the register printed, saved as a PDF or as a spreadsheet */}
      <div className="cd-tools"><button type="button" className="btn small" data-testid="cd-print" onClick={() => setDlg({ kind: "print" })}><Icon name="download" width={13} stroke={2} />Print / Save as PDF…</button></div>
      <div className="cdcards">
        {drugs.filter(d => !former.some(f => f.id === d.id)).map(d => {
          const w = waitingAll.some(r => r.line.itemId === d.id);
          return (
            <button type="button" key={d.id} className="cdcard" data-drug={d.id} aria-pressed={d.id === drug.id} onClick={() => setSel(d.id)}>
              <span className="cdname">{String(d.name)}</span>
              {typeof d.controlledNote === "string" && d.controlledNote ? <small className="muted" data-testid="cd-note">{d.controlledNote}</small> : null}
              <span className="bal">{reg.balance(d.id)} <small>{String(d.unit ?? "")} · {[...new Set(reg.placesOf(d.id).map(l => String(door.get("location", String(l.locationId))?.name)))].join(", ") || "nowhere"}</small></span>
              {w ? <span className="badge b-danger">waiting for doctor</span> : null}
            </button>
          );
        })}
      </div>
      {/* B252: former controlled drugs (no longer controlled, or archived), each with its register, never hidden */}
      {former.length ? <><h3 className="cdgroup" data-testid="former-drugs">Former controlled drugs</h3>
        <div className="cdcards">
          {former.map(d => (
            <button type="button" key={d.id} className="cdcard" data-drug={d.id} aria-pressed={d.id === drug.id} onClick={() => setSel(d.id)}>
              <span className="cdname">{String(d.name)}</span>
              <span className="bal">{reg.balance(d.id)} <small>{String(d.unit ?? "")} · on the shelves {reg.onShelves(d.id)}</small></span>
              <span className="badge b-muted nodot">{d.state !== "Active" ? "deleted" : "no longer controlled"}</span>
              {typeof reg.archivedWithStock === "function" && reg.archivedWithStock(d.id) ? <span className="badge b-danger nodot">stock still there</span> : null}
            </button>
          ))}
        </div></> : null}

      <section className="panel">
        <div className="panel-head">
          <div><h2>Register: {String(drug.name)}</h2><p className="muted" data-testid="balance">Balance {bal} {String(drug.unit ?? "")}</p>
            {/* B417 (Q83 = A): a renamed drug shows the names it had, so older lines still read right */}
            {(() => { const e = typeof reg.earlierNames === "function" ? reg.earlierNames(drug.id) : []; return e.length ? <p className="muted" data-testid="earlier-names">Earlier name: {e.map(x => x.name).join("; ")}</p> : null; })()}</div>
          {work ? (
            <div className="acts">
              <ControlledButton small item={drug} me={me} register={reg} onClick={() => setDlg({ kind: "cd" })} onAsk={() => setDlg({ kind: "cd-ask" })} />
              <button type="button" className="btn small" onClick={() => setDlg({ kind: "in" })}><Icon name="plus" width={13} stroke={2.4} />Receive</button>
              <button type="button" className="btn small" disabled={bal <= 0} title={bal <= 0 ? "Nothing in stock to move" : undefined} onClick={() => setDlg({ kind: "move" })}>Move</button>
              <button type="button" className="btn small primary" disabled={bal <= 0} onClick={() => setDlg({ kind: "out" })}><Icon name="minus" width={13} stroke={2.4} />Take out</button>
              {bal <= 0 ? <span className="muted small" data-testid="nothing-to-take">Nothing in stock to take out.</span> : null}
            </div>
          ) : null}
        </div>
        {!work && !readOnly ? <p className="lockm" data-testid="cd-why"><Icon name="lock" width={13} /> {can(me.level, "changeStock") ? `Only doctors and nurses book controlled drugs (receive, move, take out); ${me.profession ? `your profession is ${String(me.profession)}` : "your profession isn't set yet"}.` : "View level can look but not book anything."}</p> : null}
        {readOnly ? <div className="lockm" data-testid="former"><Icon name="lock" width={13} /> {drug.state !== "Active" ? "Deleted" : "No longer a controlled drug"}{drug.controlledNote ? `: ${String(drug.controlledNote)}` : ""}. Its register stays here, read-only.</div> : null}
        {(() => { const c = typeof reg.deleteClashes === "function" ? reg.deleteClashes().find(x => x.itemId === drug.id) : null; return c && !(readOnly && reg.archivedWithStock(drug.id)) ? <div className="form-err" role="alert" data-testid="delete-clash">{c.text}</div> : null; })()}
        {readOnly && typeof reg.archivedWithStock === "function" && reg.archivedWithStock(drug.id) ? <div className="form-err" role="alert" data-testid="archived-stock">This controlled drug is deleted, but the Store and bags still hold {shelves} {String(drug.unit ?? "")}. Find them and book them through the register: a doctor restores the drug (on its page) first.</div> : null}
        {rows.length === 0 ? <div className="att att-warning" data-testid="not-opened"><Icon name="alertT" width={16} stroke={2} /><span>This drug has no register yet; the Store and bags hold {shelves}. {doctor ? "Open the register at that number." : "A doctor opens it."}</span>
          {doctor ? <button type="button" className="btn small" onClick={() => setDlg({ kind: "open" })}>Open the register at {shelves}</button> : null}</div>
          : !readOnly && bal !== shelves ? <div className="form-err" data-testid="mismatch">The register says {bal}, but the Store and bags hold {shelves}. A doctor adds a correction line to match what is really there.</div> : null}
        <div className="tscroll">
          <table className="table ledger" data-testid="ledger">
            <thead><tr><th>When</th><th>Line</th><th className="n">Qty</th><th className="n">Balance</th><th>Place</th><th className="l-lot">Lot</th><th className="l-exp">Expiry</th><th>By</th><th className="l-doc">Doctor</th><th>Witness</th><th>Reason / case</th>{doctor ? <th></th> : null}</tr></thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.line.id} data-cd={r.line.id} data-status={r.status} className={`st-${r.status} k-${r.line.kind}`}>
                  <td className="nowrap" data-label="When">{when(r.at)}{late(r) ? <div data-testid="late"><span className="badge b-warning nodot">{late(r).split(" (")[0]}</span><span className="muted small cd-sub"> {late(r).slice(late(r).indexOf("("))}</span></div> : null}</td>
                  <td data-label="Line">{KIND[r.line.kind]}
                    {r.status === "pending" ? <><br /><span className="badge b-warning nodot">waiting for doctor</span></> : null}
                    {r.status === "emergency" ? <><br /><span className="badge b-danger nodot">emergency · waiting for doctor</span></> : null}
                    {r.status === "queried" ? <><br /><span className="badge b-warning nodot">emergency · asked about</span></> : null}
                    {r.status === "refused" ? <><br /><span className="badge b-muted nodot">refused</span></> : null}
                    {lossIds && lossIds.has(`cdline:${r.line.id}`) ? <><br /><span className="badge b-warning nodot" data-testid="loss-check">{lossNote(`cdline:${r.line.id}`)}</span></> : null}</td>
                  <td className="n" data-label="Qty">{r.line.kind === "correction" ? (r.line.qty > 0 ? "+" : "") + r.line.qty : r.line.qty}</td>
                  <td className="n" data-label="Balance">{r.balance === null ? "—" : r.balance}</td>
                  <td className="nowrap" data-label="Place" data-testid="cd-place">{r.place ?? place(r.line.lineId)}{r.toPlace ? <> → {r.toPlace}</> : null}
                    {r.lot || r.expiry ? <div className="fold muted small">{[r.lot ? `Lot ${r.lot}` : "", r.expiry ? `exp ${formatCalendarDate(String(r.expiry).slice(0, 10), dateStyle === "short" ? "short" : "long")}` : ""].filter(Boolean).join(" · ")}</div> : null}</td>
                  <td className="l-lot nowrap" data-label="Lot" data-testid="cd-lot">{r.lot || "—"}</td>
                  <td className="l-exp nowrap" data-label="Expiry" data-testid="cd-expiry">{r.expiry ? formatCalendarDate(String(r.expiry).slice(0, 10), dateStyle === "short" ? "short" : "long") : "—"}</td>
                  <td className="cd-who" data-label="By">{nm(r, "by", r.line.createdBy)}
                    {r.doctor ? <div className="fold muted small">{r.doctor === r.line.createdBy ? "" : `Doctor ${nm(r, "doctor", r.doctor)}: `}{r.line.kind === "correction" ? "made the correction" : r.line.kind === "opening" ? "opened the register" : HOW[r.how] ?? ""}</div> : null}</td>
                  <td className="l-doc cd-who" data-label="Doctor">{r.doctor ? <>{nm(r, "doctor", r.doctor)}<br /><span className="muted small">{r.line.kind === "correction" ? "made the correction" : r.line.kind === "opening" ? "opened the register" : HOW[r.how] ?? ""}</span></> : r.line.kind === "in" || r.line.kind === "moved" ? <span className="muted">not needed</span> : "—"}</td>
                  <td className="cd-who" data-label="Witness" data-testid="cd-witness">{nm(r, "witness", r.line.witness)}{witnessWords(r) ? <><br /><span className={`badge ${r.witnessed === "confirmed" ? "b-success" : "b-warning"} nodot`} data-testid="witnessed">{witnessWords(r)}</span></> : null}</td>
                  <td className="reason" data-label="Reason / case">{String(r.line.reason ?? "")}{r.line.ref ? <><br /><span className="muted small">corrects the line of {when(door.get("cdline", r.line.ref)?.createdAt)}</span></> : null}
                    {r.queries.length ? <><br /><span className="muted small">{name(r.queries.at(-1).createdBy)} asked: “{r.queries.at(-1).note}”</span></> : null}</td>
                  {doctor ? <td>{r.counts && r.line.kind !== "moved" && r.line.kind !== "correction" ? <button type="button" className="btn small" onClick={() => setDlg({ kind: "correct", row: r })}>Correct</button> : null}</td> : null}
                </tr>
              ))}
              {struck.map(x => (
                <tr key={"x-" + x.messageId} className="st-struck" data-struck={x.messageId} data-testid="struck-line">
                  <td className="nowrap" data-label="When"><s>{when(x.at)}</s></td>
                  <td data-label="Line"><s>{x.what === "decision" ? (x.decision === "approve" ? "Approval" : x.decision === "refuse" ? "Refusal" : "Doctor's answer") : x.what === "stock" ? "Stock change" : KIND[x.kind] ?? "Line"}</s><br /><span className="badge b-danger nodot">{x.setAside ? "set aside" : "not counted"}</span></td>
                  <td className="n" data-label="Qty"><s>{Number.isFinite(x.qty) ? x.qty : "—"}</s></td>
                  <td className="n" data-label="Balance">—</td>
                  <td data-label="Place">—</td><td className="l-lot" data-label="Lot">—</td><td className="l-exp" data-label="Expiry">—</td>
                  <td className="cd-who" data-label="By"><s>{x.byName}</s></td>
                  <td className="l-doc" data-label="Doctor">—</td><td data-label="Witness">—</td>
                  <td className="reason" data-label="Reason / case">{x.reason ? <><s>{x.reason}</s><br /></> : null}<span className="small">Not counted: {x.why}</span></td>
                  {doctor ? <td></td> : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="lock"><Icon name="lock" width={13} /> Lines can't be edited or deleted. A mistake is fixed by a doctor adding a correction line.</p>
      </section>

      <Doctors door={door} me={me} reg={reg} name={name} when={when} setDlg={setDlg} toast={toast} />

      {dlg?.kind === "print" ? <PrintRegister door={door} me={me} reg={reg} drugs={drugs} first={drug.id} timeZone={timeZone} dateStyle={dateStyle} lossIds={lossIds} lossNotes={lossNotes} close={close} toast={toast} /> : null}
      {dlg?.kind === "out" ? <TakeOut door={door} me={me} reg={reg} drug={drug} close={close} done={done} /> : null}
      {dlg?.kind === "cd" ? <ControlledConfirm door={door} me={me} item={drug} register={reg} close={close} done={done} /> : null}
      {dlg?.kind === "cd-ask" ? <AskControlled item={drug} me={me} register={reg} close={close} done={done} /> : null}
      {dlg?.kind === "in" ? <Receive door={door} me={me} reg={reg} drug={drug} close={close} done={done} /> : null}
      {dlg?.kind === "move" ? <Move door={door} me={me} reg={reg} drug={drug} close={close} done={done} /> : null}
      {dlg?.kind === "correct" ? <Correct door={door} me={me} reg={reg} row={dlg.row} when={when} close={close} done={done} /> : null}
      {dlg?.kind === "ask" ? <Ask me={me} reg={reg} row={dlg.row} name={name} close={close} done={done} /> : null}
      {dlg?.kind === "decide" ? <Decide door={door} me={me} reg={reg} row={dlg.row} decision={dlg.decision} name={name} close={close} done={done} /> : null}
      {dlg?.kind === "revoke" ? <Revoke me={me} reg={reg} person={dlg.person} close={close} done={done} /> : null}
      {dlg?.kind === "open" ? <OpenRegister door={door} me={me} reg={reg} drug={drug} close={close} done={done} /> : null}
      {dlg?.kind === "pin" ? <SetPin me={me} reg={reg} close={close} done={done} /> : null}
      {dlg?.kind === "grant" ? <Grant door={door} me={me} reg={reg} name={name} close={close} toast={toast} /> : null}
      {dlg?.kind === "reset-pin" ? <ResetPin me={me} reg={reg} person={dlg.person} close={close} done={done} /> : null}
    </div>
  );
}

// ---- Q73 = A (B253): print / save as PDF / spreadsheet ----
// Pick drug(s) and a period (base calendar dates). The page is made here (state/registerPrint.js); main.cjs prints it or saves the
// PDF. Who printed what is noted in the Activity log when the register store offers that note.
function PrintRegister({ door, me, reg, drugs, first, timeZone, dateStyle, lossIds, lossNotes, close, toast }) {
  const today = todayIn(timeZone, Date.now());
  const [pick, setPick] = useState(() => new Set(drugs.length ? drugs.map(d => d.id) : [first]));   // B357: every drug ticked to start with
  const [from, setFrom] = useState(today.slice(0, 8) + "01");
  const [to, setTo] = useState(today);
  const [why, setWhy] = useState("");
  const [busy, setBusy] = useState(false);
  const ids = drugs.map(d => d.id).filter(id => pick.has(id));
  const toggle = (id) => setPick(p => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const all = drugs.length > 0 && ids.length === drugs.length;
  const period = `${from ? formatCalendarDate(from, "long") : "the first line"} to ${to ? formatCalendarDate(to, "long") : "today"}`;
  const problem = !ids.length ? "Pick at least one drug." : from && to && from > to ? "The first day is after the last day." : "";
  const make = () => {
    const now = Date.now();
    const printedOn = `${formatCalendarDate(todayIn(timeZone, now), "long")}, ${formatTimeIn(now, timeZone)}`;
    const groups = registerRows({ door, reg, timeZone, dateStyle, lossIds, lossNotes }, ids, from || null, to || null);
    const baseName = String(door.get("settings", "base")?.baseName ?? "");
    return { groups, printedOn, html: registerHtml(groups, { baseName, period, printedBy: String(me.name), printedOn }), footer: `Controlled-drug register · ${period} · printed by ${String(me.name)} on ${printedOn}` };
  };
  const slug = (ids.length === 1 ? String(door.get("item", ids[0])?.name ?? "drug") : "all").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "drug";
  const base = `controlled-drug-register-${slug}-${from || "start"}-to-${to || today}`;
  const note = async (how, n) => { if (typeof reg.notePrinted === "function") await reg.notePrinted(me, { itemIds: ids, from: from || null, to: to || null, how, lines: n }); };
  const go = async (how) => {
    if (problem) { setWhy(problem); return; }
    setBusy(true); setWhy("");
    try {
      const m = make(); const n = m.groups.reduce((a, g) => a + g.rows.length, 0);
      if (how === "csv") {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([registerCsv(m.groups)], { type: "text/csv;charset=utf-8" }));
        a.download = base + ".csv"; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      } else {
        const r = await window.md.print.register(how, m.html, m.footer, base + ".pdf");
        if (!r || !r.done) { if (r && r.why) setWhy(`Not printed: ${r.why}`); return; }
      }
      try { await note(how, n); } catch (e) { toast(`Printed, but the note in the Activity log couldn't be saved: ${String(e.message || e)}`, "danger"); }
      close();
      toast(how === "csv" ? `Spreadsheet saved: ${base}.csv (${n} ${n === 1 ? "line" : "lines"}).` : how === "pdf" ? `PDF saved (${n} ${n === 1 ? "line" : "lines"}).` : "Sent to the printer.", "success");
    } catch (e) { setWhy(String(e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, "")); }
    finally { setBusy(false); }
  };
  return (
    <Dialog title="Print / Save as PDF: controlled-drug register" onClose={close} testid="cd-print-box" footer={<>
      <button type="button" className="btn" onClick={close}>Cancel</button>
      <button type="button" className="btn" disabled={busy} onClick={() => go("csv")} data-testid="cd-print-csv">Spreadsheet (.csv)</button>
      <button type="button" className="btn" disabled={busy} onClick={() => go("print")} data-testid="cd-print-print">Print…</button>
      <button type="button" className="btn primary" disabled={busy} onClick={() => go("pdf")} data-testid="cd-print-pdf">Save as PDF…</button></>}>
      <fieldset className="field cd-print-drugs"><span>Drugs</span>
        <label className="check"><input type="checkbox" checked={all} onChange={() => setPick(all ? new Set() : new Set(drugs.map(d => d.id)))} aria-label="All drugs" /><span>All drugs</span></label>
        {drugs.map(d => <label key={d.id} className="check"><input type="checkbox" checked={pick.has(d.id)} onChange={() => toggle(d.id)} aria-label={String(d.name)} /><span>{String(d.name)}</span></label>)}
      </fieldset>
      <div className="form-grid">
        <label className="field"><span>From</span><input aria-label="From" type="date" value={from} max={today} onChange={e => setFrom(e.target.value)} /></label>
        <label className="field"><span>To</span><input aria-label="To" type="date" value={to} onChange={e => setTo(e.target.value)} /></label>
      </div>
      <p className="muted small">Every line in the period: date and time, what, amount, balance after, place, lot, who, witness, approving doctor, notes. Late entries and refused lines are marked. Each page says who printed it and when. Printed copies hold names: keep them safe.</p>
      {why || problem ? <div className="form-err" role="alert" data-testid="cd-print-why">{why || problem}</div> : null}
    </Dialog>
  );
}

// ---- Q80 (1 Dec 2026): a nurse's request to make a drug controlled or not controlled ----
// Any doctor approves (with her PIN: she marks it herself, alone, no witness) or declines. Nothing changes until then. Others see it.
function MarkRequests({ me, reg, asks, when, toast }) {
  const doctor = reg.isDoctor(me.id);
  const [pin, setPin] = useState("");
  const [why, setWhy] = useState("");
  const answer = async (r, approve) => {
    setWhy("");
    if (needsMyPin(me) && !pin) return;   // B311: never sent with an empty PIN
    try {
      const open = await reg.answerControlled(me, r.id, approve, { myPin: pin }); setPin("");
      const left = Array.isArray(open) ? open.length : 0;
      toast(!approve ? `Declined: ${r.itemName} stays ${r.on ? "an ordinary item" : "a controlled drug"}. ${r.byName} sees it in the activity log.`
        : r.on ? `${r.itemName} is now a controlled drug (asked by ${r.byName}, approved by you). Its register opened at what the Store and bags hold.${left ? ` ${left} ${left === 1 ? "item with a similar name waits" : "items with a similar name wait"} for an answer below.` : ""}`
        : `${r.itemName} is no longer a controlled drug (asked by ${r.byName}, approved by you). Its register history stays.`, "success");
    } catch (e) { setWhy(String(e.message || e)); }
  };
  return (
    <section className="panel waitpanel" data-testid="mark-requests">
      <div className="panel-head"><div><h2>Asked by a nurse: controlled or not ({asks.length})</h2>
        <p className="muted">{doctor ? "Approve (you mark it yourself, with your PIN; no witness) or decline. Nothing changes until a doctor answers." : "Waiting for a doctor. Nothing changes until a doctor approves."}</p></div>
        {doctor ? <div style={{ minWidth: 200 }}><MyPin me={me} reg={reg} value={pin} onChange={setPin} /></div> : null}</div>
      <ul className="reqs">
        {asks.map(r => (
          <li key={r.id} data-mark-request={r.id}>
            <div><b>{r.byName}</b> asks to make <b>{r.itemName}</b> {r.on ? "a controlled drug" : "no longer a controlled drug"}{r.reason ? <> · “{r.reason}”</> : null}</div>
            <div className="muted small">{when(r.at)}{r.on ? ` · its register would open at what the Store and bags hold now: ${reg.onShelves(r.itemId)}` : ""}</div>
            {doctor ? <div className="acts">
              <button type="button" className="btn small primary" disabled={needsMyPin(me) && !pin} onClick={() => answer(r, true)}>{r.on ? "Approve: make it controlled" : "Approve: no longer controlled"}</button>
              <button type="button" className="btn small" disabled={needsMyPin(me) && !pin} onClick={() => answer(r, false)}>Decline</button>
            </div> : null}
          </li>
        ))}
      </ul>
      {why ? <div className="form-err" role="alert" data-testid="refusal">{why} Nothing was changed.</div> : null}
    </section>
  );
}

// ---- import rows waiting for a doctor (F13.6; Q80: any doctor, was the Head Doctor) ----
// B215: an ordinary item named like a controlled drug (made on a computer that hadn't seen the marking, or loaded before it):
// its stock is frozen until a doctor says whether it is that drug or another strength of it (controlled too, each with its own
// register: B343/B344, hostile round 8) or a different drug
function SameDrugWaits({ door, me, reg, twins, toast }) {
  const head = reg.isDoctor(me.id);   // Q80: any doctor answers, alone (no witness)
  const [pin, setPin] = useState("");
  const [why, setWhy] = useState("");
  const can = typeof reg.decideSameDrug === "function";
  const decide = async (x, answer) => {
    setWhy("");
    if (needsMyPin(me) && !pin) return;   // B311: never sent with an empty PIN (it would count as a wrong one)
    try { await reg.decideSameDrug(me, x.item.id, x.drug.id, answer, pin); setPin(""); toast(sameDrugDone(answer, String(x.item.name), String(x.drug.name)), "success"); }
    catch (e) { setWhy(String(e.message || e)); }
  };
  return (
    <section className="panel waitpanel" data-testid="same-drug">
      <div className="panel-head"><div><h2>Same name as a controlled drug: waiting for a doctor ({twins.length})</h2>
        <p className="muted">{head ? "Decide each one (your PIN; no witness). Until then its stock can't change anywhere." : "Only a doctor decides these. Until then their stock can't change."}</p></div>
        {head && can ? <div style={{ minWidth: 200 }}><MyPin me={me} reg={reg} value={pin} onChange={setPin} /></div> : null}</div>
      <ul className="reqs">
        {twins.map(x => (
          <li key={x.item.id} data-same={x.item.id}>
            <div><b>{String(x.item.name)}</b> has {x.how === "near" ? "a name close to" : "the same name as"} the controlled drug <b>{String(x.drug.name)}</b>.</div>
            {head && can ? <div className="acts">
              {/* B343/B344: "another strength" only for a close name (the store refuses it for the same name) */}
              {SAME_DRUG_ANSWERS.filter(a => a.value !== "strength" || x.how === "near").map(a => <button type="button" key={a.value} className={`btn small${a.value === "controlled" ? " primary" : ""}`} disabled={needsMyPin(me) && !pin} onClick={() => decide(x, a.value)}>{a.label}</button>)}
            </div> : null}
          </li>
        ))}
      </ul>
      {why ? <div className="form-err" role="alert" data-testid="refusal">{why}</div> : null}
    </section>
  );
}

function ImportWaits({ door, me, reg, waits, name, when, toast }) {
  const head = reg.isDoctor(me.id);   // Q80: any doctor decides (the stock comes in through the register with a witness, as every booking)
  const [open, setOpen] = useState(null);
  const [pin, setPin] = useState("");                // B125: the doctor's own PIN, for either decision
  const [why, setWhy] = useState("");
  const place = (id) => String(door.get("location", String(id))?.name ?? "no place");   // B316
  // B134 (Q52 = A): the list's number is what was counted on the shelf; show it next to what the register has there now
  const norm = (s) => String(s ?? "").toLowerCase().replace(/\s+/g, " ").replace(/[^a-z0-9 ]/g, "").trim();
  const itemOf = (w) => (w.itemId ? door.get("item", String(w.itemId)) : null) ?? door.records("item").find(i => i.state === "Active" && norm(i.name) === norm(w.item));
  const nowThere = (w) => { const it = itemOf(w); if (!it || it.controlled !== true) return null; return door.records("line").filter(l => l.state === "Active" && l.itemId === it.id && String(l.locationId) === String(w.locationId)).reduce((s, l) => s + Number(l.qty || 0), 0); };
  // B355: answer is true / false, or for a name only close to a controlled drug "controlled" | "strength" | "different"
  const decide = async (w, answer) => {
    setWhy("");
    const controlled = answer !== false && answer !== "different";
    if (needsMyPin(me) && !pin) return;   // B311
    const wd = reg.waitDrug(w.id);
    try { await reg.confirmImport(me, w.id, answer, undefined, pin); setOpen(null); setPin("");
      toast(typeof answer === "string" ? waitAnswerDone(answer, String(w.item), String(wd?.drug?.name ?? "")) : controlled ? (wd?.how === "same" ? `${String(w.item)}: in the register of ${String(wd.drug.name)} now.` : `${String(w.item)}: in the register now.`) : `${String(w.item)} loaded as ordinary stock.`, "success"); }
    catch (e) { setWhy(String(e.message || e)); }
  };
  return (
    <section className="panel waitpanel" data-testid="import-waits">
      <div className="panel-head"><div><h2>From an import: waiting for a doctor ({waits.length})</h2>
        <p className="muted">{head ? "Decide each one: a controlled drug comes in through the register; otherwise it loads as ordinary stock." : "Only a doctor decides these. Nothing has been loaded for them yet."}</p></div>
        {head ? <div style={{ minWidth: 200 }}><MyPin me={me} reg={reg} value={pin} onChange={setPin} /></div> : null}</div>
      <ul className="reqs">
        {waits.map(w => { const wd = reg.waitDrug(w.id); return (
          <li key={w.id} data-wait={w.id}>
            <div><b>{String(w.item)}</b> · {Number(w.qty)}{w.unit ? ` ${String(w.unit)}` : ""} into {place(w.locationId)}{w.lot ? ` · lot ${String(w.lot)}` : ""}{w.expiry ? ` · exp ${String(w.expiry)}` : ""}</div>
            {(() => { const n = Number(w.qty) || 0, had = nowThere(w); return <div className="small" data-testid="import-count">Counted on the shelf in {place(w.locationId)} (the list's number): <b>{n}</b>{had === null ? " · no register for it there yet" : <> · the register has <b>{had}</b> there now · difference <b>{n - had > 0 ? "+" : ""}{n - had}</b></>}</div>; })()}
            {w.near ? <div className="tocheck" data-testid="import-near"><span className="badge b-warning nodot">check</span> {String(w.near)}</div> : null}
            {w.toCheck ? <div className="tocheck" data-testid="import-to-check"><span className="badge b-warning nodot">to check</span> {String(w.toCheck)}</div> : null}
            <div className="muted small">{String(w.file)} · {String(w.sheet)}, row {String(w.row)} · {wd?.how === "near" ? `a name close to the controlled drug ${String(wd.drug.name)}` : wd?.how === "same" ? `the controlled drug ${String(wd.drug.name)}` : w.why === "controlled" ? "already a controlled drug" : `marked as a controlled drug by ${name(w.createdBy)}`} · {when(w.createdAt)}</div>
            {head ? (open === w.id ? (
              <div className="acts">
                {wd?.how === "near"
                  ? waitAnswers(String(wd.drug.name)).map(a => <button type="button" key={a.value} data-answer={a.value} className={`btn small${a.value === "controlled" ? " primary" : ""}`} disabled={needsMyPin(me) && !pin} onClick={() => decide(w, a.value)}>{a.label}</button>)
                  : <button type="button" className="btn small primary" disabled={needsMyPin(me) && !pin} onClick={() => decide(w, true)}>Confirm as controlled drug</button>}
                <button type="button" className="btn small" onClick={() => { setOpen(null); setWhy(""); }}>Cancel</button>
              </div>
            ) : (
              <div className="acts">
                <button type="button" className="btn small primary" onClick={() => { setOpen(w.id); setWhy(""); }}>{wd?.how === "near" ? "Decide which it is…" : "Controlled drug…"}</button>
                {w.why === "controlled" || wd ? null : <button type="button" className="btn small" disabled={needsMyPin(me) && !pin} onClick={() => decide(w, false)}>Not a controlled drug</button>}
              </div>
            )) : null}
            {why && (open === w.id || !open) ? <div className="form-err" role="alert" data-testid="refusal">{why}</div> : null}
          </li>
        ); })}
      </ul>
    </section>
  );
}

// ---- the doctors' list (F12.6, F12.7) ----
// B444 (Q99 = B, Q100 = B, Danny 8 Dec 2026): any doctor gives the right, from her own line ("Add a doctor…", with "Set my PIN"
// there too, B445); nobody removes the Head Doctor's right (no ✕ on her line). Management names the first doctor below the list, once.
function Doctors({ door, me, reg, name, when, setDlg, toast }) {
  const docs = reg.doctors();
  const doctor = reg.isDoctor(me.id);
  const first = docs.length === 0;
  const canFirst = first && can(me.level, "changeLevels");
  // only doctors by profession (entered as Doctor, with their medical code) who aren't on the list yet (F12.13)
  const people = door.records("person").filter(p => isDoctorByProfession(p) && !mayApprove(p) && (first || p.id !== me.id)).sort((a, b) => String(a.name).localeCompare(String(b.name)));
  const [pick, setPick] = useState("");
  const [why, setWhy] = useState("");
  const grantFirst = async () => { setWhy(""); try { await reg.grant(me, pick); toast(`${name(pick)} may now approve controlled drugs. Logged, and every doctor sees it here.`, "success"); setPick(""); } catch (e) { setWhy(e.message); } };
  return (
    <section className="panel" data-testid="doctors">
      <div className="panel-head"><div><h2>Who may approve controlled drugs</h2><p className="muted">Any doctor on this list adds another, never themselves. Nobody removes the Head Doctor. Levels don't count here.</p></div>{doctor ? <button type="button" className="btn small" data-testid="add-doctor" onClick={() => setDlg({ kind: "grant" })}>Add a doctor…</button> : null}</div>
      {first ? <div className="att att-warning" data-testid="no-doctor"><Icon name="alertT" width={16} stroke={2} /><span>Nobody can approve controlled drugs yet. {canFirst ? "Set the first doctor now: this is done once." : "Management sets the first doctor, once."}</span></div> : null}
      <ul className="entries">
        {docs.map(p => { const mine = p.id === me.id && doctor; const head = reg.isHead(p.id); return (
          <li key={p.id} data-doctor={p.id}><span className="en"><b>{String(p.name)}</b>{head ? <span className="badge b-accent nodot" data-testid="head-badge">Head Doctor</span> : null}<small>{String(p.job ?? "")}{p.medicalCode && visibleFields(me, p).has("medicalCode") ? ` · code ${String(p.medicalCode)}` : ""}{p.id === me.id ? " · you" : ""}</small></span>
            {mine ? <button type="button" className="btn small" data-testid="my-pin-btn" onClick={() => setDlg({ kind: "pin" })}>{reg.hasPin(me.id) === "own" ? "Change my PIN" : "Set my PIN"}</button> : null}
            {p.id !== me.id && (doctor || (docs.length === 1 && can(me.level, "changeLevels"))) ? <button type="button" className="btn small" onClick={() => setDlg({ kind: "reset-pin", person: p })}>Reset PIN</button> : null}
            {doctor && !head ? <button type="button" className="iconbtn danger" aria-label={`Remove ${String(p.name)}'s right to approve`} title="Remove the right" onClick={() => setDlg({ kind: "revoke", person: p })}>✕</button> : null}</li>
        ); })}
      </ul>
      {canFirst ? (
        <div className="grantrow">
          <select aria-label="Give the right to" value={pick} onChange={e => setPick(e.target.value)}>
            <option value="">Pick the first doctor…</option>
            {people.map(p => <option key={p.id} value={p.id}>{String(p.name)} · {String(p.job ?? "")}</option>)}
          </select>
          <button type="button" className="btn small" disabled={!pick} onClick={grantFirst}>Set as first doctor</button>
        </div>
      ) : !first && !doctor ? <p className="lockm" data-testid="doctors-lock"><Icon name="lock" width={13} /> Only a doctor on this list adds another.{can(me.level, "changeLevels") ? " Manage level doesn't change that." : ""}</p> : null}
      {why ? <div className="form-err" role="alert" data-testid="refusal">{why}</div> : null}
      {doctor ? (
        <div className="rightslog" data-testid="rights-log"><b>Changes to this list</b>
          {reg.rightsLog().length ? reg.rightsLog().map(e => <span key={e.messageId}>{when(e.at)} · {name(e.by)} {e.changes.find(c => c.field === "cdRight").to ? "gave" : "removed"} {name(e.recordId)}{e.changes.find(c => c.field === "cdRight").to ? " the right" : "'s right"}</span>) : <span className="muted">None yet.</span>}
        </div>
      ) : null}
    </section>
  );
}

// B444 (Q100 = B): "Add a doctor…" on the doctor's own line opens this box
function Grant({ door, me, reg, name, close, toast }) {
  const people = door.records("person").filter(p => isDoctorByProfession(p) && !mayApprove(p) && p.id !== me.id).sort((a, b) => String(a.name).localeCompare(String(b.name)));
  const [pick, setPick] = useState("");
  const [why, run] = useRun();
  // B347: the store says whether the only doctor stays Head Doctor, or whether nobody is Head now
  const ok = (r) => { r = r || {}; close();
    if (r.headEnds) toast(`${name(pick)} may now approve controlled drugs. Nobody is Head Doctor now: Management ticks one in Settings › People and access.`, "danger");
    else toast(`${name(pick)} may now approve controlled drugs.${r.staysHead ? ` ${r.staysHead} stays Head Doctor.` : ""} Logged, and every doctor sees it here.`, "success"); };
  return (
    <Dialog title="Add a doctor" onClose={close} testid="grant" footer={<><button type="button" className="btn" onClick={close}>Cancel</button><button type="button" className="btn primary" disabled={!pick} onClick={() => run(() => reg.grant(me, pick), ok)}>Give the right</button></>}>
      <p>The doctor you pick may approve controlled drugs, like you. Logged, and every doctor sees it in this list's changes.</p>
      {people.length ? (
        <label className="field"><span>Doctor</span>
          <select aria-label="Give the right to" value={pick} onChange={e => setPick(e.target.value)}>
            <option value="">Pick a doctor…</option>
            {people.map(p => <option key={p.id} value={p.id}>{String(p.name)} · {String(p.job ?? "")}</option>)}
          </select>
          <small className="hint">Only people entered as Doctor, with their medical code, who aren't on the list yet. Your own name isn't offered.</small></label>
      ) : <p className="muted" data-testid="grant-none">Nobody to add. Management enters a person as Doctor (Settings › People and access); they type their medical code at sign-in. Then they show here.</p>}
      <Err why={why} what="Nothing was changed." />
    </Dialog>
  );
}

// ---- dialogs ----
function useRun(close) {
  const [why, setWhy] = useState("");
  const run = async (fn, ok) => { setWhy(""); try { const r = await fn(); ok(r); } catch (e) { setWhy(String(e.message || e)); } };
  return [why, run];
}
const Err = ({ why, what = "Nothing was booked." }) => why ? <div className="form-err" role="alert" data-testid="refusal">{why} {what}</div> : null;

function WitnessSelect({ door, me, value, onChange, not }) {
  const people = door.records("person").filter(p => p.state === "Active" && p.id !== me.id && p.id !== not && witnessProblem(p) === null).sort((a, b) => String(a.name).localeCompare(String(b.name)));
  return <select aria-label="Witness" value={value} onChange={e => onChange(e.target.value)}><option value="">Pick who saw it…</option>{people.map(p => <option key={p.id} value={p.id}>{String(p.name)}</option>)}</select>;
}
// Q74 = A (B254): the witness confirms in the same box with her own password (a doctor on the doctors' list: her PIN); wrong ones
// count like any wrong password or PIN. Without it a line can only be saved as "witness to confirm" (a take-out with no witness at
// the computer, an emergency): she confirms later on her own sign-in (Home).
export function WitnessPw({ door, reg, witness, value, onChange }) {
  if (!witness) return null;
  const pin = reg.isDoctor(witness);
  const n = String(door.get("person", witness)?.name ?? "The witness");
  return <label className="field" data-testid="witness-pw"><span>{n}, type your {pin ? "PIN" : "password"} to confirm</span>
    <input aria-label={pin ? "Witness's PIN" : "Witness's password"} type="password" inputMode={pin ? "numeric" : undefined} autoComplete="off" value={value} onChange={e => onChange(e.target.value)} /></label>;
}
// B311: an empty password or PIN is never sent (it would count as a wrong one): the button waits for it
export const witnessGap = (witness, pw, later = false) => !!witness && !later && !pw;
function PlaceSelect({ door, reg, drug, value, onChange, label = "From where" }) {
  const lines = reg.placesOf(drug.id);
  return <select aria-label={label} value={value} onChange={e => onChange(e.target.value)}>{lines.map(l => <option key={l.id} value={l.id}>{String(door.get("location", String(l.locationId))?.name)} · {Number(l.qty)}{l.lot ? ` · lot ${String(l.lot)}` : ""}</option>)}</select>;
}

function TakeOut({ door, me, reg, drug, close, done }) {
  const doctor = reg.isDoctor(me.id);
  const docs = reg.doctors().filter(p => p.id !== me.id);
  const [mode, setMode] = useState(doctor ? "self" : "pin");
  const [v, setV] = useState({ lineId: reg.placesOf(drug.id)[0]?.id ?? "", qty: "1", witness: "", reason: "", doctor: docs[0]?.id ?? "", pin: "", myPin: "", witnessPw: "" });
  const [later, setLater] = useState(false);       // Q74: no witness at the computer now (emergency): "witness to confirm"
  const set = (k) => (x) => setV(s => ({ ...s, [k]: x?.target ? x.target.value : x, ...(k === "witness" ? { witnessPw: "" } : {}) }));
  const [why, run] = useRun();
  const confirmed = later || doctor ? "" : " The witness confirmed it.";
  const go = () => run(() => reg.takeOut(me, { itemId: drug.id, lineId: v.lineId, qty: v.qty, witness: v.witness, reason: v.reason, how: mode, doctor: v.doctor, pin: v.pin, myPin: v.myPin, ...(later ? {} : { witnessPw: v.witnessPw }) }),
    () => done((mode === "request" ? `Sent to ${String(door.get("person", v.doctor)?.name)}. Nothing comes off the balance until it's approved.` : mode === "emergency" ? "Booked as an emergency. Flagged red until a doctor approves." : `Booked. Balance now ${reg.balance(drug.id)}.`) + (later ? ` ${String(door.get("person", v.witness)?.name ?? "The witness")} confirms it on her own sign-in (witness to confirm).` : confirmed)));
  // B311: a PIN field left empty is never sent (it would count as a wrong PIN): the button waits for it
  const pinGap = (doctor && needsMyPin(me) && !v.myPin) || (!doctor && mode === "pin" && !v.pin) || witnessGap(v.witness, v.witnessPw, later);
  const label = doctor ? "Take out" : mode === "request" ? "Send for approval" : mode === "emergency" ? "Book as emergency" : "Take out";
  return (
    <Dialog title={`Take out: ${String(drug.name)}`} onClose={close} testid="take-out" footer={<><button type="button" className="btn" onClick={close}>Cancel</button><button type="button" className={`btn primary${mode === "emergency" ? " danger-fill" : ""}`} disabled={pinGap} onClick={go}>{label}</button></>}>
      <p className="muted">Balance <b>{reg.balance(drug.id)}</b> {String(drug.unit ?? "")}</p>
      <div className="form-grid">
        <label className="field"><span>From where</span><PlaceSelect door={door} reg={reg} drug={drug} value={v.lineId} onChange={set("lineId")} /></label>
        <label className="field"><span>How many</span><input aria-label="How many" inputMode="numeric" value={v.qty} onChange={set("qty")} /></label>
        {mayApprove(me) ? null : <label className="field"><span>Witness (was there)</span><WitnessSelect door={door} me={me} value={v.witness} onChange={set("witness")} not={mode === "pin" || mode === "request" ? v.doctor : null} /></label>}
        <label className="field"><span>Reason / case</span><input aria-label="Reason / case" placeholder="e.g. pain relief · EDP case number" value={v.reason} onChange={set("reason")} /></label>
        {later ? null : <WitnessPw door={door} reg={reg} witness={v.witness} value={v.witnessPw} onChange={set("witnessPw")} />}
      </div>
      {v.witness ? <label className="check" data-testid="witness-later"><input type="checkbox" checked={later} onChange={e => setLater(e.target.checked)} aria-label="No witness here (emergency)" />
        <span>No witness here (emergency)<small>Saved as “witness to confirm”: {String(door.get("person", v.witness)?.name ?? "the witness")} confirms it later on her own sign-in.</small></span></label> : null}
      {doctor ? <>
        <MyPin me={me} reg={reg} value={v.myPin} onChange={set("myPin")} /></> : (
        <div className="cdmode">
          <span className="k">Doctor's approval</span>
          <div className="seg" role="group" aria-label="Doctor's approval">
            {[["pin", "Doctor is here"], ["request", "Ask a doctor"], ["emergency", "Emergency, no doctor reachable"]].map(([k, l]) => <button type="button" key={k} aria-pressed={mode === k} onClick={() => setMode(k)}>{l}</button>)}
          </div>
          {mode === "pin" ? <div className="form-grid">
            <label className="field"><span>Doctor</span><select aria-label="Doctor" value={v.doctor} onChange={set("doctor")}>{docs.map(p => <option key={p.id} value={p.id}>{String(p.name)}</option>)}</select></label>
            <label className="field"><span>Doctor types own PIN</span><input aria-label="Doctor's PIN" type="password" inputMode="numeric" autoComplete="off" value={v.pin} onChange={set("pin")} /></label></div>
          : mode === "request" ? <label className="field"><span>Send the request to</span><select aria-label="Doctor" value={v.doctor} onChange={set("doctor")}>{docs.map(p => <option key={p.id} value={p.id}>{String(p.name)}</option>)}</select>
            <small className="hint">It shows for the doctor wherever they're signed in. Nothing comes off the balance until it's approved.</small></label>
          : <div className="form-err">Booked straight away and flagged red “waiting for doctor” until a doctor approves or queries it. A reason and a witness are required.</div>}
        </div>
      )}
      <Err why={why} />
    </Dialog>
  );
}

function Receive({ door, me, reg, drug, close, done }) {
  const places = door.records("location").filter(l => l.state === "Active").sort((a, b) => (a.kind === "store" ? 0 : 1) - (b.kind === "store" ? 0 : 1) || String(a.name).localeCompare(String(b.name)));
  const [v, setV] = useState({ locationId: places[0]?.id ?? "", qty: "1", witness: "", reason: "", lot: "", expiry: "", myPin: "", witnessPw: "" });
  const set = (k) => (x) => setV(s => ({ ...s, [k]: x?.target ? x.target.value : x, ...(k === "witness" ? { witnessPw: "" } : {}) }));
  const [why, run] = useRun();
  return (
    <Dialog title={`Receive: ${String(drug.name)}`} onClose={close} testid="receive" footer={<><button type="button" className="btn" onClick={close}>Cancel</button><button type="button" className="btn primary" disabled={(needsMyPin(me) && !v.myPin) || witnessGap(v.witness, v.witnessPw)} onClick={() => run(() => reg.receive(me, { itemId: drug.id, ...v }), () => done(`Received. Balance now ${reg.balance(drug.id)}.`))}>Receive</button></>}>
      <div className="form-grid">
        <label className="field"><span>Into</span><select aria-label="Into" value={v.locationId} onChange={set("locationId")}>{places.map(p => <option key={p.id} value={p.id}>{String(p.name)}</option>)}</select></label>
        <label className="field"><span>How many</span><input aria-label="How many" inputMode="numeric" value={v.qty} onChange={set("qty")} /></label>
        <label className="field"><span>Lot</span><input aria-label="Lot" value={v.lot} onChange={set("lot")} /></label>
        <label className="field"><span>Expiry</span><input aria-label="Expiry" type="date" value={v.expiry} onChange={set("expiry")} /></label>
        {mayApprove(me) ? null : <label className="field"><span>Witness</span><WitnessSelect door={door} me={me} value={v.witness} onChange={set("witness")} /></label>}
        <label className="field"><span>From where</span><input aria-label="From where" placeholder="e.g. delivery, invoice number" value={v.reason} onChange={set("reason")} /></label>
        <WitnessPw door={door} reg={reg} witness={v.witness} value={v.witnessPw} onChange={set("witnessPw")} />
        <MyPin me={me} reg={reg} value={v.myPin} onChange={set("myPin")} />
      </div>
      <p className="muted small">{mayApprove(me) ? "It joins" : "Receiving needs a witness, no doctor. It joins"} the line with the same lot and expiry in that place, or starts a new one.</p>
      <Err why={why} />
    </Dialog>
  );
}

function Move({ door, me, reg, drug, close, done }) {
  const places = door.records("location").filter(l => l.state === "Active");
  const [v, setV] = useState({ lineId: reg.placesOf(drug.id)[0]?.id ?? "", toLocationId: "", qty: "1", witness: "", myPin: "", witnessPw: "" });
  const set = (k) => (x) => setV(s => ({ ...s, [k]: x?.target ? x.target.value : x, ...(k === "witness" ? { witnessPw: "" } : {}) }));
  const fromPlace = door.get("line", v.lineId)?.locationId;
  const targets = places.filter(p => p.id !== fromPlace);
  const to = v.toLocationId && targets.some(p => p.id === v.toLocationId) ? v.toLocationId : targets[0]?.id ?? "";
  const [why, run] = useRun();
  return (
    <Dialog title={`Move: ${String(drug.name)}`} onClose={close} testid="cd-move" footer={<><button type="button" className="btn" onClick={close}>Cancel</button><button type="button" className="btn primary" disabled={(needsMyPin(me) && !v.myPin) || witnessGap(v.witness, v.witnessPw)} onClick={() => run(() => reg.move(me, { itemId: drug.id, ...v, toLocationId: to }), () => done(`Moved. The balance stays ${reg.balance(drug.id)}.`))}>Move</button></>}>
      <div className="form-grid">
        <label className="field"><span>From where</span><PlaceSelect door={door} reg={reg} drug={drug} value={v.lineId} onChange={set("lineId")} /></label>
        <label className="field"><span>Move to</span><select aria-label="Move to" value={to} onChange={set("toLocationId")}>{targets.map(p => <option key={p.id} value={p.id}>{String(p.name)}</option>)}</select></label>
        <label className="field"><span>How many</span><input aria-label="How many" inputMode="numeric" value={v.qty} onChange={set("qty")} /></label>
        {mayApprove(me) ? null : <label className="field"><span>Witness</span><WitnessSelect door={door} me={me} value={v.witness} onChange={set("witness")} /></label>}
        <WitnessPw door={door} reg={reg} witness={v.witness} value={v.witnessPw} onChange={set("witnessPw")} />
        <MyPin me={me} reg={reg} value={v.myPin} onChange={set("myPin")} />
      </div>
      <p className="muted small">{mayApprove(me) ? "A move is a register line." : "A move is a register line with a witness, no doctor."} The balance doesn't change.</p>
      <Err why={why} what="Nothing was moved." />
    </Dialog>
  );
}

function Correct({ door, me, reg, row, when, close, done }) {
  const [v, setV] = useState({ change: "", witness: "", reason: "", myPin: "", witnessPw: "" });
  const set = (k) => (x) => setV(s => ({ ...s, [k]: x?.target ? x.target.value : x, ...(k === "witness" ? { witnessPw: "" } : {}) }));
  const [why, run] = useRun();
  return (
    <Dialog title="Correct a line" onClose={close} testid="correct" footer={<><button type="button" className="btn" onClick={close}>Cancel</button><button type="button" className="btn primary" disabled={(needsMyPin(me) && !v.myPin) || witnessGap(v.witness, v.witnessPw)} onClick={() => run(() => reg.correct(me, { refId: row.line.id, ...v }), () => done("Correction added. The old line is unchanged."))}>Add correction</button></>}>
      <p>{KIND[row.line.kind]} {row.line.qty}, {when(row.at)}. The line stays as it is; your correction is added below it.</p>
      <div className="form-grid">
        <label className="field"><span>Change to the balance</span><input aria-label="Change to the balance" placeholder="e.g. 1 or -1" value={v.change} onChange={set("change")} /><small className="hint">+ adds back, − takes off</small></label>
        {mayApprove(me) ? null : <label className="field"><span>Witness</span><WitnessSelect door={door} me={me} value={v.witness} onChange={set("witness")} /></label>}
        <label className="field wide"><span>What was wrong</span><input aria-label="What was wrong" placeholder="e.g. 1 ampoule broken, not given" value={v.reason} onChange={set("reason")} /></label>
        <WitnessPw door={door} reg={reg} witness={v.witness} value={v.witnessPw} onChange={set("witnessPw")} />
        <MyPin me={me} reg={reg} value={v.myPin} onChange={set("myPin")} />
      </div>
      <Err why={why} what="Nothing was added." />
    </Dialog>
  );
}

function Ask({ me, reg, row, name, close, done }) {
  const [note, setNote] = useState("Please call me about this.");
  const [pin, setPin] = useState("");
  const [why, run] = useRun();
  return (
    <Dialog title={`Ask ${name(row.line.createdBy)}`} onClose={close} testid="ask" footer={<><button type="button" className="btn" onClick={close}>Cancel</button><button type="button" className="btn primary" disabled={needsMyPin(me) && !pin} onClick={() => run(() => reg.decide(me, row.line.id, "query", note, pin), () => done(row.status === "emergency" ? "Asked. The emergency shows as “asked about”." : "Asked. It stays waiting."))}>Send</button></>}>
      <label className="field"><span>Message</span><input aria-label="Message" value={note} onChange={e => setNote(e.target.value)} /></label>
      <MyPin me={me} reg={reg} value={pin} onChange={setPin} />
      <p className="muted small">{row.status === "emergency" ? "The red flag goes; the line shows that you asked." : "The request stays waiting; nothing comes off the balance."}</p>
      <Err why={why} what="" />
    </Dialog>
  );
}

// B444 (Q99 = B, 8 Dec 2026): nobody removes the Head Doctor's right (the ✕ isn't on her line; the store refuses it too). Removing an
// ordinary doctor's right needs no PIN (B173, Q62 = B).
function Revoke({ me, reg, person, close, done }) {
  const [why, run] = useRun();
  const self = person.id === me.id;
  return (
    <Dialog title="Remove the right?" onClose={close} testid="revoke" footer={<><button type="button" className="btn" onClick={close}>Cancel</button><button type="button" className="btn primary danger-fill" onClick={() => run(() => reg.revoke(me, person.id), () => done(`${String(person.name)} can no longer approve controlled drugs.`))}>Remove</button></>}>
      <p>{self ? "You" : String(person.name)} will no longer be able to approve controlled drugs. Lines already in the register stay as they are.</p>
      <p className="muted small">Logged, and every doctor sees it in this list's changes.</p>
      <Err why={why} what="Nothing was changed." />
    </Dialog>
  );
}

function OpenRegister({ door, me, reg, drug, close, done }) {
  const [w, setWRaw] = useState("");
  const [wpw, setWpw] = useState("");
  const setW = (x) => { setWRaw(x); setWpw(""); };
  const [pin, setPin] = useState("");
  const [why, run] = useRun();
  return (
    <Dialog title={`Open the register: ${String(drug.name)}`} onClose={close} testid="open-register" footer={<><button type="button" className="btn" onClick={close}>Cancel</button><button type="button" className="btn primary" disabled={(needsMyPin(me) && !pin) || witnessGap(w, wpw)} onClick={() => run(() => reg.openRegister(me, drug.id, w, pin, wpw), () => done("Register opened."))}>Open at {reg.onShelves(drug.id)}</button></>}>
      <p>The first line will be an opening balance of <b>{reg.onShelves(drug.id)}</b>: what the Store and bags hold now. Count them first.</p>
      {mayApprove(me) ? null : <label className="field"><span>Witness</span><WitnessSelect door={door} me={me} value={w} onChange={setW} /></label>}
      <WitnessPw door={door} reg={reg} witness={w} value={wpw} onChange={setWpw} />
      <MyPin me={me} reg={reg} value={pin} onChange={setPin} />
      <Err why={why} />
    </Dialog>
  );
}

function SetPin({ me, reg, close, done }) {
  const [v, setV] = useState({ pin: "", repeat: "", old: "" });
  const has = reg.hasPin(me.id) === "own";             // B125: changing a PIN asks the old one
  const [why, run] = useRun();
  return (
    <Dialog title="My PIN for approving in the room" onClose={close} testid="set-pin" footer={<><button type="button" className="btn" onClick={close}>Cancel</button><button type="button" className="btn primary" disabled={(has && !v.old) || !v.pin || !v.repeat} onClick={() => run(() => reg.setPin(me, v.pin, v.repeat, has ? v.old : undefined), () => done("PIN saved on this computer."))}>Save PIN</button></>}>
      {typeof reg.pinTooShort === "function" && reg.pinTooShort(me.id) ? <div className="att att-warning" data-testid="pin-short-note"><span>Your PIN is shorter than 6 digits. Choose a new one of 6 to 8 digits.</span></div> : null}
      <div className="form-grid">
        {has ? <label className="field wide"><span>Your PIN now</span><input aria-label="Old PIN" type="password" inputMode="numeric" autoComplete="current-password" value={v.old} onChange={e => setV(s => ({ ...s, old: e.target.value }))} /><small className="hint">Forgot it? Another doctor resets it (Management, if you're the only doctor).</small></label> : null}
        <label className="field"><span>{has ? "New PIN (6–8 digits)" : "PIN (6–8 digits)"}</span><input aria-label="PIN" type="password" inputMode="numeric" autoComplete="new-password" value={v.pin} onChange={e => setV(s => ({ ...s, pin: e.target.value }))} /></label>
        <label className="field"><span>PIN again</span><input aria-label="PIN again" type="password" inputMode="numeric" autoComplete="new-password" value={v.repeat} onChange={e => setV(s => ({ ...s, repeat: e.target.value }))} /></label>
      </div>
      <p className="muted small">Kept on this computer only, like your password, never sent anywhere. You type it for every controlled-drug action, and on a nurse's screen when you approve in the room.</p>
      <Err why={why} what="" />
    </Dialog>
  );
}

// B125: approving or refusing asks for the doctor's own PIN, in a box
function Decide({ door, me, reg, row, decision, name, close, done }) {
  const [pin, setPin] = useState("");
  const [why, run] = useRun();
  const it = door.get("item", row.line.itemId);
  const approve = decision === "approve";
  const ok = approve ? (row.status === "emergency" ? "Approved afterwards. The red flag is gone." : "Approved. Booked.") : "Refused. Nothing comes off the balance.";
  return (
    <Dialog title={approve ? "Approve?" : "Refuse?"} onClose={close} testid="decide" footer={<><button type="button" className="btn" onClick={close}>Cancel</button><button type="button" className={`btn ${approve ? "ok-fill" : "danger-fill"}`} disabled={needsMyPin(me) && !pin} onClick={() => run(() => reg.decide(me, row.line.id, decision, "", pin), () => done(ok))}>{approve ? "Approve" : "Refuse"}</button></>}>
      <p>{name(row.line.createdBy)}: {row.line.qty} × {String(it?.name)} · {String(row.line.reason ?? "")}</p>
      <MyPin me={me} reg={reg} value={pin} onChange={setPin} />
      <Err why={why} what="" />
    </Dialog>
  );
}

// B125: a forgotten PIN is reset on this computer by another doctor (Management, if she is the only doctor); she sets a new one
function ResetPin({ me, reg, person, close, done }) {
  const [why, run] = useRun();
  return (
    <Dialog title={`Reset ${String(person.name)}'s PIN?`} onClose={close} testid="reset-pin" footer={<><button type="button" className="btn" onClick={close}>Cancel</button><button type="button" className="btn primary danger-fill" onClick={() => run(() => reg.resetPin(me, person.id), () => done(`${String(person.name)}'s PIN on this computer was reset. They set a new one.`))}>Reset PIN</button></>}>
      <p>The PIN on this computer stops working at once. Until a new one is set, nothing can be done with it in the register here, and a red notice shows at the next sign-in. Logged (never the PIN).</p>
      <Err why={why} what="" />
    </Dialog>
  );
}

// Q72 = A (B250): a controlled drug's shelf number is worked out from the register, so a count of one of its lines is never saved
// as stock: a doctor writes it, and a difference becomes a correction line in the register (with a witness and a reason).
export function CountCd({ door, me, reg, line, close, done }) {
  const it = door.get("item", String(line.itemId)); const where = String(door.get("location", String(line.locationId))?.name ?? "");
  const [v, setV] = useState({ counted: "", witness: "", witnessPw: "", reason: "", myPin: "" });
  const set = (k) => (x) => setV(s => ({ ...s, [k]: x?.target ? x.target.value : x, ...(k === "witness" ? { witnessPw: "" } : {}) }));
  const [why, run] = useRun();
  const n = String(v.counted).trim();
  const diff = /^\d+$/.test(n) ? Number(n) - Number(line.qty) : null;
  // B396 (final normal-use round 6): a count is of one line (one lot) in the place: the box and its answer name the lot, and say what
  // the place holds in all when the drug has other lines there (counted on their own rows)
  const lot = line.lot ? String(line.lot) : "";
  const others = door.records("line").filter(x => x.id !== line.id && x.state === "Active" && x.itemId === line.itemId && x.locationId === line.locationId);
  const drug = `${String(it?.name ?? "")}${lot ? ` lot ${lot}` : others.length ? " with no lot number" : ""}`;
  const ofLot = lot ? ` of lot ${lot}` : others.length ? " with no lot number" : "";
  const rest = others.reduce((t, x) => t + Number(x.qty), 0);
  return (
    <Dialog title={`Count: ${drug} in ${where}`} onClose={close} testid="cd-count-box" footer={<><button type="button" className="btn" onClick={close}>Cancel</button>
      <button type="button" className="btn primary" disabled={!n || (needsMyPin(me) && !v.myPin) || (diff !== 0 && witnessGap(v.witness, v.witnessPw))} onClick={() => run(() => reg.countLine(me, { lineId: line.id, counted: v.counted, witness: v.witness, reason: v.reason, myPin: v.myPin, ...(v.witnessPw ? { witnessPw: v.witnessPw } : {}) }),
        (id) => done(id ? `Correction written in the register: ${drug} in ${where} is now ${n} (${diff > 0 ? "+" : ""}${diff})${others.length ? `; ${where} still holds ${Number(n) + rest} in all` : ""}.` : `${drug} in ${where}: same as the register (${Number(line.qty)}): nothing written.`))}>Save the count</button></>}>
      <p data-testid="cd-count-says">The register says <b>{Number(line.qty)}</b>{ofLot} here.{others.length ? ` ${where} holds ${Number(line.qty) + rest} in all: the other ${others.length === 1 ? "line is" : "lines are"} counted on ${others.length === 1 ? "its" : "their"} own row.` : ""} Type what you count. The same number: nothing is written. A difference becomes a correction line in the register, with a reason{mayApprove(me) ? "" : " and a witness"}.</p>
      <div className="form-grid">
        <label className="field"><span>Counted</span><input aria-label="Counted" inputMode="numeric" value={v.counted} onChange={set("counted")} /></label>
        {diff !== null && diff !== 0 ? <span className={diff > 0 ? "delta-p" : "delta-m"} data-testid="cd-count-diff">{diff > 0 ? "+" : ""}{diff} against the register</span> : null}
        {diff !== 0 ? <>
          {mayApprove(me) ? null : <label className="field"><span>Witness</span><WitnessSelect door={door} me={me} value={v.witness} onChange={set("witness")} /></label>}
          <label className="field wide"><span>What the count found</span><input aria-label="What the count found" placeholder="e.g. 1 ampoule broken" value={v.reason} onChange={set("reason")} /></label>
          <WitnessPw door={door} reg={reg} witness={v.witness} value={v.witnessPw} onChange={set("witnessPw")} />
        </> : null}
        <MyPin me={me} reg={reg} value={v.myPin} onChange={set("myPin")} />
      </div>
      <Err why={why} what="Nothing was written." />
    </Dialog>
  );
}

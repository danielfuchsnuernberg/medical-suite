import { can, wholeNumber, mayChangeStock, formatCalendarDate } from "@md/core";
import { stockWhy } from "../state/stockWhy.js";
import { InventoryStore } from "@md/store";
import Icon from "../components/Icon.jsx";
import { useState } from "react";
import { CountCd } from "./Register.jsx";

// F10 — Count a bag (June J8). Type what you find; an empty box means "not counted" and leaves the line as it was (B16).
// The typed counts live in the app (not on this screen), so searching and switching place never wipe them (B16);
// leaving the screen with unsaved counts asks first (App). Controlled drugs are counted in the register (F12).

/** B395 (final normal-use round 6): the lines of one item in one place are told apart on the screen and in each box's label: by lot,
 *  and when there is more than one line, by expiry too (“No lot number · exp 1 Apr 2028”); lines alike in both get “line 1 of 2”.
 *  One line alone reads as before (its lot, if any). Returns { tag, label }: tag shown under the name (or null), label for the box. */
export function countTag(l, placeLines, name, dateStyle = "long") {
  const sib = placeLines.filter(x => x.itemId === l.itemId);
  const lot = l.lot ? String(l.lot) : "";
  if (sib.length < 2) return { tag: lot ? `Lot ${lot}` : null, label: `Counted ${name}${lot ? ` lot ${lot}` : ""}` };
  const exp = l.expiry ? formatCalendarDate(String(l.expiry), dateStyle === "short" ? "short" : "long") : "";
  const same = sib.filter(x => String(x.lot ?? "") === String(l.lot ?? "") && String(x.expiry ?? "") === String(l.expiry ?? ""));
  const nth = same.length > 1 ? `line ${same.findIndex(x => x.id === l.id) + 1} of ${same.length}` : "";
  const tag = [lot ? `Lot ${lot}` : "No lot number", exp ? `exp ${exp}` : "no expiry date", nth].filter(Boolean).join(" · ");
  const label = `Counted ${name}${lot ? ` lot ${lot}` : ", no lot number"}, ${exp ? `expires ${exp}` : "no expiry date"}${nth ? `, ${nth}` : ""}`;
  return { tag, label };
}

export default function Count({ inv, me, state, setState, save, result, frozen = () => null, door = null, reg = null, toast = () => {}, dateStyle = "long" }) {
  const [cdLine, setCdLine] = useState(null);   // Q72: the controlled line a doctor is counting
  const { lines, items, locations } = inv;
  const loc = state.locationId && locations.some(l => l.id === state.locationId) ? state.locationId : locations.find(l => l.kind === "bag")?.id ?? locations[0]?.id;
  const placeLines = lines.filter(l => l.locationId === loc).sort((a, b) => String(items.get(a.itemId)?.name ?? "").localeCompare(String(items.get(b.itemId)?.name ?? "")));
  const q = state.q.trim().toLowerCase();
  const shown = placeLines.filter(l => !q || String(items.get(l.itemId)?.name ?? "").toLowerCase().includes(q));
  // B312: a line whose item waits for the Head Doctor is shown read-only (no box), and never counts as typed
  const isFrozen = (lineId) => { const l = lines.find(x => x.id === lineId); return !!(l && frozen(l.itemId)); };
  const typed = Object.entries(state.drafts).filter(([id, v]) => String(v).trim() !== "" && !isFrozen(id));
  const work = mayChangeStock(me);   // A9 (B78): Work level or more AND a doctor or nurse
  const set = (patch) => setState(s => ({ ...s, ...patch }));
  const setDraft = (id, v) => setState(s => ({ ...s, drafts: { ...s.drafts, [id]: v } }));

  return (
    <div className="count">
      {result ? <div className="att att-ok" data-testid="count-result"><Icon name="check" width={16} stroke={2} /><span>{result}</span></div> : null}
      <div className="filters">
        <select aria-label="Place to count" value={loc ?? ""} onChange={e => set({ locationId: e.target.value })}>
          {locations.map(l => <option key={l.id} value={l.id}>{String(l.name)}</option>)}
        </select>
        <label className="findbox"><Icon name="search" width={15} stroke={2} /><input aria-label="Find in this list" placeholder="Find in this list…" value={state.q} onChange={e => set({ q: e.target.value })} /></label>
      </div>
      <section className="panel">
        <div className="panel-head"><div><h2>Count {String(locations.find(l => l.id === loc)?.name ?? "")}</h2>
          <p className="muted">{placeLines.length} lines · type what you find; leave a box empty if you didn't count that line</p></div></div>
        {!work ? <p className="lockm" data-testid="not-clinical">{can(me.level, "changeStock") ? stockWhy(me) : "View level can look but not count."}</p> : null}
        {shown.length === 0 ? <p className="empty">{placeLines.length ? `Nothing in this list matches “${state.q}”. Your typed counts are still kept.` : "No lines in this place yet."}</p> : (
          <table className="table counttable" data-testid="count-lines">
            <thead><tr><th>Item</th><th>Expected</th><th>Counted</th><th>Difference</th></tr></thead>
            <tbody>
              {shown.map(l => {
                const it = items.get(l.itemId);
                const v = state.drafts[l.id] ?? "";
                const has = String(v).trim() !== "";
                const why = has ? InventoryStore.countProblem(v) : null;
                const diff = has && !why ? (wholeNumber(v, { min: 0 }).n ?? 0) - Number(l.qty) : null;
                const cd = it?.controlled === true;
                const wait = !cd && frozen(l.itemId);
                const tg = countTag(l, placeLines, String(it?.name ?? ""), dateStyle);   // B395
                return (
                  <tr key={l.id} data-line={l.id}>
                    <td><b>{String(it?.name ?? "?")}</b>{it?.unit ? <span className="muted"> {String(it.unit)}</span> : null}{tg.tag ? <div className="muted lot">{tg.tag}</div> : null}</td>
                    <td data-label="Expected">{Number(l.qty)}</td>
                    <td>{cd ? (door && reg && reg.isDoctor(me.id) && typeof reg.countLine === "function"
                      ? <button type="button" className="btn small" data-testid="cd-count-btn" aria-label={`Count ${String(it?.name ?? "")}${tg.tag ? ` (${tg.tag})` : ""}`} onClick={() => setCdLine(l)}>Count… (a difference becomes a correction)</button>
                      : <span className="muted small" data-testid="cd-count">Controlled drug: a doctor counts it. A difference becomes a correction line in the register.</span>) : wait ? <span className="muted small" data-testid="count-frozen" title={String(wait)}>Waits for the Head Doctor: same name as a controlled drug. Counted once she decides.{has ? ` Your count (${String(v).trim()}) is kept until then.` : ""}</span> : <>
                      <input className={`cnt-in${has ? (why ? " bad" : " typed") : ""}`} aria-label={tg.label} aria-invalid={!!why}
                        inputMode="numeric" placeholder="—" value={v} disabled={!work} onChange={e => setDraft(l.id, e.target.value)} />
                      {why ? <div className="cnt-err" data-testid="count-error">{why}</div> : null}</>}</td>
                    <td data-testid="diff">{cd || wait ? null : diff === null ? <span className="muted">{has ? "" : "not counted"}</span> : diff === 0 ? <span className="muted">same</span> : <span className={diff > 0 ? "delta-p" : "delta-m"}>{diff > 0 ? "+" : ""}{diff}</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
      {cdLine ? <CountCd door={door} me={me} reg={reg} line={cdLine} close={() => setCdLine(null)} done={(t) => { setCdLine(null); toast(t, "success"); }} /> : null}
      {typed.length ? (
        <div className="savebar" data-testid="savebar">
          <b>{typed.length} {typed.length === 1 ? "count" : "counts"} typed, not saved yet</b>
          <span className="muted small">Search, switch place or come back: they stay.</span>
          <span className="spacer" />
          <button type="button" className="btn" onClick={() => set({ drafts: {} })}>Throw away</button>
          <button type="button" className="btn primary" onClick={save}><Icon name="check" width={14} stroke={2.2} />Save counts</button>
        </div>
      ) : null}
    </div>
  );
}

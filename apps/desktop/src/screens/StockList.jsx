import { useState } from "react";
import { listLines, readiness, readinessLine, stockStatus, placeStatus, linesCsv, csvFileName, can, mayChangeStock } from "@md/core";
import Dialog from "../components/Dialog.jsx";
import AdjustDialog from "../components/AdjustDialog.jsx";
import Icon from "../components/Icon.jsx";
import ExpiryBadge from "../components/ExpiryBadge.jsx";

// F7 — Store and bags (June J5): filters, sort, archived lines, CSV of what the table shows; a row opens its item.
// The Overview (F6) opens this screen with a filter already set.

const STOCK_WORDS = {
  out: () => ["b-danger", "Out of stock"],
  low: (store) => ["b-warning", store ? "Below reorder level" : "Below required"],
  none: (store) => ["b-muted nodot", store ? "No reorder level" : "No required amount"],
  ok: (store) => ["b-success", store ? "In stock" : "At or above required"],
};

export default function StockList({ inv, today, dateStyle, filter, setFilter, openItem, me, store, toast, openRegister, lossIds }) {
  const [adding, setAdding] = useState(false);
  const [adj, setAdj] = useState(null);          // F9: { lineId, kind }
  const work = mayChangeStock(me);   // A9 (B78)
  const { lines, archivedLines, items, locations, categories } = inv;
  const f = filter || {};
  const set = (k, v) => setFilter({ ...f, [k]: v || undefined });
  const loc = f.locationId ? locations.find(l => l.id === f.locationId) : null;
  const placeName = (id) => String(locations.find(x => x.id === id)?.name ?? inv.locs.get(id)?.name ?? "?");
  const isStore = (id) => (locations.find(l => l.id === id) ?? inv.locs.get(id))?.kind === "store";
  const itemOf = (id) => { const i = items.get(id); return i ? { name: String(i.name), categoryId: i.categoryId ?? null, unit: i.unit ?? "" } : undefined; };
  const archivedIds = new Set(archivedLines.map(l => l.id));
  // B386: a line's stock word is its item's in that place, over all its lines (a second lot restocked from the Store counts too)
  const ps = placeStatus(lines, isStore);
  const statusOf = (l) => ps.get(l.id) ?? stockStatus(l, { store: isStore(l.locationId) });
  const toCheck = lines.filter(l => l.toCheck).length;                        // B76: lines the trial loaded with a guess
  const shown = listLines(lines, archivedLines, f, today, itemOf).filter(l => !f.toCheck || l.toCheck);
  // Danny, 9 Dec 2026: a column that is "—" in every row gives its room to the names; judged over all lines, so filtering moves nothing (B421, B502)
  const noCat = lines.length > 0 && lines.every(l => !itemOf(l.itemId)?.categoryId), noReq = lines.length > 0 && lines.every(l => l.required === null || l.required === undefined);
  const r = loc ? readiness(lines.filter(l => l.locationId === loc.id), today) : null;
  const filtered = !!(f.locationId || f.categoryId || f.stock || f.expiry || f.toCheck);   // B69: the place is a filter too
  const usedCats = new Set([...lines, ...archivedLines].map(l => items.get(l.itemId)?.categoryId).filter(Boolean));
  const catList = categories.filter(c => usedCats.has(c.id) || c.id === f.categoryId);

  const exportCsv = () => {
    const text = linesCsv(shown, {
      item: itemOf, category: (id) => String(categories.find(c => c.id === id)?.name ?? inv.categoryName(id)), place: placeName,
      archived: (l) => archivedIds.has(l.id), stockWord: (l) => Number(l.qty) < 0 ? "Below zero: count it" : STOCK_WORDS[statusOf(l)](isStore(l.locationId))[1],
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
    a.download = csvFileName(loc ? String(loc.name) : "all-places", today);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  let verdict = null;
  if (loc && r) {
    const store = loc.kind === "store";
    const cls = r.verdict === "notReady" ? "att-danger" : r.verdict === "short" ? "att-warning" : r.verdict === "ready" ? "att-ok" : "att-info";
    const text = r.verdict === "ready" ? (store ? "everything at or above its reorder level" : "grab-ready: everything at or above its required amount and in date")
      : r.verdict === "empty" ? "no lines yet" : readinessLine(r, store);
    verdict = <div className={`att ${cls}`} data-testid="verdict-line"><Icon name={r.verdict === "ready" ? "check" : "alertT"} width={16} stroke={2} /><span><b>{String(loc.name)}</b>: {text}{r.verdict === "notSetUp" && !store ? ". It can't show “Ready” until every line has a required amount." : ""}</span></div>;
  }

  return (
    <div className="stocklist">
      {verdict}
      <div className="filters" data-testid="filter-bar">
        <select aria-label="Place" value={f.locationId ?? ""} onChange={e => set("locationId", e.target.value)}>
          <option value="">All places</option>
          {locations.map(l => <option key={l.id} value={l.id}>{String(l.name)}</option>)}
        </select>
        <select aria-label="Category" value={f.categoryId ?? ""} onChange={e => set("categoryId", e.target.value)}>
          <option value="">All categories</option>
          {catList.map(c => <option key={c.id} value={c.id}>{String(c.name)}</option>)}
        </select>
        <select aria-label="Stock level" value={f.stock ?? ""} onChange={e => set("stock", e.target.value)}>
          <option value="">Any stock level</option>
          <option value="below">Below zero</option>
          <option value="out">Out of stock</option>
          <option value="low">Below required / reorder level</option>
          <option value="ok">At or above</option>
          <option value="none">No required amount set</option>
        </select>
        <select aria-label="Expiry" value={f.expiry ?? ""} onChange={e => set("expiry", e.target.value)}>
          <option value="">Any expiry</option>
          <option value="expired">Expired</option>
          <option value="soon">Expiring soon</option>
          <option value="expiredOrSoon">Expired or soon</option>
          <option value="inDate">In date</option>
        </select>
        <select aria-label="Sort" value={f.sort ?? "name"} onChange={e => set("sort", e.target.value === "name" ? "" : e.target.value)}>
          <option value="name">Sort: Name A–Z</option>
          <option value="nameZ">Name Z–A</option>
          <option value="stock">Stock (worst first)</option>
          <option value="expiry">Expiry (soonest first)</option>
          <option value="qtyLow">Amount (lowest first)</option>
        </select>
        <label className="check inline small"><input type="checkbox" checked={!!f.archived} onChange={e => set("archived", e.target.checked)} /><span>Show removed</span></label>
        {toCheck || f.toCheck ? <label className="check inline small"><input type="checkbox" checked={!!f.toCheck} onChange={e => set("toCheck", e.target.checked)} /><span>Only lines to check ({toCheck})</span></label> : null}
        {filtered ? <button type="button" className="btn small" onClick={() => setFilter({ sort: f.sort, archived: f.archived })}>Clear filters</button> : null}
      </div>
      {/* Q93 = A (7 Dec 2026): no banner here; Home says it once (and the controlled-drug box says it where it applies) */}
      <section className="panel">
        <div className="panel-head">
          <div><h2>{loc ? String(loc.name) : "All places"}</h2><p className="muted" data-testid="count">{shown.length} {shown.length === 1 ? "line" : "lines"}</p></div>
          <div className="acts">
            {shown.length ? <button type="button" className="btn small" onClick={exportCsv}><Icon name="download" width={14} stroke={2} />Export CSV</button> : null}
            {work ? <button type="button" className="btn small primary" onClick={() => setAdding(true)}><Icon name="plus" width={14} stroke={2.2} />Add item</button> : null}
          </div>
        </div>
        {shown.length === 0 ? <p className="empty">No lines match these filters.</p> : (
          <div className="tscroll">   {/* B423: in a very narrow window the list scrolls sideways instead of chopping words */}
          <table className="table stock fixed" data-testid="lines">
            <thead><tr><th>Item</th><th className={"hide-sm c-cat gw-1" + (noCat ? " col-empty" : "")}>Category</th>{loc ? null : <th className="c-place gw-2">Place</th>}<th className="c-num">In stock</th><th className={"c-req gw-3" + (noReq ? " col-empty" : "")} title={loc ? undefined : "Required in a bag, reorder level in the Store"}>{loc ? (loc.kind === "store" ? "Reorder at" : "Required") : "Required"}</th><th className="c-stock">Stock</th><th className="c-date">Expiry</th>{work ? <th className="c-acts"><span className="sr">Restock or take out</span></th> : null}</tr></thead>
            <tbody>
              {shown.map(l => {
                const store = isStore(l.locationId);
                const [cls, word] = Number(l.qty) < 0 ? ["b-danger", "Below zero: count it"] : STOCK_WORDS[statusOf(l)](store);   // Q27 = A
                const it = items.get(l.itemId);
                const arch = archivedIds.has(l.id);
                return (
                  <tr key={l.id} data-line={l.id} className={`click${arch ? " archived" : ""}`} onClick={() => openItem(l.itemId)}>
                    <td><button type="button" className="rowlink" onClick={(e) => { e.stopPropagation(); openItem(l.itemId); }}>{String(it?.name ?? "?")}</button>
                      {arch ? <span className="badge b-muted nodot arch">Removed</span> : null}
                      {loc ? null : <div className="muted lot place-under" data-testid="place-under">{placeName(l.locationId)}</div>}{l.lot ? <div className="muted lot">Lot {String(l.lot)}</div> : null}
                      {l.toCheck ? <span className="badge b-warning nodot arch" title={String(l.toCheck)} data-testid="to-check">To check</span> : null}
                      {lossIds && lossIds.has(`line:${l.id}`) ? <span className="badge b-warning nodot arch" data-testid="loss-check">made after a right was lost: check</span> : null}</td>
                    <td className={"muted hide-sm gw-1" + (noCat ? " col-empty" : "")}>{it?.categoryId ? String(categories.find(c => c.id === it.categoryId)?.name ?? inv.categoryName(it.categoryId)) : "—"}</td>
                    {loc ? null : <td className="muted gw-2">{placeName(l.locationId)}</td>}
                    <td className="c-num"><b>{Number(l.qty)}</b><span className="muted u">{String(it?.unit ?? "")}</span></td>
                    <td className={"muted gw-3" + (noReq ? " col-empty" : "")} data-testid="required" data-label={store ? "Reorder at" : "Required"}>{l.required === null || l.required === undefined ? "—" : Number(l.required)}</td>
                    <td><span className={`badge ${cls}`} data-stock={Number(l.qty) < 0 ? "below" : statusOf(l)}>{word}</span></td>
                    <td><ExpiryBadge expiry={l.expiry} bad={l.expiryBad} today={today} dateStyle={dateStyle} /></td>
                    {work ? <td className="acts-cell" onClick={e => e.stopPropagation()}>{arch ? null : <>
                      <button type="button" className="iconbtn" aria-label={`Restock ${String(it?.name ?? "")} in ${placeName(l.locationId)}`} title="Restock (+)" onClick={() => setAdj({ lineId: l.id, kind: "restock" })}><Icon name="plus" width={15} stroke={2.2} /></button>
                      <button type="button" className="iconbtn" aria-label={`Take out ${String(it?.name ?? "")} in ${placeName(l.locationId)}`} disabled={Number(l.qty) <= 0} title={Number(l.qty) <= 0 ? "Nothing in stock to take out" : "Take out (−)"} onClick={() => setAdj({ lineId: l.id, kind: "dispense" })}><Icon name="minus" width={15} stroke={2.2} /></button></>}</td> : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        )}
      </section>
      {adj ? <AdjustDialog line={inv.lines.find(x => x.id === adj.lineId)} item={items.get(inv.lines.find(x => x.id === adj.lineId)?.itemId)} placeName={placeName} kind={adj.kind} store={store} me={me}
        close={() => setAdj(null)} done={(t) => { setAdj(null); toast(t, "success"); }} openRegister={openRegister} /> : null}
      {adding ? <AddItem inv={inv} at={f.locationId} close={() => setAdding(false)} go={async (p) => { const id = await store.addItem(me, p); setAdding(false); toast("Item added. Set its required amount with Edit.", "success"); openItem(id); }} /> : null}
    </div>
  );
}

// F8.4: a new item with its first place. A duplicate name is refused (in the store, any capitals, archived items too).
export function AddItem({ inv, at, close, go }) {
  const [v, setV] = useState({ name: "", categoryId: "", unit: "", locationId: at || inv.locations[0]?.id || "", qty: "0" });
  const [why, setWhy] = useState("");
  const set = (k) => (e) => setV(x => ({ ...x, [k]: e.target.value }));
  const save = async () => { setWhy(""); try { await go(v); } catch (e) { setWhy(String(e.message || e)); } };
  return (
    <Dialog title="Add item" onClose={close} testid="add-item" footer={<>
      <button type="button" className="btn" onClick={close}>Cancel</button>
      <button type="button" className="btn primary" onClick={save}>Add item</button></>}>
      <div className="form-grid">
        <label className="field wide"><span>Name</span><input aria-label="Name" value={v.name} onChange={set("name")} placeholder="e.g. Burn dressing 10×10 cm" /></label>
        <label className="field"><span>Category</span><select aria-label="Category of the new item" value={v.categoryId} onChange={set("categoryId")}><option value="">No category</option>{inv.categories.map(c => <option key={c.id} value={c.id}>{String(c.name)}</option>)}</select></label>
        <label className="field"><span>Counted in</span><input aria-label="Counted in" value={v.unit} onChange={set("unit")} placeholder="pack, tab, box…" /></label>
        <label className="field"><span>First place</span><select aria-label="First place" value={v.locationId} onChange={set("locationId")}>{inv.locations.map(l => <option key={l.id} value={l.id}>{String(l.name)}</option>)}</select></label>
        <label className="field"><span>In stock</span><input aria-label="In stock" inputMode="numeric" value={v.qty} onChange={set("qty")} /></label>
      </div>
      {why ? <div className="form-err" role="alert" data-testid="refusal">{why}</div> : null}
    </Dialog>
  );
}

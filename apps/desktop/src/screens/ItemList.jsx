import { useState } from "react";
import { itemRows, filterItems, itemsCsv, ITEM_STATUS_WORD, can, mayChangeStock, csvFileName, shownNumbers } from "@md/core";
import Icon from "../components/Icon.jsx";
import ExpiryBadge from "../components/ExpiryBadge.jsx";
import { DeleteMany } from "../components/DeleteItems.jsx";
import { AddItem } from "./StockList.jsx";

// B74 (A5, Q41 = A) — the Item list (F22): one row per item, its stock added up over every place.
// Store and bags shows the lines (one per item, place and lot); this shows the catalogue EDP will share (same item numbers).
// A row opens the item page; Back comes back here with the search kept.

const STATUS_BADGE = { below: "b-danger", out: "b-danger", expired: "b-danger", partExpired: "b-warning", low: "b-warning", none: "b-muted nodot", ok: "b-success" };

export default function ItemList({ inv, door, me, today, dateStyle, openItem, store, toast, tick, filter, setFilter }) {
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState(null);   // B506: the ticked items waiting for the confirm
  const [picked, setPicked] = useState(() => new Set());   // B415 (Q82 = A): items ticked for "Put in category"
  const [toCat, setToCat] = useState("");
  const [bulkWhy, setBulkWhy] = useState("");
  void tick;
  const work = mayChangeStock(me);   // A9 (B78)
  const f = filter || {};
  const set = (k, v) => setFilter({ ...f, [k]: v || undefined });
  const isStore = (id) => inv.locs.get(id)?.kind === "store";
  const rows = itemRows(door.records("item"), inv.lines, isStore, today);
  const nos = shownNumbers(door.records("item"), "itemNo");   // B221: a number two computers gave twice shows as I-0004 and I-0004-2
  const shown = filterItems(rows, f);
  const catName = (id) => String(inv.categories.find(c => c.id === id)?.name ?? inv.categoryName(id));
  const usedCats = new Set(rows.map(r => r.categoryId).filter(Boolean));
  const cats = inv.categories.filter(c => usedCats.has(c.id) || c.id === f.categoryId);
  // B112 / B147: a category that was archived still shows by name, and can be picked, while items use it (or it is chosen)
  for (const id of new Set([...usedCats, ...(f.categoryId ? [f.categoryId] : [])])) if (!cats.some(c => c.id === id)) cats.push({ id, name: `${inv.categoryName(id) || "a category"} (archived)` });
  cats.sort((a, b) => String(a.name).localeCompare(String(b.name)));
  const active = rows.filter(r => !r.archived).length;
  const outOf = f.archived ? rows.length : active;                          // B112: “11 of 9” never again

  // B415: only items still shown count as ticked (a filter or an archive hides the others)
  const noCat = rows.length > 0 && rows.every(r => !r.categoryId);   // Danny, 9 Dec 2026: an all-"—" column gives its room to the names
  const tickedIds = shown.filter(r => picked.has(r.id) && !r.archived).map(r => r.id);
  const pickable = shown.filter(r => !r.archived);
  const allTicked = pickable.length > 0 && pickable.every(r => picked.has(r.id));
  const toggle = (id) => setPicked(p => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const putInCategory = async () => {
    setBulkWhy("");
    try {
      const cat = toCat === "none" ? null : toCat;
      const r = await store.setCategory(me, tickedIds, cat);
      const where = cat ? `“${catName(cat)}”` : "no category";
      const cdWords = r.controlled ? ` ${r.controlled} controlled ${r.controlled === 1 ? "drug was" : "drugs were"} left out: a doctor changes ${r.controlled === 1 ? "it" : "them"} on the item's page.` : "";
      toast(`${r.changed} ${r.changed === 1 ? "item" : "items"} put in ${where}.${cdWords}`, "success");
      setPicked(new Set()); setToCat("");
    } catch (e) { setBulkWhy(String(e.message || e)); }
  };

  const exportCsv = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([itemsCsv(shown, catName)], { type: "text/csv;charset=utf-8" }));
    a.download = csvFileName("item-list", today);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  return (
    <div className="itemlist" data-testid="item-list">
      <div className="filters" data-testid="item-filters">
        {/* B441 (Q97 = A): the search box is the one in the top bar */}
        <select aria-label="Category" value={f.categoryId ?? ""} onChange={e => set("categoryId", e.target.value)}>
          <option value="">All categories</option>
          {cats.map(c => <option key={c.id} value={c.id}>{String(c.name)}</option>)}
        </select>
        <label className="check inline small"><input type="checkbox" checked={!!f.archived} onChange={e => set("archived", e.target.checked)} /><span>Show deleted</span></label>
        {f.q || f.categoryId ? <button type="button" className="btn small" onClick={() => setFilter({ archived: f.archived })}>Clear filters</button> : null}
      </div>
      {/* Q93 = A (7 Dec 2026): no banner here; Home says it once (and the controlled-drug box says it where it applies) */}
      <section className="panel">
        <div className="panel-head">
          <div><h2>All items</h2><p className="muted" data-testid="count">{shown.length} of {outOf} {outOf === 1 ? "item" : "items"}{f.archived ? " (deleted ones too)" : ""} · totals over the Store and every bag</p></div>
          <div className="acts">
            {shown.length ? <button type="button" className="btn small" onClick={exportCsv}><Icon name="download" width={14} stroke={2} />Export CSV</button> : null}
            {work ? <button type="button" className="btn small primary" onClick={() => setAdding(true)}><Icon name="plus" width={14} stroke={2.2} />Add item</button> : null}
          </div>
        </div>
        {work && tickedIds.length ? (
          <div className="bulkbar" data-testid="bulk-category">
            <b>{tickedIds.length} ticked</b>
            <select aria-label="Put ticked items in category" value={toCat} onChange={e => setToCat(e.target.value)}>
              <option value="">Pick a category…</option>
              {inv.categories.map(c => <option key={c.id} value={c.id}>{String(c.name)}</option>)}
              <option value="none">No category</option>
            </select>
            <button type="button" className="btn small primary" disabled={!toCat} onClick={putInCategory}>Put {tickedIds.length} in category</button>
            <button type="button" className="btn small" onClick={() => { setPicked(new Set()); setBulkWhy(""); }}>Untick all</button>
            <button type="button" className="btn small danger" onClick={() => setDeleting(tickedIds)}>Delete {tickedIds.length} {tickedIds.length === 1 ? "item" : "items"}</button>
            {bulkWhy ? <span className="form-err" role="alert">{bulkWhy}</span> : null}
          </div>) : null}
        {shown.length === 0 ? <p className="empty">{rows.length ? "No items match." : "No items yet."}</p> : (
          <div className="tscroll">   {/* B423: in a very narrow window the list scrolls sideways instead of chopping words */}
          <table className="table stock fixed" data-testid="items">
            <thead><tr><th className={work ? "c-no c-no-tick" : "c-no"}>{work ? <input type="checkbox" className="tickbox" aria-label="Tick all shown items" checked={allTicked} onChange={() => setPicked(allTicked ? new Set() : new Set(pickable.map(r => r.id)))} /> : null}No.</th><th>Item</th><th className={"hide-sm c-cat gw-1" + (noCat ? " col-empty" : "")}>Category</th><th className="c-num">Total</th><th className="hide-sm c-places gw-2 c-right">Places</th><th className="c-date">Next expiry</th><th className="c-stock">Stock</th></tr></thead>
            <tbody>
              {shown.map(r => (
                <tr key={r.id} data-item={r.id} className={`click${r.archived ? " archived" : ""}`} onClick={() => openItem(r.id)}>
                  <td className="muted">{work && !r.archived ? <input type="checkbox" className="tickbox" aria-label={`Tick ${r.name}`} checked={picked.has(r.id)} onClick={e => e.stopPropagation()} onChange={() => toggle(r.id)} /> : null}{nos.get(r.id) || r.itemNo || "—"}</td>
                  <td><button type="button" className="rowlink" onClick={(e) => { e.stopPropagation(); openItem(r.id); }}>{r.name}</button>
                    {r.controlled || r.archived ? <div className="namemarks">{r.controlled ? <span className="badge b-danger nodot" title="Controlled drug">CD</span> : null}
                    {r.archived ? <span className="badge b-muted nodot">Deleted</span> : null}</div> : null}</td>
                  <td className={"muted hide-sm gw-1" + (noCat ? " col-empty" : "")}>{r.categoryId ? catName(r.categoryId) : "—"}</td>
                  <td className="c-num" data-testid="total">{r.archived ? <span className="muted">—</span> : <><b>{r.total}</b><span className="muted u">{r.unit}</span></>}</td>
                  <td className="muted hide-sm gw-2 c-right" data-testid="places">{r.archived ? "—" : r.places}</td>
                  <td>{r.nextExpiry ? <ExpiryBadge expiry={r.nextExpiry} today={today} dateStyle={dateStyle} /> : <span className="muted">—</span>}</td>
                  <td>{r.archived ? <span className="muted">—</span> : <span className={`badge ${STATUS_BADGE[r.status]}`} data-stock={r.status}>{ITEM_STATUS_WORD[r.status]}</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        )}
      </section>
      {deleting ? <DeleteMany ids={deleting} me={me} door={door} store={store} close={() => setDeleting(null)} done={(t) => { setDeleting(null); setPicked(new Set()); toast(t, "success"); }} /> : null}
      {adding ? <AddItem inv={inv} close={() => setAdding(false)} go={async (p) => { const id = await store.addItem(me, p); setAdding(false); toast("Item added. Set its required amount with Edit.", "success"); openItem(id); }} /> : null}
    </div>
  );
}

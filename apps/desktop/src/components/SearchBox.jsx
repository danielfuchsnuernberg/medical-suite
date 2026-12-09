import { useMemo, useRef, useState, useEffect } from "react";
import { search } from "@md/core";
import Icon from "./Icon.jsx";
import ExpiryBadge from "./ExpiryBadge.jsx";

// Search across staff and stock (F1.4). Everything typed is shown as plain text: React writes it as text,
// never as markup (B4).
// B441 (Q97 = A, 8 Dec 2026): on a list screen (Item list, Count a bag) this is that list's one search box: `list` gives its words,
// label and placeholder, typing filters the list, and there is no drop-down. Elsewhere it finds staff and stock as before.
// Q98 = A: App gives it a new key on every screen change, so words typed here never follow you to the next screen.
export default function SearchBox({ source, today, dateStyle, onOpen, list = null, findFiles = null }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const r = useMemo(() => search(source, q), [source, q]);
  const files = findFiles && q.trim() ? findFiles(q) : [];   // MD5 (F20.4)
  useEffect(() => {
    const close = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  const pick = (kind, item) => { setOpen(false); setQ(""); onOpen(kind, item); };
  if (list) return (
    <div className="search" role="search" data-testid="search-list" ref={box}>
      <Icon name="search" stroke={2} />
      <input aria-label={list.label} placeholder={list.placeholder} title={list.title} value={list.value}
        onChange={(e) => { list.onChange(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => { if (e.key === "Escape") { setOpen(false); e.currentTarget.blur(); } if (e.key === "Enter" && list.onKeep) { list.onKeep(list.value); setOpen(false); } }} />
      {open && !list.value && list.recents && list.recents.length ? (
        <div className="results" role="listbox" aria-label="Recent searches" data-testid="recent-searches">
          <div className="grp">Recent searches</div>
          {list.recents.map(x => <button type="button" className="r" key={x} onClick={() => { list.onChange(x); setOpen(false); }}><Icon name="clock" /><span className="t">{x}</span></button>)}
        </div>
      ) : null}
    </div>
  );
  return (
    <div className="search" role="search" ref={box}>
      <Icon name="search" stroke={2} />
      <input aria-label="Search staff and inventory" placeholder={findFiles ? "Search staff, stock, files…" : "Search staff & inventory…"} value={q}
        onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)}
        onKeyDown={(e) => { if (e.key === "Escape") { setOpen(false); e.currentTarget.blur(); } }} />
      {open && q.trim() ? (
        <div className="results" role="listbox" aria-label="Search results">
          <div className="grp">You searched for: <span className="echo" data-testid="echo">{q}</span></div>
          {!r.people.length && !r.stock.length && !files.length ? <div className="none">Nothing found for “{q}”.</div> : null}
          {r.people.length ? <div className="grp">Staff</div> : null}
          {r.people.map(p => (
            <button type="button" className="r" key={p.id} onClick={() => pick("person", p)}>
              <Icon name="users" /><span className="t">{p.name}<small>{p.job}</small></span>
            </button>
          ))}
          {r.stock.length ? <div className="grp">Inventory</div> : null}
          {r.stock.map(s => (
            <button type="button" className="r" key={s.id} onClick={() => pick("stock", s)}>
              <Icon name="box" /><span className="t">{s.item}<small>{s.location} · {s.qty}{s.unit ? ` ${s.unit}` : ""}</small></span>
              <ExpiryBadge expiry={s.expiry} today={today} dateStyle={dateStyle} />
            </button>
          ))}
          {files.length ? <div className="grp">Library</div> : null}
          {files.map(x => (
            <button type="button" className="r" key={x.id} onClick={() => pick("file", x)}>
              <Icon name="file" /><span className="t">{x.name}<small>{x.sub}</small></span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

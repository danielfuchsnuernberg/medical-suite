// F20.1 Tiles view: size slider 120–240 px; names wrap and are never cut.
import { isCheckDue } from "@md/core";
import KindIcon from "./KindIcon.jsx";
import { hereWords } from "../../state/useLibrary.js";

export default function TilesView({ folders, rows, size, sel, onSelect, onOpenFolder, status, kept, stars, today }) {
  return (
    <div className="lib-tiles" data-testid="lib-tiles" style={{ "--tile": `${size}px` }}>
      {folders.map(f => (
        <button type="button" key={f.id} className="tile" data-testid="lib-folder-row" onClick={() => onOpenFolder(f.id)}>
          <KindIcon folder /><span className="tname">{f.name}</span><span className="tsub">Folder</span>
        </button>
      ))}
      {rows.map(r => (
        <button type="button" key={r.item.id} className={`tile${sel === r.item.id ? " on" : ""}`} data-testid="lib-row" aria-pressed={sel === r.item.id} onClick={() => onSelect(r.item.id)}>
          <KindIcon kind={r.kind} />
          <span className="tname">{stars.has(r.item.id) ? "★ " : ""}{r.item.name}</span>
          {isCheckDue(r.item, today) ? <span className="badge b-warning nodot">Check due</span> : null}
          <span className="tsub">{r.edition && r.edition.n > 1 ? `Ed. ${r.edition.n} · ` : ""}{hereWords(r, status, kept)}</span>
        </button>
      ))}
    </div>
  );
}

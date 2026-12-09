// F20.1 Columns view: one 220 px column per folder level, like Finder.
import { childFolders, folderPath, fileHome, sortRows, isCheckDue } from "@md/core";
import KindIcon from "./KindIcon.jsx";
import { hereWords } from "../../state/useLibrary.js";

export default function ColumnsView({ folders, rows, folderId, sel, onSelect, onOpenFolder, status, kept, stars, today }) {
  const path = folderPath(folders, folderId);
  const levels = ["", ...path.map(f => f.id)];
  return (
    <div className="lib-columns" data-testid="lib-columns">
      {levels.map((id, i) => {
        const subs = childFolders(folders, id);
        const files = sortRows(rows.filter(r => r.item.state === "Active" && fileHome(folders, r.item) === id), "name", 1);
        return (
          <ul className="lib-col" key={id || "top"} aria-label={id ? path[i - 1].name : "Library"}>
            {subs.map(f => (
              <li key={f.id}><button type="button" className={levels[i + 1] === f.id ? "on" : ""} onClick={() => onOpenFolder(f.id)}>
                <KindIcon folder /><span className="cname">{f.name}</span><span aria-hidden="true">›</span></button></li>
            ))}
            {files.map(r => (
              <li key={r.item.id}><button type="button" data-testid="lib-row" className={sel === r.item.id ? "on" : ""} onClick={() => onSelect(r.item.id, id)}>
                <KindIcon kind={r.kind} /><span className="cname">{r.item.name}
                  <span className="csub">{stars.has(r.item.id) ? "★ " : ""}{isCheckDue(r.item, today) ? "Check due · " : ""}{hereWords(r, status, kept)}</span></span></button></li>
            ))}
            {!subs.length && !files.length ? <li className="cempty">Empty</li> : null}
          </ul>
        );
      })}
    </div>
  );
}

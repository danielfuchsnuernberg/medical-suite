// F20.1 List view: name left, size right; sorting by a click on a heading (a second click reverses). When the list runs
// short of room, Kind goes first, then Size (container query in app.css). Also draws search results (with the found line).
import { formatCalendarDate, todayIn, sizeWords, isCheckDue } from "@md/core";
import KindIcon from "./KindIcon.jsx";
import { hereWords } from "../../state/useLibrary.js";

export function Marks({ item, edition, extra, today, starred }) {
  return (
    <>
      {starred ? <span className="star-on" title="Starred by you" aria-label="Starred">★</span> : null}
      {edition && edition.n > 1 ? <span className="badge b-muted nodot">Ed. {edition.n} · latest</span> : null}
      {isCheckDue(item, today) ? <span className="badge b-warning nodot">Check due</span> : null}
      {extra && extra.pdfHash ? <span className="badge b-muted nodot hide-narrow">+ PDF copy</span> : null}
    </>
  );
}
const HEAD = [["name", "Name"], ["kind", "Kind"], ["date", "Added"], ["size", "Size"]];

export default function ListView({ folders, rows, hits, folderName, sel, onSelect, onOpenFolder, sort, onSort, status, kept, extraOf, stars, today, timeZone, dateStyle }) {
  const date = (at) => formatCalendarDate(todayIn(timeZone, at), dateStyle);
  const list = hits ? hits.map(h => h.row) : rows;
  const snippet = new Map((hits ?? []).map(h => [h.row.item.id, h.snippet]));
  return (
    <div className="lib-list" data-testid="lib-list">
      <table className="table lib-table">
        <thead>
          <tr>
            {HEAD.map(([k, label]) => (
              <th key={k} className={`c-${k}`} aria-sort={sort.key === k ? (sort.dir === 1 ? "ascending" : "descending") : undefined}>
                {hits ? label : <button type="button" className="sortbtn" onClick={() => onSort(k)}>{label}{sort.key === k ? (sort.dir === 1 ? " ↑" : " ↓") : ""}</button>}
              </th>
            ))}
            <th className="c-here">On this computer</th>
          </tr>
        </thead>
        <tbody>
          {folders.map(f => (
            <tr key={f.id} className="click" data-testid="lib-folder-row" onClick={() => onOpenFolder(f.id)}>
              <td className="c-name"><div className="fname"><KindIcon folder /><button type="button" className="rowlink">{f.name}</button></div></td>
              <td className="c-kind">Folder</td><td className="c-date">{date(f.createdAt)}</td><td className="c-size">—</td><td className="c-here" />
            </tr>
          ))}
          {list.map(r => {
            const found = snippet.get(r.item.id);
            return (
              <tr key={r.item.id} className={`click${sel === r.item.id ? " sel" : ""}`} data-testid="lib-row" onClick={() => onSelect(r.item.id)}>
                <td className="c-name">
                  <div className="fname"><KindIcon kind={r.kind} /><div className="fwords">
                    <button type="button" className="rowlink" aria-pressed={sel === r.item.id}>{r.item.name}</button>
                    <span className="marks"><Marks item={r.item} edition={r.edition} extra={r.edition ? extraOf(r.edition.id) : null} today={today} starred={stars.has(r.item.id)} /></span>
                    {hits ? <span className="found" data-testid="lib-found">{folderName(r.item.folderId)}{found ? <> · {found.before}<mark>{found.match}</mark>{found.after}</> : null}</span> : null}
                  </div></div>
                </td>
                <td className="c-kind">{r.kind}</td>
                <td className="c-date">{date(r.at)}</td>
                <td className="c-size">{sizeWords(r.size)}</td>
                <td className="c-here" data-testid="lib-here">{hereWords(r, status, kept)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

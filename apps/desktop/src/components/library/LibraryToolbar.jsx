// F20.1: the path (it goes back up), the three views, the tile size, and the add buttons. At about 900 px and on iPad:
// one "View" menu, the path starts with "…", and there is no Columns view.
import { whyNotAdd } from "@md/core";

export default function LibraryToolbar({ path, onOpenFolder, narrow, view, onView, tile, onTile, me, onAddFiles, onNewFolder, onAddLink, folderActions, searching, scope, onScope, inFolder }) {
  const why = whyNotAdd(me);
  const crumbs = [{ id: "", name: "Library" }, ...path];
  const shown = narrow && crumbs.length > 1 ? crumbs.slice(-1) : crumbs;
  return (
    <div className="lib-toolbar" data-testid="lib-toolbar">
      <nav className="lib-path" aria-label="Folder path" data-testid="lib-path">
        {narrow && crumbs.length > 1 ? <><button type="button" className="crumbbtn" onClick={() => onOpenFolder(crumbs[crumbs.length - 2].id)} aria-label="Up one folder" title="Up one folder">…</button><span aria-hidden="true">›</span></> : null}
        {(crumbs.length > 1 ? shown : []).map((c, i) => (
          <span key={c.id || "top"} className="crumbpart">
            {i ? <span aria-hidden="true">›</span> : null}
            {i === shown.length - 1 ? <b>{c.name}</b> : <button type="button" className="crumbbtn" onClick={() => onOpenFolder(c.id)}>{c.name}</button>}
          </span>
        ))}
        {folderActions}
      </nav>
      <div className="lib-tools">
        {searching ? (
          <div className="seg" role="group" aria-label="Where to search">
            <button type="button" aria-pressed={scope !== "folder"} onClick={() => onScope("all")}>Whole Library</button>
            <button type="button" aria-pressed={scope === "folder"} disabled={!inFolder} onClick={() => onScope("folder")}>This folder</button>
          </div>
        ) : narrow ? (
          <label className="lib-viewmenu">View <select aria-label="View" value={view === "columns" ? "list" : view} onChange={(e) => onView(e.target.value)}><option value="list">List</option><option value="tiles">Tiles</option></select></label>
        ) : (
          <div className="seg" role="group" aria-label="View">
            {[["list", "List"], ["columns", "Columns"], ["tiles", "Tiles"]].map(([id, label]) => <button key={id} type="button" aria-pressed={view === id} onClick={() => onView(id)}>{label}</button>)}
          </div>
        )}
        {view === "tiles" && !searching ? <label className="lib-size">Size <input type="range" min="120" max="240" step="8" value={tile} onChange={(e) => onTile(Number(e.target.value))} aria-label="Tile size" /></label> : null}
        <span className="lib-adds">
          {why ? <span className="lib-why" data-testid="lib-why-add">{why}</span> : null}
          <button type="button" className="btn small" disabled={!!why} onClick={onNewFolder}>New folder</button>
          <button type="button" className="btn small" disabled={!!why} onClick={onAddLink}>Add link</button>
          <button type="button" className="btn small primary" disabled={!!why} onClick={onAddFiles}>Add files</button>
        </span>
      </div>
    </div>
  );
}

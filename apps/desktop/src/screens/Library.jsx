// MD5 Medical Library (F20): the screen. Folders on the left of the path, three views, a pane beside, search from the
// one box at the top (filter.q), and the lists "Check due" and "Archived".
import { useEffect, useMemo, useState } from "react";
import { childFolders, folderPath, folderLabel, sortRows, searchLibrary, dueItems, mayAdd, mayChange, mayManageLibrary } from "@md/core";
import LibraryToolbar from "../components/library/LibraryToolbar.jsx";
import ListView from "../components/library/ListView.jsx";
import ColumnsView from "../components/library/ColumnsView.jsx";
import TilesView from "../components/library/TilesView.jsx";
import FilePane from "../components/library/FilePane.jsx";
import AddDialog, { LinkDialog, FolderDialog, MoveDialog } from "../components/library/AddDialog.jsx";
import EditionDialog from "../components/library/EditionDialog.jsx";
import CheckByDialog from "../components/library/CheckByDialog.jsx";
import ArchiveDialog from "../components/library/ArchiveDialog.jsx";

const NARROW = 1000;
const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* the choice is kept until the program closes */ } };
export const recentSearches = (personId) => { const l = read(`md-lib-recent:${personId}`, []); return Array.isArray(l) ? l.filter(x => typeof x === "string") : []; };
export function keepRecent(personId, q) {
  const v = String(q ?? "").trim();
  if (v.length < 2) return;
  write(`md-lib-recent:${personId}`, [v, ...recentSearches(personId).filter(x => x.toLowerCase() !== v.toLowerCase())].slice(0, 6));
}

export default function Library({ store, model, door, me, filter, setFilter, today, timeZone, dateStyle, toast }) {
  const f = filter ?? {};
  const [prefs, setPrefs] = useState(() => ({ view: "list", tile: 160, ...read("md-lib-view", {}) }));
  const [sort, setSort] = useState({ key: "name", dir: 1 });
  const [dialog, setDialog] = useState(null);
  const [narrow, setNarrow] = useState(() => window.innerWidth < NARROW);
  const [drag, setDrag] = useState(false);
  useEffect(() => { const on = () => setNarrow(window.innerWidth < NARROW); window.addEventListener("resize", on); return () => window.removeEventListener("resize", on); }, []);
  const pref = (p) => setPrefs(old => { const n = { ...old, ...p }; write("md-lib-view", n); return n; });
  const set = (p) => setFilter(old => ({ ...(old || {}), ...p }));

  const folderId = model.folders.some(x => x.id === f.folderId && x.state === "Active") ? f.folderId : "";
  const q = f.q ?? "";
  const list = f.list === "archived" && !mayManageLibrary(me) ? "" : f.list ?? "";
  const selected = f.sel ? model.items.find(i => i.id === f.sel) : null;
  const view = narrow && prefs.view === "columns" ? "list" : prefs.view;
  const activeRows = useMemo(() => model.rows.filter(r => r.item.state === "Active"), [model.rows]);
  // a file whose folder was removed meanwhile (on another computer) shows at the top, never nowhere
  const homeOf = (r) => model.folders.some(x => x.id === r.item.folderId && x.state === "Active") ? r.item.folderId : "";
  const here = sortRows(activeRows.filter(r => homeOf(r) === folderId), sort.key, sort.dir);
  const subs = childFolders(model.folders, folderId);
  const stars = new Set(store.stars(me.id));
  const path = folderPath(model.folders, folderId);

  const scope = f.scope === "folder" && folderId ? "folder" : "all";
  const hits = q.trim() ? searchLibrary(
    activeRows.filter(r => scope === "all" || folderPath(model.folders, homeOf(r)).some(x => x.id === folderId)).map(r => ({ row: r, text: r.edition ? model.textOf(r.edition.id) : "" })),
    q, { today, timeZone, dateStyle }) : null;

  const open = (id) => set({ folderId: id, sel: undefined, list: undefined });
  const select = (id, inFolder) => { if (q.trim()) keepRecent(me.id, q); set(inFolder === undefined ? { sel: id } : { sel: id, folderId: inFolder }); };
  const folder = path[path.length - 1];
  const folderEmpty = !!folder && !subs.length && !here.length;
  const taken = new Set(here.map(r => r.item.name.toLowerCase()));
  const canAdd = mayAdd(me);
  const adder = (item) => String(door.get("person", item.createdBy)?.name ?? "someone");
  const common = { status: model.status, kept: model.kept, stars, today };
  const listProps = { ...common, sel: f.sel, onSelect: select, onOpenFolder: open, sort, onSort: (key) => setSort(s => ({ key, dir: s.key === key ? -s.dir : 1 })), extraOf: (id) => ({ pdfHash: model.extras.find(x => x.editionId === id && x.pdfHash)?.pdfHash }), timeZone, dateStyle, folderName: (id) => folderLabel(model.folders, String(id ?? "")) };

  let body;
  if (list) {
    const rows = list === "archived" ? sortRows(model.rows.filter(r => r.item.state !== "Active"), "name", 1)
      : sortRows(activeRows.filter(r => dueItems([r.item], today).length), "name", 1);
    body = (
      <>
        <div className="lib-listhead"><h2>{list === "archived" ? "Archived files" : "Files due for a check"}</h2><button type="button" className="btn small" onClick={() => set({ list: undefined, sel: undefined })}>Back to the folders</button></div>
        {rows.length ? <ListView {...listProps} folders={[]} rows={rows} /> : <p className="empty">{list === "archived" ? "Nothing is archived." : "No file is due for a check."}</p>}
      </>
    );
  } else if (hits) {
    body = hits.length ? <ListView {...listProps} folders={[]} rows={[]} hits={hits} /> : (
      <div className="empty" data-testid="lib-nothing">
        <p>Nothing found for “{q}”{scope === "folder" ? ` in ${folder.name}` : ""}.</p>
        {scope === "folder" ? <button type="button" className="btn small" onClick={() => set({ scope: "all" })}>Search the whole Library</button> : null}
      </div>
    );
  } else if (!subs.length && !here.length && view !== "columns") {
    body = (
      <div className="empty" data-testid="lib-empty">
        <p>{folderId ? "This folder is empty." : "The Library is empty."}</p>
        {canAdd ? <div className="pane-acts"><button type="button" className="btn small" onClick={() => setDialog({ kind: "add" })}>Add files</button><button type="button" className="btn small" onClick={() => setDialog({ kind: "folder" })}>New folder</button></div> : null}
      </div>
    );
  } else if (view === "columns") body = <ColumnsView {...common} folders={model.folders} rows={activeRows} folderId={folderId} sel={f.sel} onSelect={select} onOpenFolder={open} />;
  else if (view === "tiles") body = <TilesView {...common} folders={subs} rows={here} size={prefs.tile} sel={f.sel} onSelect={select} onOpenFolder={open} />;
  else body = <ListView {...listProps} folders={subs} rows={here} />;

  const close = () => setDialog(null);
  const dragged = (e) => [...(e.dataTransfer?.types ?? [])].includes("Files");
  return (
    <div className={`library${selected ? " with-pane" : ""}${drag ? " dragging" : ""}`} data-testid="library"
      onDragOver={(e) => { if (!dragged(e) || dialog) return; e.preventDefault(); if (canAdd && !drag) setDrag(true); }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDrag(false); }}
      onDrop={(e) => { if (!dragged(e) || dialog) return; e.preventDefault(); setDrag(false); if (canAdd) setDialog({ kind: "add", files: Array.from(e.dataTransfer.files) }); else toast("You can't add files: medics at Work or Manage level do.", "danger"); }}>
      <LibraryToolbar path={path} onOpenFolder={open} narrow={narrow} view={view} onView={(v) => pref({ view: v })} tile={prefs.tile} onTile={(tile) => pref({ tile })} me={me}
        onAddFiles={() => setDialog({ kind: "add" })} onNewFolder={() => setDialog({ kind: "folder" })} onAddLink={() => setDialog({ kind: "link" })}
        searching={!!hits} scope={scope} onScope={(s) => set({ scope: s })} inFolder={!!folderId}
        folderActions={folder && mayChange(me, folder) && !hits && !list ? <button type="button" className="btn small" onClick={() => setDialog({ kind: "folderEdit", folder })}>Edit folder</button> : null} />
      <div className="lib-body">
        <section className="panel lib-main">{body}</section>
        {selected ? <FilePane item={selected} model={model} me={me} door={door} store={store} timeZone={timeZone} dateStyle={dateStyle} today={today}
          starred={stars.has(selected.id)} onClose={() => set({ sel: undefined })} onDialog={setDialog} toast={toast} /> : null}
      </div>
      {dialog?.kind === "add" ? <AddDialog store={store} me={me} today={today} folderId={folderId} folderName={folder?.name ?? "the Library"} initial={dialog.files} taken={taken} onClose={close} toast={toast} onAdded={(id) => { if (id) set({ sel: id, q: undefined, list: undefined }); }} /> : null}
      {dialog?.kind === "link" ? <LinkDialog store={store} me={me} today={today} folderId={folderId} onClose={close} onAdded={(id) => set({ sel: id, q: undefined, list: undefined })} /> : null}
      {dialog?.kind === "folder" ? <FolderDialog store={store} me={me} parentId={folderId} onClose={close} onDone={(r) => { if (r.id) open(r.id); }} /> : null}
      {dialog?.kind === "folderEdit" ? <FolderDialog store={store} me={me} folder={dialog.folder} empty={folderEmpty} onClose={close} onDone={(r) => { if (r.removed) open(String(dialog.folder.parentId ?? "")); }} /> : null}
      {dialog?.kind === "move" ? <MoveDialog store={store} me={me} item={dialog.item} folders={model.folders} onClose={close} onDone={(to) => set({ folderId: to })} /> : null}
      {dialog?.kind === "edition" ? <EditionDialog store={store} me={me} item={dialog.item} current={dialog.current} onClose={close} toast={toast} /> : null}
      {dialog?.kind === "checkby" ? <CheckByDialog store={store} me={me} item={dialog.item} today={today} onClose={close} toast={toast} /> : null}
      {dialog?.kind === "archive" ? <ArchiveDialog store={store} door={door} me={me} item={dialog.item} adder={adder(dialog.item)} onClose={close} toast={toast} onGone={() => set({ sel: undefined })} /> : null}
    </div>
  );
}

// F20.2: adding files (and the small boxes next to it: new folder, add link, move, folder name). A file that looks like
// a patient's is stopped; photos and videos need the one tick (Q120 = A).
import { useEffect, useRef, useState } from "react";
import { looksLikePatientFile, cleanName, cutName, linkHref, needsPhotoTick, nameWithoutExt, suggestedCheckBy, linkProblem, sizeWords, SOURCES, MAX_NAME_LEN, childFolders } from "@md/core";
import Dialog from "../Dialog.jsx";

const words = (e) => String(e?.message ?? e).replace(/^Error invoking remote method '[^']+': (Error: )?/, "");
const PATIENT = "Patient files go to Patient Archive.";

function Facts({ v, set }) {
  return (
    <>
      <label className="field">Check by (suggested: 3 years; clear it for none)<input type="date" value={v.checkBy} onChange={(e) => set({ ...v, checkBy: e.target.value })} /></label>
      <label className="field">Source<select value={v.source} onChange={(e) => set({ ...v, source: e.target.value })}>{SOURCES.map(s => <option key={s}>{s}</option>)}</select></label>
      <label className="field">Licence or credit (optional)<input type="text" maxLength={200} value={v.licence} onChange={(e) => set({ ...v, licence: e.target.value })} /></label>
    </>
  );
}

export default function AddDialog({ store, me, today, folderId, folderName, initial, taken, onClose, toast, onAdded }) {
  const [rows, setRows] = useState([]);
  const [facts, setFacts] = useState({ checkBy: suggestedCheckBy(today), source: "Own document", licence: "" });
  const [tick, setTick] = useState(false);
  const [busy, setBusy] = useState("");
  const [problem, setProblem] = useState("");
  const picker = useRef(null);
  const open = useRef(true);
  useEffect(() => { open.current = true; return () => { open.current = false; }; }, []);

  const add = async (files) => {
    if (!files || !files.length) return;
    setProblem("");
    try {
      const got = await window.md.library.stage(Array.from(files));   // a FileList does not cross the bridge to the program
      setRows(r => [...r, ...got.map(g => ({ ...g, key: g.token ?? Math.random().toString(36), name: g.token ? cutName(cleanName(nameWithoutExt(g.name)), MAX_NAME_LEN) : g.name, original: g.name }))]);
    } catch (e) { setProblem(words(e)); }
  };
  useEffect(() => { if (initial?.length) add(initial); }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  const whyRow = (r, i) => {
    if (r.why) return r.why;
    if (looksLikePatientFile(r.original) || looksLikePatientFile(r.name)) return PATIENT;
    const n = r.name.trim().toLowerCase();
    if (!n) return "Give it a name.";
    if (taken.has(n) || rows.some((x, j) => j < i && x.token && x.name.trim().toLowerCase() === n)) return "There is already a file with this name here. To replace it, open it and choose “New edition…”.";
    return "";
  };
  const checked = rows.map((r, i) => ({ ...r, problem: whyRow(r, i) }));
  const good = checked.filter(r => r.token && !r.problem);
  const photos = good.some(r => needsPhotoTick(r.ext));
  const why = busy ? busy : !rows.length ? "Choose the files first." : !good.length ? "None of these can be added." : photos && !tick ? "Tick the box about patients first." : "";

  const save = async () => {
    let done = 0, last = null;
    for (const r of good) {
      if (!open.current) break;       // Cancel (or signed out) while adding: no more files are added
      setBusy(`Adding ${done + 1} of ${good.length}…`);
      try {
        const s = await window.md.library.store(r.token);
        last = await store.addFile(me, { folderId, name: r.name, hash: s.hash, size: s.size, ext: r.ext, mime: "", ...facts });
        done++;
        setRows(list => list.filter(x => x.key !== r.key));
      } catch (e) { setBusy(""); setProblem(`${r.name}: ${words(e)}`); return; }
    }
    setBusy("");
    toast(`${done} ${done === 1 ? "file" : "files"} added to ${folderName}.`, "success");
    onAdded(last); onClose();
  };
  return (
    <Dialog title="Add files" onClose={onClose} testid="lib-add" footer={<>
      {why ? <span className="foot-why" data-testid="lib-add-why">{why}</span> : null}
      <button type="button" className="btn" onClick={onClose}>Cancel</button>
      <button type="button" className="btn primary" disabled={!!why} onClick={save}>Add to {folderName}</button></>}>
      <div className="lib-drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); e.stopPropagation(); add(e.dataTransfer.files); }}>
        <span>Drag files here, or</span>
        <button type="button" className="btn small" onClick={() => picker.current.click()}>Choose files…</button>
        <input ref={picker} type="file" multiple hidden data-testid="lib-picker" onChange={(e) => { add(e.target.files); }} />
      </div>
      {checked.length ? (
        <ul className="lib-pick">
          {checked.map(r => (
            <li key={r.key} data-testid="lib-pick">
              {r.token ? <input type="text" aria-label={`Name for ${r.original}`} maxLength={MAX_NAME_LEN} value={r.name} onChange={(e) => setRows(list => list.map(x => x.key === r.key ? { ...x, name: e.target.value } : x))} /> : <b>{r.original}</b>}
              <span className="psub">{r.token ? `${r.original} · ${sizeWords(r.size)}` : ""}</span>
              {r.problem ? <span className="perr" role="alert">{r.problem}</span> : null}
              <button type="button" className="btn small" onClick={() => setRows(list => list.filter(x => x.key !== r.key))}>Remove</button>
            </li>
          ))}
        </ul>
      ) : null}
      <Facts v={facts} set={setFacts} />
      {photos ? <label className="lib-tick"><input type="checkbox" checked={tick} onChange={(e) => setTick(e.target.checked)} /> None of these show a patient or a patient's details</label> : null}
      {problem ? <p className="perr" role="alert">{problem}</p> : null}
    </Dialog>
  );
}

export function LinkDialog({ store, me, today, folderId, onClose, onAdded }) {
  const [v, set] = useState({ name: "", url: "https://", checkBy: suggestedCheckBy(today), source: "Link only", licence: "" });
  const [problem, setProblem] = useState("");
  const why = !v.name.trim() ? "Give it a name." : looksLikePatientFile(v.name) ? PATIENT : linkProblem(linkHref(v.url.trim())) ?? "";
  const save = async () => { try { const id = await store.addLink(me, { folderId, ...v }); onAdded(id); onClose(); } catch (e) { setProblem(words(e)); } };
  return (
    <Dialog title="Add a link" onClose={onClose} testid="lib-link" footer={<>
      {why ? <span className="foot-why">{why}</span> : null}
      <button type="button" className="btn" onClick={onClose}>Cancel</button>
      <button type="button" className="btn primary" disabled={!!why} onClick={save}>Add link</button></>}>
      <p>For guides that must stay on their own website (MSF, paid guides). It needs internet to open.</p>
      <label className="field">Name<input type="text" maxLength={MAX_NAME_LEN} value={v.name} onChange={(e) => set({ ...v, name: e.target.value })} /></label>
      <label className="field">Web address<input type="url" value={v.url} onChange={(e) => set({ ...v, url: e.target.value })} /></label>
      <Facts v={v} set={set} />
      {problem ? <p className="perr" role="alert">{problem}</p> : null}
    </Dialog>
  );
}

/** New folder, or a folder's name (with "Remove this folder" when it is empty). */
export function FolderDialog({ store, me, parentId, folder, empty, onClose, onDone }) {
  const [name, setName] = useState(folder?.name ?? "");
  const [problem, setProblem] = useState("");
  const run = async (fn) => { try { onDone(await fn()); onClose(); } catch (e) { setProblem(words(e)); } };
  return (
    <Dialog title={folder ? "Folder" : "New folder"} onClose={onClose} testid="lib-folder" footer={<>
      {folder ? <button type="button" className="btn danger" disabled={!empty} onClick={() => run(async () => { await store.archiveFolder(me, folder.id); return { removed: true }; })}>Remove folder</button> : null}
      {folder && !empty ? <span className="foot-why">Only an empty folder can be removed.</span> : null}
      <button type="button" className="btn" onClick={onClose}>Cancel</button>
      <button type="button" className="btn primary" disabled={!name.trim()} onClick={() => run(async () => { if (folder) { await store.renameFolder(me, folder.id, name); return {}; } return { id: await store.newFolder(me, parentId, name) }; })}>{folder ? "Save name" : "Make folder"}</button></>}>
      <label className="field">Name<input type="text" maxLength={MAX_NAME_LEN} value={name} onChange={(e) => setName(e.target.value)} /></label>
      {problem ? <p className="perr" role="alert">{problem}</p> : null}
    </Dialog>
  );
}

export function MoveDialog({ store, me, item, folders, onClose, onDone }) {
  const options = [];
  const walk = (id, depth) => { for (const f of childFolders(folders, id)) { if (depth > 20) return; options.push({ id: f.id, label: " ".repeat(depth + 1) + f.name }); walk(f.id, depth + 1); } };
  walk("", 0);
  const [to, setTo] = useState(String(item.folderId ?? ""));
  const [name, setName] = useState(item.name);
  const [problem, setProblem] = useState("");
  const same = to === String(item.folderId ?? "") && name.trim() === item.name;
  const save = async () => {
    try {
      await store.moveRename(me, item.id, name, to);
      onDone(to); onClose();
    } catch (e) { setProblem(words(e)); }
  };
  return (
    <Dialog title="Move or rename" onClose={onClose} testid="lib-move" footer={<>
      <button type="button" className="btn" onClick={onClose}>Cancel</button>
      <button type="button" className="btn primary" disabled={same || !name.trim()} onClick={save}>Save</button></>}>
      <label className="field">Name<input type="text" maxLength={MAX_NAME_LEN} value={name} onChange={(e) => setName(e.target.value)} /></label>
      <label className="field">Folder<select value={to} onChange={(e) => setTo(e.target.value)}><option value="">Library (top)</option>{options.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}</select></label>
      {problem ? <p className="perr" role="alert">{problem}</p> : null}
    </Dialog>
  );
}

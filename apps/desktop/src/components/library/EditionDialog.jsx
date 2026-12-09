// F20.6: a new edition replaces the file in the list; the earlier ones are kept.
import { useRef, useState } from "react";
import { sizeWords, needsPhotoTick, looksLikePatientFile } from "@md/core";
import Dialog from "../Dialog.jsx";

const words = (e) => String(e?.message ?? e).replace(/^Error invoking remote method '[^']+': (Error: )?/, "");

export default function EditionDialog({ store, me, item, current, onClose, toast }) {
  const [file, setFile] = useState(null);
  const [note, setNote] = useState("");
  const [tick, setTick] = useState(false);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const basedOn = useRef(current?.id ?? "");   // what the person was looking at: two at once are then noticed
  const picker = useRef(null);
  const choose = async (files) => {
    if (!files?.length) return;
    setProblem(""); setFile(null);
    try {
      const [g] = await window.md.library.stage([files[0]]);
      if (g.why) setProblem(g.why); else if (looksLikePatientFile(g.name)) setProblem("Patient files go to Patient Archive."); else setFile(g);
    } catch (e) { setProblem(words(e)); }
  };
  const photo = file && needsPhotoTick(file.ext);
  const why = busy ? "Adding…" : !file ? "Choose the new file first." : !note.trim() ? "Say what changed." : photo && !tick ? "Tick the box about patients first." : "";
  const save = async () => {
    setBusy(true);
    try {
      const s = await window.md.library.store(file.token);
      if (s.hash === current?.hash) { setProblem("This is the same file as the current edition."); setBusy(false); return; }
      await store.newEdition(me, item.id, { hash: s.hash, size: s.size, ext: file.ext, mime: "", note, basedOn: basedOn.current });
      toast(`New edition of ${item.name} added.`, "success"); onClose();
    } catch (e) { setProblem(words(e)); setBusy(false); }
  };
  return (
    <Dialog title={`New edition of ${item.name}`} onClose={onClose} testid="lib-edition" footer={<>
      {why ? <span className="foot-why">{why}</span> : null}
      <button type="button" className="btn" onClick={onClose}>Cancel</button>
      <button type="button" className="btn primary" disabled={!!why} onClick={save}>Add edition {(current?.n ?? 0) + 1}</button></>}>
      <div className="lib-drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); e.stopPropagation(); choose(e.dataTransfer.files); }}>
        <span>{file ? `${file.name} · ${sizeWords(file.size)}` : "Drag the file here, or"}</span>
        <button type="button" className="btn small" onClick={() => picker.current.click()}>Choose file…</button>
        <input ref={picker} type="file" hidden data-testid="lib-edition-picker" onChange={(e) => choose(e.target.files)} />
      </div>
      <label className="field">What changed<input type="text" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} /></label>
      {photo ? <label className="lib-tick"><input type="checkbox" checked={tick} onChange={(e) => setTick(e.target.checked)} /> This shows no patient and no patient's details</label> : null}
      <p>The earlier edition stays, marked “Superseded”. The check date moves 3 years on.</p>
      {problem ? <p className="perr" role="alert">{problem}</p> : null}
    </Dialog>
  );
}

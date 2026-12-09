// F20.7: the owner or a manager sets a new check date (or none).
import { useState } from "react";
import { suggestedCheckBy } from "@md/core";
import Dialog from "../Dialog.jsx";

export default function CheckByDialog({ store, me, item, today, onClose, toast }) {
  const [date, setDate] = useState(suggestedCheckBy(today));
  const [problem, setProblem] = useState("");
  const save = async (value) => { try { await store.setCheckBy(me, item.id, value); toast(value ? "Check date saved." : "No check date from now on.", "success"); onClose(); } catch (e) { setProblem(String(e.message || e)); } };
  return (
    <Dialog title={`Check date for ${item.name}`} onClose={onClose} testid="lib-checkby" footer={<>
      <button type="button" className="btn" onClick={() => save("")}>No check date</button>
      <button type="button" className="btn" onClick={onClose}>Cancel</button>
      <button type="button" className="btn primary" disabled={!date || date <= today} onClick={() => save(date)}>Save date</button></>}>
      <label className="field">Check it again by<input type="date" value={date} min={today} onChange={(e) => setDate(e.target.value)} /></label>
      <p>Set it once you have looked through the file and it is still right.</p>
      {problem ? <p className="perr" role="alert">{problem}</p> : null}
    </Dialog>
  );
}

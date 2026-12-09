// F20.10: Archive asks first and says what happens. Delete for good only for a file added by mistake in the last 24 hours.
import { useState } from "react";
import { DAY_MS, mayManageLibrary } from "@md/core";
import Dialog from "../Dialog.jsx";

export default function ArchiveDialog({ store, door, me, item, adder, onClose, toast, onGone, forGood = false }) {
  const [problem, setProblem] = useState("");
  const fresh = mayManageLibrary(me) && door.now() - item.createdAt <= DAY_MS;
  const [deleting, setDeleting] = useState(forGood);
  const run = async () => {
    try {
      if (deleting) {
        const hashes = await store.deleteMistake(me, item.id);
        await window.md.library.purge(hashes).catch(() => {});
        toast(`${item.name} deleted. The change log keeps a line.`, "success");
      } else {
        await store.archive(me, item.id);
        toast(`${item.name} archived.`, "success");
      }
      onGone(); onClose();
    } catch (e) { setProblem(String(e.message || e)); }
  };
  return (
    <Dialog title={deleting ? `Delete ${item.name} for good?` : `Archive ${item.name}?`} onClose={onClose} testid="lib-archive" footer={<>
      <button type="button" className="btn" onClick={onClose}>Cancel</button>
      {!deleting && fresh ? <button type="button" className="btn danger" onClick={() => setDeleting(true)}>Delete for good…</button> : null}
      <button type="button" className="btn danger-fill" onClick={run}>{deleting ? "Delete for good" : "Archive file"}</button></>}>
      <p>{deleting
        ? `Added by ${adder} less than 24 hours ago. The file and its editions go from every computer and can't be brought back. The change log keeps a line.`
        : "It leaves the Library on every computer. A manager can bring it back from Archived."}</p>
      {problem ? <p className="perr" role="alert">{problem}</p> : null}
    </Dialog>
  );
}

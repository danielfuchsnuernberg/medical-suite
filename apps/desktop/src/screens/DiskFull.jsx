import { useState } from "react";
import Icon from "../components/Icon.jsx";
import { appName } from "../state/appName.js";
import { DISK_FULL } from "../state/useDoor.js";

// B275: a write of this computer's data failed (the disk is full or can't be written). Nothing more can be saved in this session,
// and starting the page again could lose the data, so this is all the program shows: quit, free space, open it again.
export default function DiskFull() {
  const [why, setWhy] = useState("");
  const quit = async () => {
    try { if (!(window.md && window.md.storage && await window.md.storage.quit())) setWhy("Quit the program from its menu (or with ⌘Q)."); }
    catch { setWhy("Quit the program from its menu (or with ⌘Q)."); }
  };
  return (
    <div className="signin" data-testid="disk-full">
      <div className="signin-card" role="alert">
        <div className="signin-head">
          <span className="mark"><Icon name="plus" stroke={2.4} /></span>
          <div><div className="signin-app">{appName()}</div><h1>The program has to be quit</h1></div>
        </div>
        <p className="signin-sub" data-testid="disk-full-text">{DISK_FULL}</p>
        <p className="muted small">What was saved before is kept on this computer. The last change you made may not be saved: check it once the program is open again.</p>
        {why ? <div className="form-err">{why}</div> : null}
        <div className="row"><button type="button" className="btn primary" onClick={quit} data-testid="disk-full-quit">Quit the program</button></div>
      </div>
    </div>
  );
}

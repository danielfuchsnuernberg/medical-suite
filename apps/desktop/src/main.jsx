import React from "react";
import { createRoot } from "react-dom/client";
import "./styles/tokens.css";
import "./styles/app.css";
import App from "./App.jsx";
import FileVaultGate from "./components/FileVaultGate.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import SelectPopup from "./components/SelectPopup.jsx";

// B424, B425 (Q85 = A): the wrong build for this computer (translated) is about 10 times slower: a red band above every screen,
// in its own place before the program, so it never covers anything
if (window.md && window.md.translated) {
  const band = document.createElement("div");
  band.className = "wrong-build"; band.setAttribute("role", "alert"); band.dataset.testid = "wrong-build";
  band.textContent = window.md.platform === "darwin"
    ? "Wrong version for this Mac: this is the Intel version on an Apple-chip Mac, so it runs about 10 times slower. Quit, then install REACH Medical Suite again from the Latest Version folder. Your data stays."
    : "Wrong version for this computer: it runs translated, about 10 times slower. Install the version made for this computer. Your data stays.";
  document.body.insertBefore(band, document.getElementById("root"));
}

createRoot(document.getElementById("root")).render(<React.StrictMode><ErrorBoundary><FileVaultGate><App /></FileVaultGate></ErrorBoundary><SelectPopup />{window.md && window.md.trial ? <div className="trial-stripe" data-testid="trial-stripe" role="note">REAL DATA · trial on this Mac</div> : null}</React.StrictMode>);

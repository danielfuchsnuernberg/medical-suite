import { findEntry } from "@md/core";
import Icon from "../components/Icon.jsx";

// A screen whose feature isn't built yet says so, in plain words (Q94 = A, 7 Dec 2026: no plan codes; the title isn't repeated).
export default function Placeholder({ view }) {
  const e = findEntry(view);
  if (!e) return null;
  const when = "Not built yet. It comes in a later version.";
  return (
    <div className="placeholder" data-testid="placeholder">
      <Icon name={e.icon} width={42} />
      <p>{when}</p>
    </div>
  );
}

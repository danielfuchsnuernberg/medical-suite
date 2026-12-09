import { appName } from "../state/appName.js";
import { MENU, MENU_BOTTOM } from "@md/core";
import Icon from "./Icon.jsx";

function Entry({ e, view, go, badge, folded }) {
  return (
    <button type="button" data-view={e.id} aria-current={view === e.id ? "page" : undefined} onClick={() => go(e.id)}
      title={folded ? e.label + (e.tag ? ` (${e.tag})` : "") : undefined} aria-label={folded ? e.label : undefined}>
      <Icon name={e.icon} width={17} /><span className="lbl">{e.label}</span>{e.tag ? <span className="tag">{e.tag}</span> : null}{badge ? <span className="navbadge" data-testid={`badge-${e.id}`} aria-label={`${badge} waiting`}>{badge}</span> : null}
    </button>
  );
}

// B71 (A2, Q38 = A): the menu folds to a strip of icons (names on pointing). Q90 = A (7 Dec 2026): by dragging its edge far left, or ⌘\ / Ctrl+; no button.
export default function Sidebar({ view, go, baseName, badges = {}, folded = false, hide = new Set(), shelf = null }) {
  return (
    <aside className="side" aria-label="Menu">
      <button type="button" className="logo" onClick={() => go("home")} aria-label="Home" title={folded ? appName() : undefined}>
        <span className="mark"><Icon name="plus" stroke={2.4} /></span>
        <span className="name">{appName()}<small>{baseName}</small></span>
      </button>
      {MENU.map((g, i) => {
        const entries = g.entries.filter(e => !hide.has(e.id));   // MD5 (F20.9): only the medics and Management see the Library
        return entries.length ? (
          <div key={i} className={i && !g.label ? "navsep" : undefined}>   {/* a group without a heading is set apart, so it doesn't read as part of the one above */}
            {g.label ? <div className="navlabel">{g.label}</div> : null}
            <nav className="nav">{entries.map(e => <Entry key={e.id} e={e} view={view} go={go} badge={badges[e.id]} folded={folded} />)}</nav>
            {i === 0 && !folded ? shelf : null}
          </div>
        ) : null;
      })}
      <div className="bottom"><nav className="nav"><Entry e={MENU_BOTTOM} view={view} go={go} folded={folded} />
      </nav></div>
    </aside>
  );
}

import { useState } from "react";
import { HOME_CARDS, formatDayLong } from "@md/core";
import Icon from "../components/Icon.jsx";

export default function Home({ go, today, baseName, emergencies = 0, noHead = false, lockout = null, below = 0, newComputers = [], toCheck = [], onChecked, pinReset = null, signAlert = null, refusedHere = [], versionWarn = [], wrongTries = null, pinShort = false, headNote = null, onConfirmPin, restores = [], mayManage = false, onRestore, duplicates = [], capWarnings = [], sameName = 0 }) {
  return (
    <div className="home">
      <div className="home-hero">
        <div className="home-eyebrow">REACH · Medical Suite</div>
        <h1 className="home-title">Welcome</h1>
        <p className="home-sub"><span data-testid="today">{formatDayLong(today)}</span> · {baseName}</p>
      </div>
      {emergencies ? <button type="button" className="att att-danger home-alert" data-testid="home-emergency" onClick={() => go("cd")}><span><b>{emergencies} controlled-drug {emergencies === 1 ? "emergency" : "emergencies"}</b> waiting for a doctor to approve or ask about. Open the register.</span></button> : null}
      {below ? <button type="button" className="att att-danger home-alert" data-testid="home-below" onClick={() => go("count")}><span><b>{below} stock {below === 1 ? "line is" : "lines are"} below zero.</b> Two computers took the same stock while offline. Count {below === 1 ? "it" : "them"} to set the real number.</span></button> : null}
      {lockout ? <button type="button" className="att att-danger home-alert" data-testid="home-lockout" onClick={() => go("log")}><span><b>Nobody was left at Manage level</b> after two computers met (changes made at the same time, offline). The program gave {lockout} Manage level back. Check the Activity log and fix the levels if needed.</span></button> : null}
      {/* B130: with nobody on the doctors' list yet, the way starts at Controlled drugs › Who may approve (a lone doctor is Head Doctor by herself); with two or more and none named, at Settings */}
      {noHead === "no-doctor" ? <button type="button" className="att att-danger home-alert" data-testid="home-no-head" onClick={() => go("cd")}><span><b>No Head Doctor.</b> Nobody can mark a drug as controlled yet. Management sets the first doctor in Controlled drugs › Who may approve controlled drugs; while that doctor is the only one there, they are the Head Doctor. Open it.</span></button>
        : noHead ? <button type="button" className="att att-danger home-alert" data-testid="home-no-head" onClick={() => go("settings")}><span><b>No Head Doctor.</b> Nobody can mark a drug as controlled until Management ticks one doctor as Head Doctor in Settings › People and access.</span></button> : null}
      {newComputers.map(n => <button type="button" key={n.key} className="att att-warning home-alert" data-testid="home-new-computer" onClick={() => go("log")}><span><b>{n.name} set up a new computer</b>, {n.when}. If that wasn't them, tell Management at once: someone may be using their name.</span></button>)}
      {signAlert ? <div className="att att-danger home-alert" role="alert" data-testid="home-signin-alert"><span><b>Someone typed a wrong password for you {signAlert.tries} times</b> ({signAlert.when}), so signing in as you was paused for 15 minutes on {signAlert.where || "that computer"}. If that wasn't you, change your password on your profile, or ask Management.</span></div> : null}
      {wrongTries ? <div className="att att-warning home-alert" role="alert" data-testid="home-wrong-tries"><span><b>Wrong {wrongTries.pw ? `password${wrongTries.pw === 1 ? "" : "s"}` : ""}{wrongTries.pw && wrongTries.pin ? " and " : ""}{wrongTries.pin ? `PIN${wrongTries.pin === 1 ? "" : "s"}` : ""} typed for you in the last week: {[wrongTries.pw ? `${wrongTries.pw} wrong password${wrongTries.pw === 1 ? "" : "s"}` : "", wrongTries.pin ? `${wrongTries.pin} wrong PIN${wrongTries.pin === 1 ? "" : "s"}` : ""].filter(Boolean).join(", ")}</b> (latest {wrongTries.last}). If that wasn't you, change your password{wrongTries.pin ? " and PIN" : ""} and tell Management.</span></div> : null}
      {pinShort ? <button type="button" className="att att-warning home-alert" data-testid="home-pin-short" onClick={() => go("cd")}><span><b>Your controlled-drug PIN is shorter than 6 digits.</b> It still works, but choose a new one of 6 to 8 digits in Controlled drugs › Set my PIN.</span></button> : null}
      {restores.map(r => <section key={r.save} className="att att-warning home-alert" role="alert" data-testid="home-restore" style={{ flexDirection: "column", alignItems: "stretch" }}>
        <b>{r.name} restored the backup{r.made ? ` of ${r.made}` : ""}. Take it over?</b>
        <span>It was restored on {r.device || "another computer"}. Taking it over sets this computer back the same way ({r.records} {r.records === 1 ? "record" : "records"}):</span>
        <ul className="tocheck-list" data-testid="home-restore-list">{r.what.map((w, i) => <li key={i}>{w}</li>)}{r.more ? <li>and {r.more} more</li> : null}</ul>
        {mayManage ? <div className="acts"><button type="button" className="btn small primary" onClick={() => onRestore(r.save, true)}>Yes, take it over</button> <button type="button" className="btn small" onClick={() => onRestore(r.save, false)}>No, keep this computer apart</button></div>
          : <span className="muted small">Someone at Manage level decides this.</span>}
      </section>)}
      {pinReset ? <section className="att att-danger home-alert" role="alert" data-testid="home-pin-reset" style={{ flexDirection: "column", alignItems: "stretch" }}><span><b>Your controlled-drug PIN was reset</b> by {pinReset.by}, {pinReset.when}. Set a new one in Controlled drugs › Set my PIN. If your PIN still works on this computer, confirm with it below. If you didn't ask for this, tell Management.</span>
        {onConfirmPin ? <PinConfirm onConfirm={onConfirmPin} /> : null}
        <div><button type="button" className="btn small" onClick={() => go("cd")}>Open Controlled drugs</button></div></section> : null}
      {headNote ? <button type="button" className="att att-warning home-alert" data-testid="home-head-note" onClick={() => go("cd")}><span><b>{headNote.by} named {headNote.name} Head Doctor without a handover</b> ({headNote.when}), because the Head Doctor before can't approve any more. If that isn't right, tell Management.</span></button> : null}
      {versionWarn.length ? <section className="att att-warning home-alert" role="alert" data-testid="home-version" style={{ flexDirection: "column", alignItems: "stretch" }}>
        <b>{versionWarn.some(v => v.kind === "newer") ? "Another computer runs a newer version: update both" : versionWarn.every(v => v.own) ? "An older copy of the program was used on this computer" : "Another computer runs an older version: update both"}</b>
        {versionWarn.map(v => <span key={v.key}>{v.text}</span>)}
        <span className="small">Until every computer runs the same version, some changes don't travel between them. Nothing is lost: they wait.</span>
      </section> : null}
      {refusedHere.length ? <section className="att att-danger home-alert" role="alert" data-testid="home-refused" style={{ flexDirection: "column", alignItems: "stretch" }}>
        <b>Saved on this computer, then refused</b>
        <span>When the computers met, the rules refused {refusedHere.length === 1 ? "this change" : "these changes"} made here (not used, not passed on). Check what happened and do it again if it is still needed. Settings › Sharing lists every refused change.</span>
        <ul className="tocheck-list">{refusedHere.map(r => <li key={r.key}>{r.more ? `and ${r.more} more` : `${r.name} · ${r.what} · ${r.when} · ${r.why}`}</li>)}</ul>
        <div><button type="button" className="btn small" onClick={() => go("settings")}>Open Settings</button></div>
      </section> : null}
      {/* B221: Management sees what looks made twice after the computers met (nothing is merged by itself) */}
      {duplicates.length ? <section className="att att-warning home-alert" data-testid="home-duplicates" style={{ flexDirection: "column", alignItems: "stretch" }}>
        <b>To check: made twice? ({duplicates.length})</b>
        <span>Two computers that were apart made the same thing each. Check each one; the full list is in Settings › Backup and import.</span>
        <ul className="tocheck-list">{duplicates.slice(0, 6).map((d, i) => <li key={i} data-kind={d.kind}>{d.text}</li>)}{duplicates.length > 6 ? <li>and {duplicates.length - 6} more</li> : null}</ul>
        <div><button type="button" className="btn small" onClick={() => go("settings")}>Open Settings</button></div>
      </section> : null}
      {sameName ? <button type="button" className="att att-danger home-alert" data-testid="home-same-name" onClick={() => go("settings")}><span><b>Another computer is using this computer's name.</b> {sameName} {sameName === 1 ? "change" : "changes"} in the shared folder claim to come from this computer but weren't made here (a copied Mac, e.g. with Migration Assistant?). They are refused. Find that computer and stop it sharing until it has its own name; tell the person who looks after the program.</span></button> : null}
      {/* B197: Management is warned before a computer's notes reach the limit the other computers accept */}
      {capWarnings.length ? <section className="att att-warning home-alert" role="alert" data-testid="home-cap" style={{ flexDirection: "column", alignItems: "stretch" }}>
        <b>A limit of the shared folder is near</b>
        <ul className="tocheck-list">{capWarnings.map((w, i) => <li key={i}>{w}</li>)}</ul>
        <span>Tell the person who looks after the program before it is reached: after that, the other computers refuse more of these changes.</span>
      </section> : null}
      {toCheck.length ? <section className="att att-warning home-alert" data-testid="home-to-check" style={{ flexDirection: "column", alignItems: "stretch" }}>
        <b>To check: made after someone lost the right</b>
        <span>Two computers were offline: these were kept because they really happened, but the person had already lost the right. Look at each one, fix it if needed, then mark it checked.</span>
        <ul className="tocheck-list">{toCheck.map(x => <li key={x.key} data-check={x.key}><span>{x.name} · {x.what} · {x.when} · {x.why}</span> <button type="button" className="btn small" onClick={() => onChecked(x.key)}>Checked</button></li>)}</ul>
      </section> : null}
      <div className="home-grid">
        {HOME_CARDS.map(c => (
          <button type="button" className="appcard" key={c.id} data-card={c.id} onClick={() => go(c.id)}>
            <span className="appcard-ic"><Icon name={c.icon} /></span>
            <span className="appcard-name">{c.label}{c.tag ? <span className="appcard-tag">{c.tag}</span> : null}</span>
            <span className="appcard-desc">{c.text}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// B169: the doctor confirms the PIN-reset notice with her PIN on this computer (it counts towards the pause when wrong)
function PinConfirm({ onConfirm }) {
  const [pin, setPin] = useState("");
  // B311: an empty PIN is never sent (it would count as a wrong PIN)
  return <form className="acts" onSubmit={(e) => { e.preventDefault(); const p = pin; if (!p) return; setPin(""); onConfirm(p); }}>
    <input aria-label="My PIN to confirm" type="password" inputMode="numeric" autoComplete="off" value={pin} onChange={e => setPin(e.target.value)} style={{ maxWidth: 140 }} />
    <button type="submit" className="btn small" disabled={!pin}>Confirm with my PIN</button></form>;
}

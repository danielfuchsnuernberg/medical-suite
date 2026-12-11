import { useState } from "react";
import { HOME_CARDS, formatDayLong } from "@md/core";
import Icon from "../components/Icon.jsx";

export default function Home({ libAccess = false, go, today, baseName, emergencies = 0, markAsks = [], noHead = false, lockout = null, below = 0, belowLines = [], clashes = [], onBelow = null, newComputers = [], toCheck = [], onChecked, pinReset = null, signAlert = null, refusedHere = [], versionWarn = [], wrongTries = null, pinShort = false, noPin = false, headNote = null, onConfirmPin, restores = [], mayManage = false, onRestore, duplicates = [], capWarnings = [], sameName = 0, apart = null, apartHeld = 0, mutual = [], onSettleMutual, toConfirm = [], onConfirmWitness, witnessPin = false, archivedHeld = [], closed = new Set(), onCloseNotice = null, stockNote = null, libDue = 0, libTwice = [] }) {
  // B428: the ✕ beside an information notice (never inside its button); jobs and red warnings get none (Q86 = A)
  const shut = (key) => closed.has(key);
  const X = ({ k }) => onCloseNotice ? <button type="button" className="notice-x" aria-label="Close this notice" title="Close this notice (on this computer)" data-testid="notice-x" onClick={() => onCloseNotice(k)}>✕</button> : null;
  return (
    <div className="home">
      <div className="home-hero">
        <div className="home-eyebrow">REACH · Medical Suite</div>
        <h1 className="home-title">Welcome</h1>
        <p className="home-sub"><span data-testid="today">{formatDayLong(today)}</span> · {baseName}</p>
      </div>
      {emergencies ? <button type="button" className="att att-danger home-alert" data-testid="home-emergency" onClick={() => go("cd")}><span><b>{emergencies} controlled-drug {emergencies === 1 ? "emergency" : "emergencies"}</b> waiting for a doctor to approve or ask about. Open the register.</span></button> : null}
      {/* B379 (final normal-use round 4): the lines are named (item and place); the button opens Count on the first one's place */}
      {clashes.length ? <button type="button" className="att att-danger home-alert" data-testid="home-delete-clash" onClick={() => go("cd")}><span><b>A delete and a booking met on two computers.</b> {clashes.map(c => c.text).join(" ")}</span></button> : null}
      {below ? <button type="button" className="att att-danger home-alert" data-testid="home-below" onClick={() => (onBelow && belowLines.length ? onBelow(belowLines[0].locationId) : go("count"))}><span><b>{below} stock {below === 1 ? "line is" : "lines are"} below zero{belowLines.length ? ": " : "."}</b>{belowLines.length ? <span data-testid="home-below-lines">{belowLines.slice(0, 5).map(x => x.text).join("; ")}{belowLines.length > 5 ? `; and ${belowLines.length - 5} more` : ""}.</span> : null} Two computers took the same stock while offline. Count {below === 1 ? "it" : "them"} to set the real number{belowLines.length > 1 ? ` (Count opens on ${belowLines[0].place})` : ""}.</span></button> : null}
      {lockout ? <button type="button" className="att att-danger home-alert" data-testid="home-lockout" onClick={() => go("log")}><span><b>Nobody was left at Manage level</b> after two computers met (changes made at the same time, offline). The program gave {lockout} Manage level back. Check the Activity log and fix the levels if needed.</span></button> : null}
      {/* Q80 (1 Dec 2026): a nurse asked to make a drug controlled or not; a doctor approves or declines under Controlled drugs */}
      {markAsks.length ? <button type="button" className="att att-warning home-alert" data-testid="home-mark-requests" onClick={() => go("cd")}><span><b>{markAsks.length === 1 ? `${markAsks[0].byName} asks to make ${markAsks[0].itemName} ${markAsks[0].on ? "a controlled drug" : "no longer a controlled drug"}` : `${markAsks.length} requests to make a drug controlled or not`}</b> wait for a doctor. Nothing changes until a doctor approves. Open Controlled drugs.</span></button> : null}
      {/* B130: with nobody on the doctors' list yet, the way starts at Controlled drugs › Who may approve (a lone doctor is Head Doctor by herself); with two or more and none named, at Settings */}
      {noHead === "no-doctor" ? <button type="button" className="att att-danger home-alert" data-testid="home-no-head" onClick={() => go("cd")}><span><b>No Head Doctor.</b> Nobody can mark a drug as controlled yet. Management sets the first doctor in Controlled drugs › Who may approve controlled drugs; while that doctor is the only one there, they are the Head Doctor. Open it.</span></button>
        : noHead ? <button type="button" className="att att-danger home-alert" data-testid="home-no-head" onClick={() => go("settings")}><span><b>No Head Doctor.</b> Management ticks one doctor as Head Doctor in Settings › People and access. (Every doctor still marks drugs controlled; the Head Doctor's own work, like checking kept changes, waits.)</span></button> : null}
      {newComputers.filter(n => !shut(`nc:${n.key}`)).map(n => <div key={n.key} className="closable"><button type="button" className="att att-warning home-alert" data-testid="home-new-computer" onClick={() => go("log")}><span><b>{n.name} set up a new computer</b>, {n.when}. If that wasn't them, tell Management at once: someone may be using their name.</span></button><X k={`nc:${n.key}`} /></div>)}
      {signAlert ? <div className="att att-danger home-alert" role="alert" data-testid="home-signin-alert"><span><b>Someone typed a wrong password for you {signAlert.tries} times</b> ({signAlert.when}), so signing in as you was paused for 15 minutes on {signAlert.where || "that computer"}. If that wasn't you, change your password on your profile, or ask Management.</span></div> : null}
      {wrongTries && !shut(`wt:${wrongTries.key}`) ? <div className="closable"><div className="att att-warning home-alert" role="alert" data-testid="home-wrong-tries"><span><b>Wrong {wrongTries.pw ? `password${wrongTries.pw === 1 ? "" : "s"}` : ""}{wrongTries.pw && wrongTries.pin ? " and " : ""}{wrongTries.pin ? `PIN${wrongTries.pin === 1 ? "" : "s"}` : ""} typed for you in the last week: {[wrongTries.pw ? `${wrongTries.pw} wrong password${wrongTries.pw === 1 ? "" : "s"}` : "", wrongTries.pin ? `${wrongTries.pin} wrong PIN${wrongTries.pin === 1 ? "" : "s"}` : ""].filter(Boolean).join(", ")}</b> (latest {wrongTries.last}). If that wasn't you, change your password{wrongTries.pin ? " and PIN" : ""} and tell Management.</span></div><X k={`wt:${wrongTries.key}`} /></div> : null}
      {pinShort ? <button type="button" className="att att-warning home-alert" data-testid="home-pin-short" onClick={() => go("cd")}><span><b>Your controlled-drug PIN is shorter than 6 digits.</b> It still works, but choose a new one of 6 to 8 digits: Controlled drugs, “Change my PIN” on your own line.</span></button> : null}
      {noPin && !pinReset ? <button type="button" className="att att-warning home-alert" data-testid="home-no-pin" onClick={() => go("cd")}><span><b>You have no controlled-drug PIN on this computer yet.</b> Set it on Controlled drugs (“Set my PIN” on your own line), or in the first controlled-drug box you open.</span></button> : null}
      {/* Q67 = A: a restore refused on one computer and not settled: the computers are apart (every Home says so) */}
      {apart ? <section className="att att-danger home-alert" role="alert" data-testid="home-apart" style={{ flexDirection: "column", alignItems: "stretch" }}>
        <b>{apart.text}</b>
        {apart.here === "restored" ? <span data-testid="home-apart-undo">Restore today's backup to undo your restore (Settings › Backup and import). The note goes on both computers once it is settled.</span>
          : apart.here === "refused" ? <span data-testid="home-apart-take">This computer stopped sending its changes ({apartHeld} waiting); it still reads the other computers. To settle it here: Take it over in Settings › Sharing. Sending starts again by itself once it is settled.</span>
          : <span>Settled on one of those two computers; until then, a new computer can't join the shared folder.</span>}
        {apart.here !== "other" ? <div><button type="button" className="btn small" onClick={() => go("settings")}>Open Settings</button></div> : null}
      </section> : null}
      {/* Q71 = A: two people archived (or lowered) each other while the computers were apart: neither counts, Management decides */}
      {mutual.map(m => <section key={m.key} className="att att-danger home-alert" role="alert" data-testid="home-mutual" style={{ flexDirection: "column", alignItems: "stretch" }}>
        <b>{m.text}</b>
        <span>Neither change counts: both stay as they were. Someone at Manage level decides: archive or change one of them again (Staff) with the computers connected, or keep both as they are.</span>
        <div className="acts"><button type="button" className="btn small" onClick={() => go("staff")}>Open Staff</button>{onSettleMutual ? <button type="button" className="btn small" onClick={() => onSettleMutual(m.key)}>Keep both as they are</button> : null}</div>
      </section>)}
      {/* Q74 = A: lines saved as "witness to confirm" (no witness at the computer, an emergency): the witness confirms them here */}
      {toConfirm.length ? <section className="att att-warning home-alert" role="alert" data-testid="home-witness" style={{ flexDirection: "column", alignItems: "stretch" }}>
        <b>You are named as witness: confirm {toConfirm.length === 1 ? "this register line" : `these ${toConfirm.length} register lines`}</b>
        <span>They were saved as “witness to confirm”. If you saw it, type your {witnessPin ? "PIN" : "password"} to confirm. If you didn't, don't confirm: tell a doctor.</span>
        <ul className="tocheck-list">{toConfirm.map(x => <li key={x.id} data-witness={x.id}><span>{x.what} · by {x.by} · {x.when}{x.reason ? ` · ${x.reason}` : ""}</span> {onConfirmWitness ? <WitnessConfirm pin={witnessPin} onConfirm={(pw) => onConfirmWitness(x.id, pw)} /> : null}</li>)}</ul>
      </section> : null}
      {restores.map(r => <section key={r.save} className="att att-warning home-alert" role="alert" data-testid="home-restore" style={{ flexDirection: "column", alignItems: "stretch" }}>
        <b>{r.name} restored the backup{r.made ? ` of ${r.made}` : ""}. Take it over?</b>
        <span>It was restored on {r.device || "another computer"}. Taking it over sets this computer back the same way ({r.records} {r.records === 1 ? "record" : "records"}):</span>
        <ul className="tocheck-list" data-testid="home-restore-list">{r.what.map((w, i) => <li key={i}>{w}</li>)}{r.more ? <li>and {r.more} more</li> : null}</ul>
        {r.undone && r.undone.length ? <><span data-testid="home-restore-undone-why"><b>It also undoes work done after the backup</b>, on every computer. Note it before you answer: work that really happened (not a mistake the restore is meant to undo) has to be entered again afterwards:</span>
          <ul className="tocheck-list" data-testid="home-restore-undone">{r.undone.map((w, i) => <li key={i}>{w}</li>)}</ul></> : null}
        {r.lose && r.lose.length ? <><span data-testid="home-restore-lose-why"><b>Work done on this computer since the restore is set back too</b> (the restore didn't know it). Note it before you answer, and do it again afterwards if it is still right:</span>
          <ul className="tocheck-list" data-testid="home-restore-lose">{r.lose.map((w, i) => <li key={i}>{w}</li>)}</ul></> : null}
        {r.kept && r.kept.length ? <><span data-testid="home-restore-kept-why"><b>Kept:</b> work done on this computer since the restore that stays, on top of it (don't do it again):</span>
          <ul className="tocheck-list" data-testid="home-restore-kept">{r.kept.map((w, i) => <li key={i}>{w}</li>)}</ul></> : null}
        {/* Q79 = A (B391, B392): work kept now that the rules refuse once it is taken over: named before Yes, so it can be done again right after */}
        {r.refuse && r.refuse.length ? <><span data-testid="home-restore-refuse-why"><b>Will be refused after Yes:</b> this work counts now, but once the restore is taken over the rules refuse it. Nothing is blocked: note it, and do it again after taking over:</span>
          <ul className="tocheck-list" data-testid="home-restore-refuse">{r.refuse.map((w, i) => <li key={i}>{w}. Do it again after taking over.</li>)}</ul></> : null}
        {r.unsure ? <span data-testid="home-restore-unsure">Some later changes were too many to work out one by one here, so this list may not name every change the restore undoes or keeps. Check the stock after taking it over.</span> : null}
        {r.unsureRecs && r.unsureRecs.length ? <ul className="tocheck-list" data-testid="home-restore-unsure-list">{r.unsureRecs.map((w, i) => <li key={i}>{w}</li>)}</ul> : null}
        {mayManage ? <div className="acts"><button type="button" className="btn small primary" onClick={() => onRestore(r.save, true)}>Yes, take it over</button> <button type="button" className="btn small" onClick={() => onRestore(r.save, false)}>No, keep this computer apart</button></div>
          : <span className="muted small">Someone at Manage level decides this.</span>}
      </section>)}
      {pinReset ? <section className="att att-danger home-alert" role="alert" data-testid="home-pin-reset" style={{ flexDirection: "column", alignItems: "stretch" }}><span><b>Your controlled-drug PIN was reset</b> by {pinReset.by}, {pinReset.when}. Set a new one: Controlled drugs, “Set my PIN” on your own line, or in the next controlled-drug box you open. If your PIN still works on this computer, confirm with it below. If you didn't ask for this, tell Management.</span>
        {onConfirmPin ? <PinConfirm onConfirm={onConfirmPin} /> : null}
        <div><button type="button" className="btn small" onClick={() => go("cd")}>Open Controlled drugs</button></div></section> : null}
      {headNote && !shut(`hn:${headNote.key}`) ? <div className="closable"><button type="button" className="att att-warning home-alert" data-testid="home-head-note" onClick={() => go("cd")}><span><b>{headNote.by} named {headNote.name} Head Doctor without a handover</b> ({headNote.when}), because the Head Doctor before can't approve any more. If that isn't right, tell Management.</span></button><X k={`hn:${headNote.key}`} /></div> : null}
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
      {/* B366: a bag archived while one of its lines still holds stock */}
      {archivedHeld.map(a => <button type="button" key={a.key} className={`att ${a.controlled ? "att-danger" : "att-warning"} home-alert`} data-testid="home-archived-held" onClick={() => go(a.manage ? "settings" : "cd")}><span><b>{a.bag} is archived but still holds {a.what}.</b> {a.byRestore
        // B380 (final normal-use round 4): the restore archived it (not another computer): said so, and what to do without counting twice
        ? <span data-testid="home-archived-by-restore">{a.byRestore.who}'s restore of the backup{a.byRestore.made ? ` of ${a.byRestore.made}` : ""} archived the bag: it wasn't in use in that backup. The restore set the other places back to the backup too, when this stock was still there (for example in the Store). Check the bag first. If the stock is in it, {a.manage ? "restore the bag (Settings › Bags › Show archived › Restore)" : "ask Management to restore the bag"}, then count the place it came from, so it isn't counted twice. If it isn't in the bag, leave the bag archived.</span>
        : <>It came in on another computer while the bag was being archived. {a.manage ? "Restore the bag (Settings › Bags › Show archived › Restore) or move the stock out." : "Management can restore the bag; or move it out through the register."}</>}</span></button>)}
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
      {/* Q93 = A (7 Dec 2026): why this person can't change stock, said once, here, as information that can be closed (Q86/Q87 rules), never as a banner on every stock screen */}
      {stockNote && !shut(`sw:${stockNote.key}`) ? <div className="closable"><div className="att att-info home-alert" data-testid="home-stock-note"><span>{stockNote.text}</span></div><X k={`sw:${stockNote.key}`} /></div> : null}
      {/* MD5 (F20.7, F20.6): for the Library's managers; a job stays until done, information can be closed */}
      {libDue ? <button type="button" className="att att-warning home-alert" data-testid="home-lib-due" onClick={() => go("library", { list: "due" })}><span><b>{libDue} Library {libDue === 1 ? "file is" : "files are"} due for a check.</b> Look through {libDue === 1 ? "it" : "them"} and set a new date, or add a new edition.</span></button> : null}
      {libTwice.filter(x => !shut(`le:${x.key}`)).map(x => <div key={x.key} className="closable"><button type="button" className="att att-info home-alert" data-testid="home-lib-twice" onClick={() => go("library", { folderId: x.folderId, sel: x.itemId })}><span><b>Two new editions at once: {x.name}.</b> Both are kept; the newest is current. Check it is the right one.</span></button><X k={`le:${x.key}`} /></div>)}
      <div className="home-grid">
        {HOME_CARDS.filter(c => c.id !== "library" || libAccess).map(c => (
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

// Q74 = A: the witness confirms a line with her own password (doctors: PIN); an empty one is never sent (B311)
function WitnessConfirm({ pin, onConfirm }) {
  const [pw, setPw] = useState("");
  return <form className="acts" onSubmit={(e) => { e.preventDefault(); const p = pw; if (!p) return; setPw(""); onConfirm(p); }}>
    <input aria-label={pin ? "My PIN to confirm as witness" : "My password to confirm as witness"} type="password" inputMode={pin ? "numeric" : undefined} autoComplete="off" value={pw} onChange={e => setPw(e.target.value)} style={{ maxWidth: 160 }} />
    <button type="submit" className="btn small" disabled={!pw}>Confirm as witness</button></form>;
}

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { stockWhy } from "./state/stockWhy.js";
import { mayChangeStock, findEntry, MENU, can, needsMedicalCode, programName, formatCalendarDate, todayIn, formatTimeIn, isCalendarDate, findDuplicates, maySeeLibrary, mayManageLibrary, dueItems, twoAtOnce, searchLibrary, folderLabel } from "@md/core";
import Sidebar from "./components/Sidebar.jsx";
import SearchBox from "./components/SearchBox.jsx";
import SyncLight from "./components/SyncLight.jsx";
import { changeWords, thingWords, computerName, plainReason, dupText, restoreWords, setBackWords, keptWords, undoneWords, unsureWords, refusedAfterWords, toCheckWords } from "./state/words.js";
import Banners from "./components/Banners.jsx";
import Toasts from "./components/Toasts.jsx";
import Icon from "./components/Icon.jsx";
import Home from "./screens/Home.jsx";
import Placeholder from "./screens/Placeholder.jsx";
import Settings from "./screens/Settings.jsx";
import Activity from "./screens/Activity.jsx";
import Overview from "./screens/Overview.jsx";
import StockList from "./screens/StockList.jsx";
import ItemPage from "./screens/ItemPage.jsx";
import Count from "./screens/Count.jsx";
import StockTakes from "./screens/StockTakes.jsx";
import Staff from "./screens/Staff.jsx";
import ItemList from "./screens/ItemList.jsx";
import Library, { recentSearches, keepRecent } from "./screens/Library.jsx";
import PinnedShelf from "./components/library/PinnedShelf.jsx";
import useLibrary from "./state/useLibrary.js";
import { installSaveGuard } from "./state/saveGuard.js";
import { setAppName } from "./state/appName.js";
import Register from "./screens/Register.jsx";
import Dialog from "./components/Dialog.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import { SignIn, ChooseOwn, SetUp, MedicalCode } from "./screens/SignIn.jsx";
import DataLost from "./screens/DataLost.jsx";
import CarryOver from "./screens/CarryOver.jsx";
import DiskFull from "./screens/DiskFull.jsx";
import useToday from "./state/useToday.js";
import useDoor, { markSignedOut, markStayKept, heldWhileApart } from "./state/useDoor.js";
import useIdleSignOut from "./state/useIdleSignOut.js";
import { lossChecks, markChecked, toCheckList } from "./state/lossChecks.js";
import { alertClock } from "./state/alertAge.js";
const MAX_TOASTS = 3;   // B369

const crumbOf = (id) => {
  if (id === "home") return "Workspace";
  if (id === "item") return "Inventory";
  if (id === "settings") return "Admin";
  const g = MENU.find(g => g.entries.some(e => e.id === id));
  return g && g.label ? g.label : "Workspace";
};

export default function App() {
  const { door, backend, installed, lost, found, accounts, settings: settingsStore, inventory, register, training, library: libraryStore, backups, error, carry, diskFull, mayStay, tick } = useDoor();
  // B234: on the recovery screen with nothing to put back, Management may set this computer up as a new one (after a warning)
  const [startNew, setStartNew] = useState(false);
  // The base's settings (F5), from the store. Until they are set: the computer's own time zone, and it says so.
  const base = door ? door.get("settings", "base") : null;
  try { setAppName(programName(base)); } catch { setAppName(programName(null)); }   // B61: the name from Settings, before any screen draws
  // B156: settings that came in broken (a time zone that doesn't exist, a name that isn't text) never stop the screens or the
  // sign-in: the computer's own time zone and the plain defaults are used instead
  const settings = {
    baseName: typeof base?.baseName === "string" && base.baseName ? base.baseName : "Base not named yet",
    timeZone: validZone(base?.timeZone) ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
    dateStyle: base?.dateStyle === "short" ? "short" : "long",
    set: !!base,
  };
  const today = useToday(settings.timeZone);
  // Who is signed in (F2). Read from the store every time, so a level change or archiving takes effect at once.
  const [auth, setAuth] = useState({ id: null, mustChange: false, ready: false });
  // B321: honoured only when main says so (no sign-out since it was kept, no failed write at the last start); otherwise it is
  // forgotten here too
  useEffect(() => {
    if (!accounts || auth.ready) return;
    const id = accounts.stayed();
    if (id && !mayStay) accounts.stay(null).catch(() => {});
    setAuth({ id: mayStay ? id : null, mustChange: false, ready: true });
  }, [accounts, auth.ready, mayStay]);
  const me = accounts && auth.id ? accounts.person(auth.id) : null;
  const library = useLibrary(door, libraryStore, tick, me);   // MD5: offline copies are kept whoever is signed in
  const signedIn = !!(me && me.state === "Active" && !auth.mustChange);
  const [view, setView] = useState("home");
  const [filter, setFilter] = useState(null);     // the Store and bags filters (F7); the Overview opens it with one set (F6.1)
  const [personId, setPersonId] = useState(null); // the profile open on Staff (F14.5); the menu goes back to the list
  const [itemId, setItemId] = useState(null);     // the item a row opened (F7.3; the page itself is F8)
  // F10: typed counts are kept here, not on the count screen, so searching and switching place never wipe them (B16)
  const [count, setCount] = useState({ locationId: null, q: "", drafts: {} });
  const [countResult, setCountResult] = useState(null);
  const [leaving, setLeaving] = useState(null);   // where to go once unsaved counts are saved or thrown away
  // Q56 = A: counts typed but not saved when the real side signed someone out for being idle, kept in memory for that person only
  const [kept, setKept] = useState({});
  // whoever signs in next never sees, or saves, someone else's typed counts; the same person gets their own kept counts back
  useEffect(() => {
    const mine = auth.id && Object.prototype.hasOwnProperty.call(kept, auth.id) ? kept[auth.id] : null;
    setCount(mine ?? { locationId: null, q: "", drafts: {} }); setCountResult(null); setLeaving(null);
    if (mine) { setKept(k => { const n = { ...k }; delete n[auth.id]; return n; }); setView("count"); }
  }, [auth.id]);   // eslint-disable-line react-hooks/exhaustive-deps
  const [drawer, setDrawer] = useState(false);
  // B71 (A2, Q38 = A): the menu's width and fold, remembered on this computer (not per person)
  const [side, setSide] = useState(() => { try { const v = JSON.parse(localStorage.getItem("md.sidebar") || "{}"); return { w: Math.min(320, Math.max(180, Number(v.w) || 220)), folded: v.folded === true }; } catch { return { w: 220, folded: false }; } });
  useEffect(() => { try { localStorage.setItem("md.sidebar", JSON.stringify(side)); } catch { /* not remembered: still works */ } }, [side]);
  // B428 (Q86 = A, Q87 = A, 7 Dec 2026): information notices on Home closed with ✕ stay closed on this computer, for that person only.
  // Each key names the event, so a new one (another computer set up, another wrong password) shows again.
  const [closedTick, setClosedTick] = useState(0);
  const closedKey = (id) => `md.closed.${id}`;
  const closedFor = (id) => { try { const v = JSON.parse(localStorage.getItem(closedKey(id)) || "[]"); return new Set(Array.isArray(v) ? v.map(String) : []); } catch { return new Set(); } };
  const closeNotice = (id, key) => { try { const v = [...closedFor(id)].filter(k => k !== key); v.push(key); localStorage.setItem(closedKey(id), JSON.stringify(v.slice(-200))); } catch { /* not remembered: shows again next time */ } setClosedTick(t => t + 1); };
  const [resizing, setResizing] = useState(false);
  const FOLD_AT = 120;   // Q90 = A: the menu folds when its edge is dragged left of this
  const grip = (e) => {
    if (e.button !== 0) return;
    window.dispatchEvent(new Event("md:screen"));   // B144: an open drop-down list closes when the menu edge is dragged
    e.preventDefault(); setResizing(true);
    // Q90 = A (7 Dec 2026): dragged left of 120 px the menu folds into the icon strip and keeps the width it had when the drag began
    // (not the 180 px it passed on the way); dragged back out it opens again
    const startW = side.w;
    const moveTo = (x) => setSide(s => window.innerWidth > 720 && x < FOLD_AT ? (s.folded ? s : { w: startW, folded: true }) : { w: Math.round(Math.min(320, Math.max(180, x))), folded: false });
    const mv = (ev) => moveTo(ev.clientX);
    const up = () => { setResizing(false); window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up);
  };
  const toggleFold = useCallback(() => { if (window.innerWidth <= 720) return; window.dispatchEvent(new Event("md:screen")); setSide(s => ({ ...s, folded: !s.folded })); }, []);   // B111: no fold at phone width
  // B73 (A4, Q39 = A): where you came from, step by step. A menu click starts afresh; Back walks it in reverse.
  const [trail, setTrail] = useState([]);
  const contentRef = useRef(null);
  const scrollTo = useRef(null);
  const [toasts, setToasts] = useState([]);
  const [offlineClosed, setOfflineClosed] = useState(false);
  // B369 (final round 2): at most 3 messages on screen; a new one pushes the oldest out
  const toast = useCallback((text, kind) => setToasts(t => [...t, { id: Math.random().toString(36).slice(2), text, kind }].slice(-MAX_TOASTS)), []);
  const dropToast = useCallback((id) => setToasts(t => t.filter(x => x.id !== id)), []);
  // B267: counts typed by someone who was archived meanwhile can never be saved: they are dropped (so closing asks nothing)
  const meGone = !!(auth.id && me && me.state !== "Active");
  useEffect(() => {
    if (meGone) setCount(c => (Object.keys(c.drafts).length ? { locationId: null, q: "", drafts: {} } : c));
    if (accounts) setKept(k => { const gone = Object.keys(k).filter(id => accounts.person(id)?.state !== "Active"); if (!gone.length) return k; const n = { ...k }; for (const id of gone) delete n[id]; return n; });
  }, [meGone, accounts, tick]);   // eslint-disable-line react-hooks/exhaustive-deps
  const typedCounts = Object.values(count.drafts).filter(v => String(v).trim() !== "").length;   // (B312: counts kept for a line that waits for the Head Doctor count too: they are not saved yet)
  // closing the program window with typed counts asks too (electron/main.cjs shows the question).
  // B346 (hostile round 8): never about counts kept from an idle sign-out: the person who typed them is signed out, so whoever is at
  // the computer can't save them (they would have to sign in as that person); closing then asks nothing and is not held up.
  useEffect(() => {
    if (!typedCounts || !auth.id) return;
    const ask = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [typedCounts, auth.id]);
  // Q56 = A (gate 3): the real side signs out after 15 minutes without a click or key (never the DEMO side). Not held up by
  // typed counts: they are kept for the same person (above). "Stay signed in on this computer" is forgotten too.
  const idleOut = useRef(null);
  const idleWarn = useIdleSignOut(!!(window.md && window.md.trial) && !!auth.id, () => { if (idleOut.current) idleOut.current(); });
  const idleNotice = idleWarn ? <div className="idle-notice" role="alert" data-testid="idle-notice">Signing out in 1 minute — press any key to stay</div> : null;
  const [nav, setNav] = useState(0);              // every menu click starts the screen afresh (e.g. Stock takes goes back to the list)
  const apply = (t) => { window.dispatchEvent(new Event("md:screen")); setNav(n => n + 1); setView(t.view); setPersonId(t.personId ?? null); setFilter(t.filter ?? null); if (t.itemId !== undefined) setItemId(t.itemId); setDrawer(false); if (t.view !== "count") setCountResult(null); scrollTo.current = t.scroll ?? 0; };
  const here = () => ({ view, filter, itemId, personId, scroll: contentRef.current ? contentRef.current.scrollTop : 0 });
  // push: opened from inside a screen (Back comes back here); otherwise the menu: a new path
  const goNow = (id, f = null, push = true, extra = {}) => { setTrail(t => push ? [...t, here()] : []); apply({ view: id, filter: f, personId: null, ...extra }); };
  const backNow = () => {
    const prev = trail[trail.length - 1];
    if (!prev) { if (view === "item") apply({ view: "where", filter }); else if (personId) setPersonId(null); return; }
    setTrail(trail.slice(0, -1)); apply(prev);
  };
  // F10.2: leaving with unsaved counts asks Save / Throw away / Keep counting
  const guard = (t) => { if (view === "count" && t.id !== "count" && typedCounts) { setDrawer(false); setLeaving(t); return true; } return false; };
  const go = (id, f = null, push = true) => { if (!guard({ id, f, push })) goNow(id, f, push); };
  const menu = (id) => { if (id === "count" && view !== "count") setCount(c => (c.q ? { ...c, q: "" } : c)); go(id, null, false); };   // Q98 = A: the search starts empty; typed counts stay
  const back = () => { if (!guard({ id: "back", back: true })) backNow(); };
  // B441 (Q97 = A): on Item list and Count a bag the top-bar box searches that list; the screens have no box of their own
  const listSearch = view === "items" ? { label: "Search items", placeholder: "Search items…", title: "By name or item number", value: (filter && filter.q) || "", onChange: (v) => setFilter(f => ({ ...(f || {}), q: v || undefined })) }
    : view === "library" && me ? { label: "Search the Library", placeholder: "Search the Library…", title: "Names, kind, date and the words inside files", value: (filter && filter.q) || "", onChange: (v) => setFilter(f => ({ ...(f || {}), q: v || undefined, list: v ? undefined : f?.list })), recents: recentSearches(me.id), onKeep: (v) => keepRecent(me.id, v) }
    : view === "count" ? { label: "Find in this list", placeholder: "Find in this list…", title: "Items in the place being counted", value: count.q, onChange: (v) => { setCount(c => ({ ...c, q: v })); setCountResult(null); } }
    : null;
  const openItem = (id) => { if (!guard({ id: "item", f: filter, push: true, extra: { itemId: id } })) goNow("item", filter, true, { itemId: id }); };
  const openPerson = (id) => { if (id) goNow("staff", null, true, { personId: id }); else back(); };
  const backRef = useRef(back); backRef.current = back;
  useEffect(() => { if (scrollTo.current != null && contentRef.current) { const y = scrollTo.current; scrollTo.current = null; requestAnimationFrame(() => { if (contentRef.current) contentRef.current.scrollTop = y; }); } });

  // B111: the drawer closes when the window becomes wide again
  useEffect(() => { const wide = () => { if (window.innerWidth > 720) setDrawer(false); }; window.addEventListener("resize", wide); return () => window.removeEventListener("resize", wide); }, []);
  // B269: the open drawer holds the keyboard: focus starts on its first entry, Tab goes round the menu and “Close the menu”
  // (never through the screen behind the grey cover), and on closing the cursor goes back where it was
  useEffect(() => {
    if (!drawer) return;
    const back = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const els = () => [...document.querySelectorAll(".shell .side button:not([disabled]), .shell .scrim")].filter(e => e.getClientRects().length > 0);
    const t = setTimeout(() => { const l = els(); if (l[0]) l[0].focus(); }, 0);
    const onKey = (e) => {
      if (e.key !== "Tab" || document.querySelector("[role=dialog]")) return;
      const l = els(); if (!l.length) return;
      const i = l.indexOf(document.activeElement);
      if (e.shiftKey ? i <= 0 : (i === -1 || i === l.length - 1)) { e.preventDefault(); l[e.shiftKey ? l.length - 1 : 0].focus(); }
    };
    window.addEventListener("keydown", onKey, true);
    return () => { clearTimeout(t); window.removeEventListener("keydown", onKey, true); if (back && back.isConnected && !document.querySelector("[role=dialog]")) back.focus(); };
  }, [drawer]);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") setDrawer(false);
      const mac = navigator.platform.startsWith("Mac");
      if ((mac ? e.metaKey : e.ctrlKey) && e.key === "\\") { e.preventDefault(); toggleFold(); }                    // B71: fold the menu
      // B110: Back never acts while a box is open or while typing in a field
      // B145: only fields that take typed text count as typing; a tick box, a choice or a button doesn't block Back
      const field = e.target instanceof Element ? e.target.closest("input, textarea, [contenteditable=true]") : null;
      const typing = !!field && !(field.tagName === "INPUT" && /^(checkbox|radio|button|submit|reset|range|color|file)$/i.test(field.type));
      if (((mac && e.metaKey && e.key === "[") || (!mac && e.altKey && e.key === "ArrowLeft")) && !e.defaultPrevented && !typing && !document.querySelector('[role="dialog"]')) { e.preventDefault(); backRef.current(); }   // B73: Back
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleFold]);

  // Every screen saves through here: the store door, and a red message if this computer couldn't save (F3.6).
  const save = useCallback(async (p) => {
    if (me && !can(me.level, "changeStock")) { toast("View level can look but not change anything.", "danger"); return null; }
    try { return await door.apply({ by: me ? me.id : "unknown", ...p }); }
    catch (e) { toast(e.message || "Not saved. Nothing was changed.", "danger"); return null; }
  }, [door, toast, me]);
  useEffect(() => { if (door && window.__mdTest) window.__mdTest.save = save; }, [door, save]);
  useEffect(() => { if (door) installSaveGuard(door); }, [door]);   // B37: one click saves once
  useEffect(() => { if (accounts) accounts.repairLockout().catch(() => {}); }, [accounts, tick]);   // B48: never nobody at Manage level

  // What the screens read: records from the door, joined by ID (R5).
  const data = useMemo(() => {
    if (!door) return null;
    const items = new Map(door.records("item").map(r => [r.id, r]));
    const locs = new Map(door.records("location").map(r => [r.id, r]));
    // B156: a line whose expiry isn't a real calendar date (e.g. 31 February, from another computer or an edited backup) is shown
    // with no expiry and marked, instead of breaking Overview, Store and bags and the item list
    const lines = door.records("line").filter(l => l.state === "Active").map(safeExpiry);
    // Places in the order of the June Overview: the Store first, then the bags by name. Archived places are left out.
    const locations = door.records("location").filter(l => l.state === "Active").sort((a, b) => (a.kind === "store" ? 0 : 1) - (b.kind === "store" ? 0 : 1) || String(a.name).localeCompare(String(b.name)));
    return {
      items, locs,
      inv: {
        lines: lines.filter(l => locs.get(l.locationId)?.state === "Active"),
        // archived lines, and lines in an archived place: shown only with "Show archived" (F7.1)
        archivedLines: door.records("line").filter(l => l.state !== "Active" || locs.get(l.locationId)?.state !== "Active").map(safeExpiry),
        items, locs, locations,
        categories: door.records("category").filter(c => c.state === "Active").sort((a, b) => String(a.name).localeCompare(String(b.name))),
        categoryName: (id) => String(door.get("category", id)?.name ?? ""),
      },
      source: {
        people: door.records("person").filter(p => p.state === "Active").map(p => ({ id: p.id, name: String(p.name), job: String(p.job) })),
        stock: lines.map(l => { const it = items.get(l.itemId) || {}; const lc = locs.get(l.locationId) || {}; return { id: l.id, item: String(it.name ?? "?"), location: String(lc.name ?? "?"), qty: Number(l.qty), unit: String(it.unit ?? ""), expiry: l.expiry ?? null }; }),
      },
    };
  }, [door, tick]);

  const nameOfLine = (id) => { const l = door && door.get("line", id); if (!l || !data) return "a line"; return `${data.items.get(l.itemId)?.name ?? "?"} in ${data.locs.get(l.locationId)?.name ?? "?"}`; };
  const describe = (c) => {
    if (c.recordType === "line" && c.op === "delta") return `${nameOfLine(c.recordId)}: ${Number(c.data.by) > 0 ? "+" : "−"}${Math.abs(Number(c.data.by))}`;
    if (c.recordType === "line" && c.op === "count") return `${nameOfLine(c.recordId)}: counted ${c.data.qty}`;
    return changeWords(c.recordType, c.op);   // B263: plain words
  };

  // B312: a line whose item waits for the Head Doctor (same name as a controlled drug) is never sent: its typed count is kept
  // (it can be saved once she has decided), the rest is saved
  const waitsHead = (lineId) => { const l = door && door.get("line", lineId); return !!(l && inventory && typeof inventory.sameDrugProblem === "function" && inventory.sameDrugProblem(String(l.itemId))); };
  const saveCounts = async () => {
    try {
      const typedIds = Object.keys(count.drafts).filter(id => String(count.drafts[id]).trim() !== "");
      const held = typedIds.filter(waitsHead);
      const ids = typedIds.filter(id => !held.includes(id));
      const itemsOf = (lineIds) => [...new Set(lineIds.map(id => String(door.get("item", String(door.get("line", id)?.itemId))?.name ?? "an item")))];
      const heldWords = (lineIds) => { const n = itemsOf(lineIds); return `${n.map(x => `“${x}”`).join(", ")} ${n.length === 1 ? "waits" : "wait"} for a doctor (Controlled drugs)`; };
      if (!ids.length && held.length) { toast(`Nothing was saved: ${heldWords(held)}. The count stays typed.`, "danger"); return false; }
      const places = new Set(ids.map(id => door.get("line", id)?.locationId));
      const notCounted = data.inv.lines.filter(l => places.has(l.locationId) && !ids.includes(l.id) && door.get("item", l.itemId)?.controlled !== true).length;
      const r = await inventory.saveCounts(me, Object.fromEntries(ids.map(id => [id, count.drafts[id]])));
      const keep = [...held, ...(Array.isArray(r.skipped) ? r.skipped.map(x => String(x.lineId)) : [])];
      setCount(c => ({ ...c, drafts: Object.fromEntries(Object.entries(c.drafts).filter(([id]) => keep.includes(id))) }));
      setCountResult(`Saved: ${r.changed} changed, ${r.same} the same${notCounted ? `, ${notCounted} not counted (left as they were, not set to 0)` : ""}${keep.length ? `. Not saved: ${heldWords(keep)}` : ""}.`);
      return keep.length === 0;
    } catch (e) { toast(String(e.message || e), "danger"); return false; }
  };

  if (diskFull) return <DiskFull />;                 // B275: a write failed: nothing else, no way to start the page again
  if (carry) return <CarryOver carry={carry} />;   // B237, B240: the older version's data first
  // B183: the real side's data couldn't be read, or is empty on a computer that was set up: never “Set up this computer”
  // B220: also when the store was found empty at opening on a computer that shares a folder (it is not refilled unasked)
  if (installed && window.md && window.md.trial && !startNew && (error || lost || (door && !door.records("person").length))) return <DataLost backend={backend} error={error} door={door} onFound={() => { if (door && !door.records("person").length) setStartNew(true); found(); }} />;
  if (error) return <div className="opening"><div><div className="mark"><Icon name="plus" stroke={2.4} /></div><b>The program couldn't open its data.</b><br />{error}</div></div>;
  if (!door || !data || !auth.ready) return <div className="opening" data-testid="opening"><div><div className="mark"><Icon name="plus" stroke={2.4} /></div>Opening…</div></div>;

  const demo = door.records("person").some(p => p.demo === true) || door.records("item").some(i => i.demo === true);
  // Signing out takes effect at once; forgetting "stay signed in" is saved after.
  // Typed counts belong to the person who typed them: signing out asks first (like leaving) and always clears them.
  // B272: while “Stay signed in” is being forgotten, the program window waits to close (main.cjs, at most 3 s), so closing the
  // program right after signing out never opens it signed in again
  // B321: main writes the sign-out down first, outside the database (a full disk or a screen that hangs can't lose it)
  const signOutNow = () => { markSignedOut(); setCount({ locationId: null, q: "", drafts: {} }); setCountResult(null); setAuth({ id: null, mustChange: false, ready: true }); setView("home"); setTrail([]);
    setToasts([]);   // B442: a message about one person's action never shows to the next person
    if (window.md && window.md.writing) window.md.writing(true);
    accounts.stay(null).catch(e => toast(String(e.message || e), "danger")).finally(() => { if (window.md && window.md.writing) window.md.writing(false); }); };
  const signOut = () => { if (typedCounts) { setLeaving({ id: "signout" }); return; } signOutNow(); };
  idleOut.current = () => { if (auth.id && typedCounts) { const id = auth.id, c = count; setKept(k => ({ ...k, [id]: c })); } signOutNow(); };
  const after = (t) => { if (t.id === "signout") signOutNow(); else if (t.back) backNow(); else goNow(t.id, t.f, t.push !== false, t.extra); };
  if (accounts.needsSetUp()) return <SetUp accounts={accounts} door={door} baseName={settings.baseName} demo={demo} onDone={(id) => setAuth({ id, mustChange: false, ready: true })} />;
  if (me && me.state === "Active" && auth.mustChange) return <>{idleNotice}<ChooseOwn accounts={accounts} person={me} proof={auth.proof} demo={demo} onDone={() => setAuth(a => ({ ...a, mustChange: false, proof: "" }))} onCancel={signOut} /></>;
  if (signedIn && needsMedicalCode(me)) return <>{idleNotice}<MedicalCode accounts={accounts} person={me} demo={demo} onDone={() => {}} onCancel={signOut} /></>;
  if (!signedIn) return <SignIn accounts={accounts} demo={demo} baseName={settings.baseName} onSignedIn={async (id, o) => {
    // B296: signed in; if "Stay signed in" can't be kept, a plain word (never the store's "Refused … Nothing was saved")
    if (o.stay && !o.mustChange) { try { await accounts.stay(id); markStayKept(); } catch { toast("Signed in. “Stay signed in” couldn't be kept on this computer: you sign in again next time.", "danger"); } }
    setAuth({ id, mustChange: o.mustChange, proof: o.proof, ready: true });
  }} />;

  const status = door.status();
  // F12.3 / F12.4: what waits for a doctor. Doctors see the count on the menu; everyone sees an unapproved emergency on Home.
  const waitingCd = register.waitingAll();
  const cdBadge = register.isDoctor(me.id) ? waitingCd.length : 0;
  const emergencies = waitingCd.filter(r => r.status === "emergency");
  // Q80: nurses' requests to make a drug controlled or not wait for a doctor (doctors see them on Home and under Controlled drugs)
  const clashes = (register.isDoctor(me.id) || mayChangeStock(me)) && typeof register.deleteClashes === "function" ? register.deleteClashes() : [];   // B509
  const markAsks = register.isDoctor(me.id) && typeof register.markRequests === "function" ? register.markRequests() : [];
  // F12.14: Management is told when there is no Head Doctor (Q80: doctors still mark drugs controlled; the Head Doctor's own work waits)
  const noHead = can(me.level, "changeLevels") && register.heads().length === 0 ? (register.doctors().length ? "choose" : "no-doctor") : false;
  // B280: every notice shown "for a week" is aged the same way: from the later of when it reached this computer and its own date
  // (a Mac with its clock set back can't hide them); state/alertAge.js
  const alerts = alertClock(door);
  const week = (e) => alerts.recent(e);
  // B48: Management is told (for a week) when the program had to give someone Manage level back
  const lockEv = can(me.level, "changeLevels") ? door.records("event").filter(e => e.what === "nobody was left at Manage level" && week(e)).sort((a, b) => Number(b.createdAt) - Number(a.createdAt))[0] : null;
  const lockout = lockEv ? String(door.get("person", String(lockEv.personId))?.name ?? "someone") : null;
  // B85 (Q47 = B): every computer shows, for a week, who set up another computer (someone could pick a name that isn't theirs)
  // B132: not the very first set-up (the person made on that same computer at set-up): that is the trial's first Management person, not a newcomer
  const allLog = door.log();
  const firstSetUp = (e) => { const pid = String(e.data.personId ?? e.by); return allLog.some(c => c.recordType === "person" && c.recordId === pid && c.op === "create" && c.by === "setup" && c.device === e.device); };
  // B203: counted from when the set-up reached this computer, never only from its own date (a clock set back hid it)
  const arrived = (e) => alerts.from(e);
  const newComputers = allLog.filter(e => e.recordType === "event" && e.data && e.data.what === "this computer set up" && e.device && e.device !== door.device() && !firstSetUp(e) && alerts.recent(e))
    .map(e => ({ key: e.messageId, name: String(door.get("person", String(e.data.personId ?? e.by))?.name ?? "Someone"), device: String(e.device), when: `${formatCalendarDate(todayIn(settings.timeZone, e.at), "long")}, ${formatTimeIn(e.at, settings.timeZone)}${arrived(e) - e.at > 864e5 ? ` (it arrived here ${formatCalendarDate(todayIn(settings.timeZone, arrived(e)), "long")}: that computer's date may be wrong)` : ""}` }));
  // B221: things made twice by computers that were apart, for Management (Settings › Backup and import has the same list)
  const duplicates = can(me.level, "changeSettings") ? findDuplicates({ location: door.records("location"), item: door.records("item"), person: door.records("person"), event: door.records("event") }).map(d => ({ ...d, text: dupText(door, d) })) : [];   // B316
  // B197: a limit of what the other computers accept from one computer is near (the store says which)
  // B193: changes in the folder claim this computer but weren't made here (a copied Mac): everyone at Manage level is told
  const sameName = can(me.level, "changeSettings") && typeof door.sameNameChanges === "function" ? Number(door.sameNameChanges()) || 0 : 0;
  const capWarnings = can(me.level, "changeSettings") && typeof door.capWarnings === "function" ? (door.capWarnings() || []).filter(w => !(w && w.limit === "same name")).map(w => typeof w === "string" ? w : String(w && (w.text ?? w.why ?? w.message) || "")).filter(Boolean) : [];
  // B116: Management and the Head Doctor see what was kept although made after someone lost the right, until checked
  const loss = lossChecks(door);
  const mayCheck = can(me.level, "changeSettings") || register.isHead(me.id);
  // B366 (final round 2): a bag archived while one of its lines still holds stock (it came in on another computer while the bag was being
  // archived): Management is told; for a controlled drug the Head Doctor too
  const archivedHeld = (() => {
    const head = register.isHead(me.id), manage = can(me.level, "changeSettings");
    if (!head && !manage) return [];
    const out = [];
    for (const bag of door.records("location")) {
      if (bag.kind !== "bag" || bag.state === "Active") continue;
      const held = door.records("line").filter(l => String(l.locationId) === bag.id && Number(l.qty) > 0).map(l => ({ l, it: door.get("item", String(l.itemId)) }))
        .filter(({ it }) => manage || (it && it.controlled === true));
      // B380 (final normal-use round 4): archived by a restore (its archive is part of a restore's save): said so, with what to do
      const arch = door.messages().find(m => m.recordType === "location" && m.recordId === bag.id && m.op === "archive" && m.at === Number(bag.changedAt));
      const rev = arch && typeof arch.save === "string" ? door.messages().find(m => m.save === arch.save && m.device === arch.device && m.recordType === "event" && m.data && m.data.what === "restored a backup") : null;
      const byRestore = rev ? { who: String(door.get("person", String(rev.by))?.name ?? "Someone"), made: typeof rev.data.made === "string" ? rev.data.made : "" } : null;
      if (held.length) out.push({ key: bag.id, bag: String(bag.name), byRestore, what: held.map(({ l, it }) => `${Number(l.qty)}${it && it.unit ? " " + String(it.unit) : ""} ${String(it ? it.name : "?")}`).join(", "), controlled: held.some(({ it }) => it && it.controlled === true), manage });
    }
    return out;
  })();
  const toCheck = mayCheck ? toCheckList(door, loss.list).map(x => ({ key: x.key, name: String(door.get("person", x.by)?.name ?? "Someone"), what: toCheckWords(door, x), why: x.why, when: `${formatCalendarDate(todayIn(settings.timeZone, x.at), "long")}, ${formatTimeIn(x.at, settings.timeZone)}` })) : [];
  // B379 (final normal-use round 4): the lines below zero, named (item and place), and Count opened on that line's place
  const belowLines = data.inv.lines.filter(l => Number(l.qty) < 0).map(l => { const it = data.items.get(l.itemId); return { key: l.id, locationId: String(l.locationId), place: String(data.locs.get(l.locationId)?.name ?? "a place"), text: `${String(it?.name ?? "an item")} in ${String(data.locs.get(l.locationId)?.name ?? "a place")}: ${Number(l.qty)}${it && it.unit ? " " + String(it.unit) : ""}` }; });
  const countAt = (locationId) => { setCount(s => ({ ...s, locationId, q: "" })); setCountResult(null); go("count"); };
  const checkOne = (key) => markChecked(register, me, key).then(() => toast("Marked as checked.", "success"), e => toast(String(e.message || e), "danger"));
  // B125: a doctor whose PIN was reset sees a red notice until she sets a new one
  const pinEv = typeof register.pinNotice === "function" && register.isDoctor(me.id) ? register.pinNotice(me.id) : null;
  const pinReset = pinEv ? { by: String(door.get("person", String(pinEv.createdBy))?.name ?? "someone"), when: `${formatCalendarDate(todayIn(settings.timeZone, Number(pinEv.createdAt)), "long")}, ${formatTimeIn(Number(pinEv.createdAt), settings.timeZone)}` } : null;
  // gate 3: the person is told when signing in as them was paused after wrong passwords (for a week)
  const signAlerts = typeof accounts.signInAlerts === "function" ? accounts.signInAlerts(me.id).filter(week) : [];
  // B317: "on this computer" or "on <name>'s computer"
  const signAlert = signAlerts.length ? { tries: Number(signAlerts[0].tries) || 5, when: `${formatCalendarDate(todayIn(settings.timeZone, Number(signAlerts[0].createdAt)), "long")}, ${formatTimeIn(Number(signAlerts[0].createdAt), settings.timeZone)}`, device: String(signAlerts[0].device ?? ""), where: signAlerts[0].device ? computerName(door, String(signAlerts[0].device)) : "a computer" } : null;   // B360: the store names the computer; unknown: neutral
  // B167: every wrong password (and, for a doctor, every wrong PIN) typed for this person in the last week, on any computer, is
  // shown to them: a slow guesser who stays under the pause is seen too
  const wrongPw = typeof accounts.wrongPasswordAlerts === "function" ? accounts.wrongPasswordAlerts(me.id).filter(week) : [];
  const wrongPin = typeof register.wrongPinAlerts === "function" && register.isDoctor(me.id) ? register.wrongPinAlerts(me.id).filter(week) : [];
  const at = (e) => `${formatCalendarDate(todayIn(settings.timeZone, Number(e.createdAt)), "long")}, ${formatTimeIn(Number(e.createdAt), settings.timeZone)}`;
  const wrongTries = wrongPw.length || wrongPin.length ? (() => { const latest = [...wrongPw, ...wrongPin].sort((a, b) => Number(b.createdAt) - Number(a.createdAt))[0]; return { pw: wrongPw.length, pin: wrongPin.length, last: at(latest), key: `${String(latest.id ?? "")}:${Number(latest.createdAt)}:${wrongPw.length}:${wrongPin.length}` }; })() : null;
  // B179 (Q64 = A): every doctor is told (for a week) when Management named a Head Doctor without a handover
  const headNote = register.isDoctor(me.id) && typeof register.headNotices === "function" ? register.headNotices().filter(week).map(e => ({ key: e.id, name: String(door.get("person", String(e.personId))?.name ?? "someone"), by: String(door.get("person", String(e.createdBy))?.name ?? "Management"), when: at(e) }))[0] ?? null : null;
  const confirmPin = (pin) => register.confirmPinNotice(me, pin).then(() => toast("Thank you: the notice is confirmed.", "success"), e => toast(String(e.message || e), "danger"));
  // B184 (Q63 = A): a doctor whose PIN on this computer is still the old short kind is asked to change it
  // B445 (Q101 = A): a doctor with no PIN on this computer is reminded on Home (the reset notice says it already after a reset)
  const noPin = register.isDoctor(me.id) && register.hasPin(me.id) === "none";
  const pinShort = typeof register.pinTooShort === "function" && register.isDoctor(me.id) && register.pinTooShort(me.id);
  // Q79: a moment in base time: the time alone today, else the date and time
  const whenShort = (at) => { const day = todayIn(settings.timeZone, Number(at)), t = formatTimeIn(Number(at), settings.timeZone); return day === today ? t : `${formatCalendarDate(day, "long")}, ${t}`; };
  // B166 (Q60 = A): a restore made on another computer waits here until Management takes it over or keeps this computer apart
  const restores = typeof door.waitingRestores === "function" ? door.waitingRestores().map(h => {
    const ms = new Set(h.messageIds); const parts = door.messages().filter(m => ms.has(m.messageId));
    const ev = parts.find(m => m.recordType === "event" && m.data && m.data.what === "restored a backup");
    // B263; B345 (hostile round 8): the same item and place words as the restoring computer's own preview ("Gauze in Bag 1"),
    // from the record here or else from the restore's own part (a record this computer doesn't hold yet)
    const nm = (t, id, data) => {
      const r = door.get(t, id) ?? (data && typeof data === "object" ? data : null);
      if (t === "line" && r) { const item = door.get("item", String(r.itemId))?.name, place = door.get("location", String(r.locationId))?.name; if (typeof item === "string") return typeof place === "string" ? `${item} in ${place}` : item; }
      const n = r && (typeof r.name === "string" ? r.name : null); return n ?? thingWords(t);
    };
    const what = parts.filter(m => m !== ev).slice(0, 12).map(m => restoreWords(m.op === "archive" ? "archives" : m.op === "restore" ? "brings back" : m.op === "create" ? "makes again" : "sets back", m.recordType, nm(m.recordType, m.recordId, m.data), m.data));   // B356
    // B377 (final normal-use round 4): this computer's own changes the restore didn't know that taking it over sets back (B246 design), named
    // before Yes: “Gauze swabs in Store: your restock of 5 is set back (11 → 10)”
    const whose = (x) => (x.by === me.id ? "your" : `${String(door.get("person", String(x.by))?.name ?? "someone")}'s`);
    const lose = (typeof door.restoreSetsBackHere === "function" ? door.restoreSetsBackHere(h.save, me.id) : []).map(x => setBackWords(x, nm(x.recordType, x.recordId, x.now), whose(x)));
    // B385 (final normal-use round 5): this computer's own work that taking it over keeps, on top of the restore (so the box adds up)
    const kept = (typeof door.restoreKeepsHere === "function" ? door.restoreKeepsHere(h.save, me.id) : []).map(x => keptWords(x, nm(x.recordType, x.recordId, x.now), whose(x)));
    // B387 (final normal-use round 5): every change made after the backup that the restore undoes, by whom and on which computer
    const undone = undoneWords((typeof door.restoreUndoes === "function" ? door.restoreUndoes(h.save, me.id) : []).map(x => ({ x, name: nm(x.recordType, x.recordId, x.now), who: x.by === me.id ? "your" : String(door.get("person", String(x.by))?.name ?? "someone"), where: computerName(door, x.device) })));
    // Q79 = A (B391, B392): work kept now that the rules will refuse after Yes (worked out like the set-back list), named so it can be done again
    const refuse = refusedAfterWords(door, (typeof door.restoreRefusesHere === "function" ? door.restoreRefusesHere(h.save, me.id) : []).map(x => ({ x, name: nm(x.recordType, x.recordId, x.now), who: x.by === me.id ? "your" : String(door.get("person", String(x.by))?.name ?? "someone"), where: computerName(door, x.device), when: whenShort(x.at) })));
    return { save: h.save, name: String(door.get("person", String(h.by))?.name ?? "Someone"), made: ev && typeof ev.data.made === "string" ? ev.data.made : "", records: h.records, what, more: Math.max(0, parts.length - 1 - what.length), device: h.device ? computerName(door, String(h.device)) : "", lose, kept, undone, refuse,
      unsure: typeof door.restoreUnsure === "function" ? door.restoreUnsure(h.save, me.id) : 0,   // B402
      // B403 (final normal-use round 7): records past the budget, still named: who made how many later changes, the number now and after
      unsureRecs: unsureWords((typeof door.restoreUnsureRecords === "function" ? door.restoreUnsureRecords(h.save, me.id) : []).map(r => ({ name: nm(r.recordType, r.recordId, r.now), now: r.now, after: r.after,
        who: r.who.map(w => ({ who: w.by === me.id ? "your" : String(door.get("person", String(w.by))?.name ?? "someone"), n: w.n, where: computerName(door, w.device) })) }))) };
  }) : [];
  const answerRestore = (save, yes) => (yes ? door.acceptRestore(me, save) : door.refuseRestore(me, save)).then(() => toast(yes ? "Restore taken over on this computer." : "Kept this computer apart from that restore. It is recorded.", "success"), e => toast(String(e.message || e), "danger"));
  // B170: a change made on this computer that the rules refused afterwards (e.g. the person had lost the right on another
  // computer) is not silently gone: its author and Management see it on Home for a week
  const mayManage = can(me.level, "changeSettings");
  // Q67 = A: the computers are apart because a restore was refused and not settled: a red note on every Home, saying who refused
  // whose restore; the restoring computer is told it can undo it, the refusing one that it can take it over in Settings
  const apart = typeof door.apartBecause === "function" ? door.apartBecause() : null;
  // Q71 = A: two people who archived (or lowered) each other while the computers were apart: neither counts; every Manage person decides
  const mutual = mayManage && typeof door.mutualArchives === "function" ? door.mutualArchives() : [];
  // Q74 = A: register lines this person witnessed that were saved as "witness to confirm": she confirms each with her password (doctor: PIN)
  const toConfirm = typeof register.witnessToConfirm === "function" ? register.witnessToConfirm(me.id).map(r => ({ id: r.line.id, what: `${({ opening: "Opening", in: "In", out: "Out", moved: "Moved", correction: "Correction" })[r.line.kind] ?? "Line"} ${Math.abs(Number(r.line.qty))} × ${String(door.get("item", String(r.line.itemId))?.name ?? "a controlled drug")}`, by: String((r.names && r.names.by) || door.get("person", String(r.line.createdBy))?.name || "someone"), when: `${formatCalendarDate(todayIn(settings.timeZone, r.at), "long")}, ${formatTimeIn(r.at, settings.timeZone)}`, reason: String(r.line.reason ?? "") })) : [];
  const confirmWitness = (id, pw) => register.confirmWitness(me, id, pw).then(() => toast("Confirmed: the register says “witnessed and confirmed”.", "success"), e => toast(String(e.message || e), "danger"));
  const witnessPin = register.isDoctor(me.id);
  const settleMutual = (key) => door.settleMutual(me, key).then(() => toast("Decided: both stay as they are. Every computer gets it.", "success"), e => toast(String(e.message || e), "danger"));
  // B378 (final normal-use round 4): a change refused because two people archived each other (Q71) is no longer a “do it again” note once
  // Management settled it (“Keep both as they are”) or a later change did
  const ownRefused = door.refused().filter(r => r.device === door.device() && (mayManage || r.by === me.id) && week(r) && !r.settled);
  // B241: another computer runs a different version of the program (the store sees it in the shared folder): a banner on Home
  // and an amber sharing light, for everyone, in plain words
  const versionWarn = (typeof door.versionProblems === "function" ? door.versionProblems() : []).map(v => {
    const who = v.device && v.device !== "?" ? computerName(door, v.device) : "Another computer";
    const Who = who.charAt(0).toUpperCase() + who.slice(1);
    // B317: an older copy of the program used on THIS computer is named so (never "update that computer" about this one)
    const own = !!v.device && v.device === door.device();
    if (own && v.kind !== "newer") return { key: v.kind + v.device, kind: v.kind, own: true, text: `An older copy of the program was used on this computer after the update: it wrote ${v.count} ${v.count === 1 ? "change" : "changes"}. Open only the new version on this computer.` };
    return { key: v.kind + v.device, kind: v.kind, text: v.kind === "newer"
      ? `${Who} runs a newer version of the program: ${v.count} of its ${v.count === 1 ? "change waits" : "changes wait"} here until this computer is updated. Update this computer, so that both run the same version.`
      : `${Who} wrote ${v.count} ${v.count === 1 ? "change" : "changes"} with an older version of the program after it had been updated (an old copy still in use there?). Update that computer and open only the new version, so that both run the same version.` };
  });
  const refusedHere = ownRefused.length ? ownRefused.slice(-3).reverse().map(r => ({ key: r.messageId, name: String(door.get("person", String(r.by))?.name ?? "someone"), what: changeWords(r.recordType, r.op), why: plainReason(r.why), when: `${formatCalendarDate(todayIn(settings.timeZone, Number(r.at)), "long")}, ${formatTimeIn(Number(r.at), settings.timeZone)}` })).concat(ownRefused.length > 3 ? [{ key: "more", more: ownRefused.length - 3 }] : []) : [];
  const entry = findEntry(view);
  // Q92 = A (7 Dec 2026): the top bar names the screen, never an item's (often long) name, so Sign out and the sync light never move;
  // the item's name shows once, as the page's own heading
  const title = view === "home" ? "Home" : view === "item" ? "Item" : entry ? entry.label : "";
  const nameOf = (t) => t.view === "home" ? "Home" : t.view === "item" ? String(door.get("item", t.itemId)?.name ?? "the item")
    : t.view === "staff" && t.personId ? String(door.get("person", t.personId)?.name ?? "Staff and training") : findEntry(t.view)?.label ?? "the last screen";
  const prev = trail[trail.length - 1];
  const crumb = view === "item" && prev && prev.view !== "item" && findEntry(prev.view) ? `${crumbOf(view)} › ${findEntry(prev.view).label}` : crumbOf(view);
  const backLabel = prev ? `Back to ${nameOf(prev)}` : view === "item" ? "Back to Store and bags" : "Back to Staff and training";
  // the item page and a profile draw their own Back; every other screen opened from another gets it here
  const ownBack = view === "item" || (view === "staff" && personId);
  // MD5 (F20.9, F20.8): who sees the Library, its menu shelf, its Home notices and its results in the top search
  const seesLibrary = maySeeLibrary(me), libManage = mayManageLibrary(me);
  const libActive = library.items.filter(i => i.state === "Active");
  const openFile = (i) => go("library", { folderId: String(i.folderId ?? ""), sel: i.id }, false);
  const libStars = seesLibrary ? libraryStore.stars(me.id) : [];
  const shelf = seesLibrary ? <PinnedShelf pinned={libActive.filter(i => i.pinned).sort((a, b) => (Number(a.pinOrder) || 0) - (Number(b.pinOrder) || 0))}
    stars={libStars.map(id => libActive.find(i => i.id === id)).filter(Boolean)} archived={libManage ? library.items.length - libActive.length : 0}
    onOpen={openFile} onArchived={() => go("library", { list: "archived" }, false)} /> : null;
  const libDue = libManage ? dueItems(library.items, today).length : 0;
  const libTwice = libManage ? libActive.flatMap(i => twoAtOnce(library.editions, i.id).map(x => ({ key: x.key, itemId: i.id, name: String(i.name), folderId: String(i.folderId ?? "") }))) : [];
  const findFiles = seesLibrary ? (q) => searchLibrary(library.rows.filter(r => r.item.state === "Active").map(r => ({ row: r, text: r.edition ? library.textOf(r.edition.id) : "" })), q, { today, timeZone: settings.timeZone, dateStyle: settings.dateStyle })
    .slice(0, 6).map(h => ({ id: h.row.item.id, name: String(h.row.item.name), sub: `${h.row.kind} · ${folderLabel(library.folders, String(h.row.item.folderId ?? ""))}`, folderId: String(h.row.item.folderId ?? "") })) : null;
  const openResult = (kind, hit) => {
    if (kind === "file") { go("library", { folderId: hit.folderId, sel: hit.id }); return; }
    if (kind === "person") { if (!guard({ id: "staff", push: true, extra: { personId: hit?.id ?? null } })) goNow("staff", null, true, { personId: hit?.id ?? null }); return; }
    const l = hit ? door.get("line", hit.id) : null;   // B67: a stock result opens its item page
    if (l) openItem(String(l.itemId)); else go("where");
  };
  return (
    <div className={`shell${drawer ? " drawer" : ""}${side.folded ? " folded" : ""}${resizing ? " resizing" : ""}`} style={{ "--side-w": `${side.folded ? 56 : side.w}px` }}>
      <ErrorBoundary part="The menu" resetKey={tick}><Sidebar hide={seesLibrary ? undefined : new Set(["library"])} shelf={shelf} view={view === "item" ? ([...trail].reverse().find(t => t.view === "items" || t.view === "where")?.view ?? "where") : view} badges={{ cd: cdBadge }} go={menu} baseName={settings.baseName} folded={side.folded} /></ErrorBoundary>
      {/* Q90 = A (7 Dec 2026): no fold button; the edge folds and opens the menu (and ⌘\ / Ctrl+\ still does) */}
      <div className={`sidegrip${resizing ? " dragging" : ""}`} role="separator" aria-orientation="vertical" aria-label={side.folded ? "Menu folded: drag right, or double-click, to open it" : "Menu width: drag; drag far left to fold it; double-click for the normal width"}
        title={`${side.folded ? "Drag right to open the menu" : "Drag to change the width; drag far left to fold the menu"} (${navigator.platform.startsWith("Mac") ? "⌘\\" : "Ctrl+\\"})`}
        aria-valuemin={180} aria-valuemax={320} aria-valuenow={side.folded ? 56 : side.w} data-testid="sidegrip"
        onPointerDown={grip} onDoubleClick={() => { window.dispatchEvent(new Event("md:screen")); setSide(s => ({ w: 220, folded: false })); }} tabIndex={0}
        onKeyDown={(e) => { if (e.altKey || e.metaKey || e.ctrlKey) return; /* B145: Alt+← stays Back */ if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); const right = e.key === "ArrowRight";
          // Q90 = A: by keyboard too: ← at the narrowest width folds, → on the folded strip opens it
          if (side.folded) { if (right) toggleFold(); return; } if (!right && side.w <= 180) { toggleFold(); return; }
          setSide(s => ({ ...s, w: Math.min(320, Math.max(180, s.w + (right ? 10 : -10))) })); } }} />
      {drawer ? <button type="button" className="scrim" aria-label="Close the menu" onClick={() => setDrawer(false)} /> : null}
      <div className="main">
        <header className="topbar">
          <button type="button" className="hamb" aria-label="Open the menu" aria-expanded={drawer} onClick={() => setDrawer(true)}><Icon name="menu" stroke={2} /></button>
          <div><div className="crumb">{crumb}{demo ? <span className="demo-crumb" data-testid="demo-crumb"> · DEMO DATA</span> : null}</div><h1>{title}</h1></div>
          <ErrorBoundary part="Search" resetKey={tick}><SearchBox key={nav} source={data.source} today={today} dateStyle={settings.dateStyle} onOpen={openResult} list={listSearch} findFiles={findFiles} /></ErrorBoundary>
          <div className="tb-right"><span className="who" data-testid="who"><span className="who-name">{String(me.name)}</span> · <span className="who-lvl">{String(me.level)}</span></span><button type="button" className="btn small" onClick={signOut}>Sign out</button><ErrorBoundary part="Sharing light" resetKey={tick}><SyncLight status={status} waiting={door.waiting()} describe={describe} timeZone={settings.timeZone} versionWarn={versionWarn} apart={heldWhileApart(door).length} /></ErrorBoundary></div>
        </header>
        <ErrorBoundary part="A notice" resetKey={tick}><Banners status={status} flags={door.flags()} nameOf={nameOfLine} timeZone={settings.timeZone} offlineClosed={offlineClosed} onCloseOffline={() => setOfflineClosed(true)} /></ErrorBoundary>
        <main className="content" id="content" ref={contentRef} tabIndex={-1}>
          {prev && !ownBack ? <div className="backbar"><button type="button" className="btn small backlink" data-testid="back" onClick={back}><Icon name="back" width={14} stroke={2} />{backLabel}</button></div> : null}
          <ErrorBoundary resetKey={`${view}|${nav}|${itemId}|${personId}`} onHome={() => go("home", null, false)}>
          {window.__mdTest && window.__mdTest.breakScreen === view ? <Broken /> : null}
          {view === "home" ? <Home go={go} libAccess={seesLibrary} libDue={libDue} libTwice={libTwice} today={today} baseName={settings.baseName} emergencies={emergencies.length} markAsks={markAsks} noHead={noHead} lockout={lockout} newComputers={newComputers} toCheck={toCheck} onChecked={checkOne} pinReset={pinReset} signAlert={signAlert} refusedHere={refusedHere} versionWarn={versionWarn} wrongTries={wrongTries} pinShort={pinShort} noPin={noPin} headNote={headNote} closed={closedTick >= 0 ? closedFor(me.id) : new Set()} onCloseNotice={(key) => closeNotice(me.id, key)} stockNote={can(me.level, "changeStock") && stockWhy(me) ? { key: String(me.profession ?? "none"), text: stockWhy(me) } : null} onConfirmPin={confirmPin} restores={restores} mayManage={mayManage} onRestore={answerRestore} apart={apart} apartHeld={apart && apart.here === "refused" ? heldWhileApart(door).length : 0} mutual={mutual} onSettleMutual={settleMutual} toConfirm={toConfirm} onConfirmWitness={confirmWitness} witnessPin={witnessPin} duplicates={duplicates} capWarnings={capWarnings} sameName={sameName} archivedHeld={archivedHeld} below={belowLines.length} clashes={clashes} belowLines={belowLines} onBelow={countAt} />
            : view === "overview" ? <Overview inv={data.inv} today={today} dateStyle={settings.dateStyle} open={(f) => go("where", f)} openItem={openItem} openItems={() => go("items")} />
            : view === "where" ? <StockList inv={data.inv} today={today} dateStyle={settings.dateStyle} filter={filter} setFilter={setFilter} openItem={openItem} me={me} store={inventory} toast={toast} openRegister={() => go("cd")} lossIds={loss.ids} />
            : view === "item" ? <ItemPage itemId={itemId} me={me} door={door} inv={data.inv} store={inventory} tick={tick} today={today} timeZone={settings.timeZone} dateStyle={settings.dateStyle} back={back} backLabel={backLabel} toast={toast} openRegister={() => go("cd")} register={register} countAt={countAt} />
            : view === "library" && seesLibrary ? <Library key={nav} store={libraryStore} model={library} door={door} me={me} filter={filter} setFilter={setFilter} today={today} timeZone={settings.timeZone} dateStyle={settings.dateStyle} toast={toast} />
            : view === "items" ? <ItemList inv={data.inv} door={door} me={me} today={today} dateStyle={settings.dateStyle} openItem={openItem} store={inventory} toast={toast} tick={tick} filter={filter} setFilter={setFilter} />
            : view === "count" ? <Count inv={data.inv} me={me} door={door} reg={register} toast={toast} dateStyle={settings.dateStyle} frozen={(itemId) => (typeof inventory.sameDrugProblem === "function" ? inventory.sameDrugProblem(String(itemId)) : null)} state={count} setState={(f) => { setCount(f); setCountResult(null); }} save={saveCounts} result={countResult} />
            : view === "takes" ? <StockTakes key={nav} door={door} me={me} store={inventory} tick={tick} timeZone={settings.timeZone} dateStyle={settings.dateStyle} toast={toast} typedCounts={typedCounts} />
            : view === "cd" ? <Register door={door} me={me} reg={register} lossIds={loss.ids} lossNotes={loss.notes} tick={tick} timeZone={settings.timeZone} dateStyle={settings.dateStyle} toast={toast} />
            : view === "staff" ? <Staff door={door} me={me} accounts={accounts} training={training} register={register} tick={tick} toast={toast} timeZone={settings.timeZone} dateStyle={settings.dateStyle} openId={personId} setOpenId={openPerson} backLabel={backLabel} />
            : view === "log" ? <Activity door={door} tick={tick} timeZone={settings.timeZone} dateStyle={settings.dateStyle} me={me} register={register} />
            : view === "settings" ? <Settings me={me} accounts={accounts} store={settingsStore} door={door} tick={tick} toast={toast} backups={backups} register={register} inventory={inventory} timeZone={settings.timeZone} dateStyle={settings.dateStyle} />
            : <Placeholder view={view} />}
          </ErrorBoundary>
        </main>
      </div>
      {leaving ? (
        <Dialog title="Counts not saved yet" onClose={() => setLeaving(null)} testid="leave-count" footer={<>
          <button type="button" className="btn" onClick={() => setLeaving(null)}>Keep counting</button>
          <button type="button" className="btn danger" onClick={() => { setCount(c => ({ ...c, drafts: {} })); const t = leaving; setLeaving(null); after(t); }}>Throw away</button>
          <button type="button" className="btn primary" onClick={async () => { const t = leaving; if (await saveCounts()) { setLeaving(null); after(t); } else setLeaving(null); }}>Save counts</button></>}>
          <p>You typed {typedCounts} {typedCounts === 1 ? "count" : "counts"} that {typedCounts === 1 ? "isn't" : "aren't"} saved yet.</p>
        </Dialog>
      ) : null}
      <Toasts items={toasts} drop={dropToast} />
      {idleNotice}
      {demo ? <span className="demo-mark">DEMO DATA</span> : null}
    </div>
  );
}

// Program tests only (window.__mdTest exists only in test mode): a screen that breaks, to prove the safe message (gate 8).
function Broken() { throw new Error("test: this screen broke on purpose"); }

// B156: a time zone the computer knows, or null
function validZone(z) {
  if (typeof z !== "string" || !z) return null;
  try { new Intl.DateTimeFormat("en", { timeZone: z }).format(0); todayIn(z); return z; } catch { return null; }
}
// B156: a line's expiry that isn't a real calendar date is set aside (kept as text in expiryBad) so no screen breaks on it
function safeExpiry(l) {
  const e = l.expiry;
  if (e === null || e === undefined || e === "" || (typeof e === "string" && isCalendarDate(e))) return l;
  let bad = ""; try { bad = typeof e === "string" || typeof e === "number" ? String(e) : JSON.stringify(e); } catch { bad = "?"; }
  return { ...l, expiry: null, expiryBad: bad.slice(0, 40) };
}

// The program window (Electron). The screens run with no access to the computer (sandbox, no Node),
// and the window never navigates away from the program's own files.
const { app, BrowserWindow, shell, dialog, ipcMain, Menu, protocol } = require("electron");
const fs = require("fs");
const path = require("path");
const os = require("os");

// Gate 6: in the installed program the test switches (MD_TEST, MD_USER_DATA, MD_APPDATA) are obeyed only for a throwaway folder
// in the computer's temporary folder, never for (or around) Danny's real folders. Any other value: the program does not start.
const real = (p) => { try { return fs.realpathSync(p); } catch { return path.resolve(p); } };
const within = (a, b) => a === b || a.startsWith(b + path.sep);
const REAL_FOLDERS = [app.getPath("userData"), path.join(app.getPath("appData"), "REACH Medical Suite – real trial")].map(real);
// B225: and nothing anywhere under it may lead elsewhere: no symbolic link, no file with a second name (hard link), nothing
// whose real place is outside it (a link one level down, e.g. IndexedDB → a real store, gave test mode on real data)
const CHROMIUM_OWN = /^Singleton(Lock|Cookie|Socket)$/;
const noWayOut = (top) => {
  const stack = [top]; let n = 0;
  while (stack.length) {
    const d = stack.pop();
    for (const e of fs.readdirSync(d)) {
      const p = path.join(d, e), st = fs.lstatSync(p);
      if (st.isSymbolicLink() && CHROMIUM_OWN.test(e)) continue;   // Chromium's one-copy-only marks (never followed, hold no data)
      if (st.isSymbolicLink() || ++n > 200000 || !within(fs.realpathSync(p), top)) return false;
      if (st.isDirectory()) stack.push(p); else if (st.nlink > 1) return false;
    }
  }
  return true;
};
const safeTestFolder = (p) => { try { const t = real(os.tmpdir()), r = fs.realpathSync(p); return r !== t && within(r, t) && !REAL_FOLDERS.some(f => within(r, f) || within(f, r)) && noWayOut(r); } catch { return false; } };
// B225: in every build (the real trial runs the unpacked one), MD_USER_DATA and MD_APPDATA are obeyed only for such a folder
const badTestFolder = () => ["MD_USER_DATA", "MD_APPDATA"].find(k => process.env[k] && !safeTestFolder(process.env[k]));
const refuseStart = (why) => { process.stderr.write(`REACH Medical Suite: ${why}\n`); app.exit(1); process.exit(1); };
{ const k = badTestFolder(); if (k) refuseStart(`${k} is for program tests and must be a folder in the temporary folder, with no link in it.`); }

// Test mode (program tests only): MD_TEST=1 gives the screens a stand-in server and test controls.
// It is never set when Danny or the nurses start the program.
// B91: in the installed program the test switch works only together with a separate data folder (never on real data).
const TEST_ASKED = process.env.MD_TEST === "1" && (!app.isPackaged || !!process.env.MD_USER_DATA);
// B76 (A7, Q34 = A): the real-data trial on this Mac. Its own data folder in the Mac's Library (never in the project or Git),
// no DEMO data, a red stripe. Started with `npm run trial` or the “REACH Medical Suite – real trial” app in ~/Applications.
// B79 (A10, Q3 = B): one program with a switch between DEMO and real data. The choice is kept in the DEMO side's folder
// (mode.json) and read here before anything opens; switching restarts the program. MD_TRIAL=1 always means real.
// Program tests only: a throwaway “Application Support” folder, so switching can be tested without touching real folders.
if (TEST_ASKED && process.env.MD_APPDATA) { app.setPath("appData", process.env.MD_APPDATA); app.setPath("userData", path.join(process.env.MD_APPDATA, app.getName())); }
const DEMO_DATA = app.getPath("userData");
const MODE_FILE = path.join(DEMO_DATA, "mode.json");
const readMode = () => { try { return JSON.parse(fs.readFileSync(MODE_FILE, "utf8")).mode === "real" ? "real" : "demo"; } catch { return "demo"; } };
const TRIAL = process.env.MD_TRIAL === "1" || (!process.env.MD_USER_DATA && readMode() === "real");
if (TRIAL) app.setPath("userData", path.join(app.getPath("appData"), "REACH Medical Suite – real trial"));
// A separate data folder (used by program tests, so they never touch the data of a program someone has open).
if (process.env.MD_USER_DATA) app.setPath("userData", process.env.MD_USER_DATA);
// Q70 = A (B227): real data opens only in the installed program. The unpacked program (npm start, npm run trial, the dev
// Electron, the old launcher in ~/Applications) never opens the real side: it shows a plain screen saying so (FileVaultGate,
// state "unpacked"), and its data folder is a throwaway one in the temporary folder, so nothing in the real trial's folder is
// opened, made or changed. The one exception is a program test: test mode with a throwaway folder (checked below; any other
// test-mode start on the real side does not start at all, B225).
const REAL_REFUSED = TRIAL && !app.isPackaged && process.env.MD_TEST !== "1";
const REFUSED_DIR = REAL_REFUSED ? fs.mkdtempSync(path.join(os.tmpdir(), "md-real-refused-")) : null;
if (REFUSED_DIR) app.setPath("userData", REFUSED_DIR);
// B229: one copy of the program per data folder. A second start ends here, before any other line runs (no carry-over, no
// file put right, nothing opened): app.quit() alone let the rest of this file run on the open copy's folder.
// B322: Chromium can't make its lock on a disk that is completely full either: then requestSingleInstanceLock() says "no" too.
// A small test write into the data folder tells the two apart: it fails only when the disk is full (or can't be written), and
// then the program says so in the computer's own message box instead of ending without a word.
const DISK_MSG = "This computer's disk is full or can't be written. Quit the program, free space, then open it again.";
const canWriteHere = (dir, size = 16384) => {
  const p = path.join(dir, `.md-space-check-${process.pid}`);
  try {
    fs.mkdirSync(dir, { recursive: true });
    const fd = fs.openSync(p, fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_TRUNC | (fs.constants.O_NOFOLLOW || 0), 0o600);
    try { const b = Buffer.alloc(Math.min(size, 1 << 20), 1); for (let left = size; left > 0; left -= b.length) if (fs.writeSync(fd, b, 0, Math.min(b.length, left)) !== Math.min(b.length, left)) throw new Error("short write"); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    return true;
  } catch { return false; } finally { try { fs.unlinkSync(p); } catch { /* none */ } }
};
if (!app.requestSingleInstanceLock()) {
  if (!canWriteHere(app.getPath("userData"))) {
    process.stderr.write(`REACH Medical Suite: ${DISK_MSG}\n`);
    // program tests read the words from stderr (a message box would wait for a click)
    if (!TEST_ASKED) try { dialog.showErrorBox("REACH Medical Suite can't open", DISK_MSG); } catch { /* the words are on stderr */ }
    app.exit(1); process.exit(1);
  }
  app.exit(0); process.exit(0);
}
// B182: test mode on the real side only with a throwaway data folder in the temporary folder (never the real trial's own folder):
// test mode gives the screens test controls and keeps the Developer Tools.
const given = (k) => (process.env[k] ? safeTestFolder(process.env[k]) : null);
const TEMP_DATA = given("MD_USER_DATA") ?? given("MD_APPDATA") === true;
const TEST = TEST_ASKED && (!TRIAL || TEMP_DATA === true);
// B225: test mode asked for on the real side without such a folder: the program doesn't start at all (it used to start
// without test mode; refusing leaves no way to reach real data with the test switch)
if (TEST_ASKED && TRIAL && !TEST) refuseStart("MD_TEST is for program tests: on the real side only with a throwaway folder in the temporary folder.");
if (process.env.MD_TEST === "1" && TRIAL && !TEST_ASKED) refuseStart("MD_TEST is for program tests: on the real side only with a throwaway folder in the temporary folder.");
// B182: every protection of the installed program also applies whenever real data is open, packaged or not (the real trial
// runs the unpacked program): no Developer Tools, no reload, a locked menu, no debugging or Chromium switches.
const HARDENED = app.isPackaged || (TRIAL && !TEST);

// Q57 = A (gate 5, data at rest): on a Mac the real side opens only on a disk that FileVault encrypts. Checked with
// `/usr/bin/fdesetup status` (no admin needed). Off, or not known: the screens show why and how to turn it on, and the real
// data is not opened (the DEMO side always works). Windows and Linux: not checked yet (BitLocker later).
// Program tests only (test mode, which never opens real data): MD_TEST_FILEVAULT=on|off|unknown stands in for the answer.
const fvForced = () => (TEST && /^(on|off|unknown)$/.test(process.env.MD_TEST_FILEVAULT || "") ? process.env.MD_TEST_FILEVAULT : null);
const fileVaultSays = (out) => /Decryption in progress/i.test(out) ? "off" : /FileVault is On\./.test(out) || /Encryption in progress/i.test(out) ? "on" : /FileVault is Off\./.test(out) ? "off" : "unknown";
let vault = null;   // the last answer on the real side
const checkVault = () => {
  if (REAL_REFUSED) return Promise.resolve(vault = { state: "unpacked" });          // Q70: the real side never opens here
  if (!TRIAL) return Promise.resolve({ state: "not-needed" });                       // the DEMO side
  if (process.platform !== "darwin") return Promise.resolve({ state: "not-checked" }); // Windows / Linux: BitLocker later
  const forced = fvForced(); if (forced) return Promise.resolve(vault = { state: forced });
  return new Promise((res) => require("child_process").execFile("/usr/bin/fdesetup", ["status"], { timeout: 10000, env: { PATH: "/usr/bin:/bin:/usr/sbin:/sbin" } },
    (err, out) => res(vault = { state: err ? "unknown" : fileVaultSays(String(out)) })));
};
const realMayOpen = () => !REAL_REFUSED && (!TRIAL || process.platform !== "darwin" || (!!vault && vault.state === "on"));
// B346 (hostile round 8): checked again while the real data is open: whenever a program window comes to the front, and every 5
// minutes. FileVault turned off meanwhile: the program's own files close at once (realOnly) and every window starts its page
// again, which shows the FileVault screen instead of the data. Nothing is asked then (counts typed but not saved are dropped: a
// "Keep counting" would keep the data open). A check that gets no answer (fdesetup failing once) keeps the last answer; the
// next check decides.
const VAULT_EVERY = TEST && /^\d{3,7}$/.test(process.env.MD_TEST_FV_EVERY || "") ? Number(process.env.MD_TEST_FV_EVERY) : 5 * 60 * 1000;
let vaultChecking = false, vaultClosing = false;
const recheckVault = async () => {
  if (!TRIAL || process.platform !== "darwin" || vaultChecking || !vault || vault.state !== "on") return;
  vaultChecking = true;
  const before = vault;
  try { await checkVault(); } catch { vault = before; } finally { vaultChecking = false; }
  if (!vault || vault.state === "unknown") vault = before;
  if (realMayOpen()) return;
  vaultClosing = true;
  for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed()) w.webContents.reload();
  setTimeout(() => { vaultClosing = false; }, 5000);
};
// the program's own files next to the real data (backups, the shared folder, the set-up mark) wait for the same answer
const realOnly = (fn) => (...a) => { if (!realMayOpen()) throw new Error(REAL_REFUSED ? "Real data opens only in the installed REACH Medical Suite (Applications)." : "The real data stays closed until FileVault is on."); return fn(...a); };
// Q56 = A (gate 3): program tests only: the idle sign-out in seconds instead of 15 minutes (MD_TEST_IDLE=<total ms>:<notice ms>)
// B424, B425 (Q85 = A): the program is translated (an Intel build on an Apple-chip Mac, under Rosetta): about 10 times slower. The
// screens say so in red on every screen. Program tests only: MD_TEST_TRANSLATED=1 shows it without a translated build.
const TRANSLATED = app.runningUnderARM64Translation === true || (TEST && process.env.MD_TEST_TRANSLATED === "1");
const TEST_IDLE = TEST && /^\d{3,7}:\d{3,7}$/.test(process.env.MD_TEST_IDLE || "") ? process.env.MD_TEST_IDLE : null;

// B122: the installed program refuses to start with a debugging switch. Electron's fuses (set when packaging, package.json
// › build.electronFuses) already switch off Node mode (ELECTRON_RUN_AS_NODE), NODE_OPTIONS and --inspect; there is no fuse for
// Chromium's --remote-debugging-port, so it is refused here, before anything opens. The one exception is a copy whose Node
// debugger really is running: that is only possible in a copy whose fuses were changed back (the program test's own copy), or
// in the unpacked program started from a terminal (where the program's own files could be edited anyway).
// B185: and any other switch typed on its command line (Chromium reads `--x` and `-x`, and `/x` on Windows): --no-sandbox,
// --disable-web-security, --proxy-server, --host-rules, --user-data-dir … none is needed to run the program.
const DEBUG_SWITCH = /^--(inspect|inspect-brk|inspect-port|inspect-publish-uid|debug|debug-brk|debug-port|remote-debugging-port|remote-debugging-pipe|remote-debugging-address|remote-allow-origins|js-flags)(=|$)/i;
// B226: more by name (every one of them on the command line is refused anyway, wherever it stands). Not checked by name in the
// program test's own copy (a Node debugger really running): its test harness adds some of them itself.
const MORE_SWITCHES = ["browser-subprocess-path", "gpu-cmd-prefix", "ppapi-plugin-launcher", "plugin-launcher", "wait-for-debugger", "wait-for-debugger-children", "disable-features", "enable-features", "disable-blink-features", "enable-blink-features", "user-agent", "proxy-auto-detect", "force-device-scale-factor", "single-process", "in-process-gpu", "no-zygote", "unsafely-treat-insecure-origin-as-secure", "disable-renderer-backgrounding"];
const CHROMIUM_SWITCHES = ["no-sandbox", "disable-web-security", "proxy-server", "proxy-pac-url", "proxy-bypass-list", "host-rules", "host-resolver-rules", "enable-logging", "log-file", "user-data-dir", "remote-allow-origins", "disable-site-isolation-trials", "ignore-certificate-errors", "disable-gpu-sandbox", "renderer-cmd-prefix", "utility-cmd-prefix", "gpu-launcher", "load-extension"];
let debuggerOn = false; try { debuggerOn = !!require("inspector").url(); } catch { /* none */ }
const switchLike = (a) => /^-/.test(a) || (process.platform === "win32" && /^\/[a-z]/i.test(a));
const harmless = (a) => /^-psn_\d+_\d+$/.test(a) || (debuggerOn && DEBUG_SWITCH.test(a));   // macOS's old process number; the test copy's debugger
if (HARDENED) {
  // B226: every entry but the program itself (argv[0]) and, in the unpacked program, the program's folder: a switch placed
  // before the folder (`electron --x <folder>`) is read by Chromium just the same
  const appDir = real(app.getAppPath());
  const args = process.argv.slice(1).filter(a => app.isPackaged || real(path.resolve(a)) !== appDir);
  const asked = args.some(a => DEBUG_SWITCH.test(a)) || ["remote-debugging-port", "remote-debugging-pipe", "inspect", "inspect-brk", "js-flags"].some(s => app.commandLine.hasSwitch(s));
  if (asked && !debuggerOn) { process.stderr.write("REACH Medical Suite does not start with a debugging switch.\n"); app.exit(1); process.exit(1); }
  const other = args.find(a => switchLike(a) && !harmless(a)) ?? CHROMIUM_SWITCHES.find(s => app.commandLine.hasSwitch(s)) ?? (debuggerOn ? undefined : MORE_SWITCHES.find(s => app.commandLine.hasSwitch(s)));
  if (other) { process.stderr.write(`REACH Medical Suite does not start with a switch on its command line (${String(other).slice(0, 60)}).\n`); app.exit(1); process.exit(1); }
}
// B186: the screens load from the program's own address (app://md/), not from file://, so a page can't read files on the computer
// MD5: libfile:// serves this computer's Library copies (read-only, by their hash) to the photo and video previews
protocol.registerSchemesAsPrivileged([{ scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true, codeCache: true } },
  { scheme: "libfile", privileges: { standard: true, secure: true, stream: true } }]);

// B187: what the program writes next to its data is readable by this user only (as the database already is): the backups
// folder 0700, every backup and the program's own small files 0600. Files made by an older version are put right at start.
const PRIVATE_DIR = 0o700, PRIVATE_FILE = 0o600;
const isLink = (p) => { try { return fs.lstatSync(p).isSymbolicLink(); } catch { return false; } };
const tighten = (p, mode) => { try { if (!isLink(p) && fs.existsSync(p)) fs.chmodSync(p, mode); } catch { /* not ours to change */ } };
// B324: the program's small files (carried.json, share.json, installed.json, mode.json) are written to <name>.tmp, flushed to
// disk, then renamed over the old one: a crash or a full disk leaves the old file or the new one, never an empty or torn one
// (writing in place left 0 bytes on a full APFS disk, a torn file on HFS+)
const writePrivate = (p, text) => {
  const tmp = p + ".tmp";
  try { fs.unlinkSync(tmp); } catch { /* none */ }
  const fd = fs.openSync(tmp, fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | (fs.constants.O_NOFOLLOW || 0), PRIVATE_FILE);
  try {
    try { fs.writeFileSync(fd, text); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    fs.renameSync(tmp, p);
  } catch (e) { try { fs.unlinkSync(tmp); } catch { /* none left */ } throw e; }
  tighten(p, PRIVATE_FILE);
  try { const d = fs.openSync(path.dirname(p), "r"); try { fs.fsyncSync(d); } finally { fs.closeSync(d); } } catch { /* the rename is on disk at the next flush */ }
};
// B324: a file whose loss would change who this computer is (share.json: its name in the shared folder; carried.json: when the
// older version's data was carried over) is kept twice: <name> and <name>.bak, each written as above. Reading takes the first
// that reads as an object; an empty or torn file is never taken as "nothing there".
const readObj = (p) => { try { const v = JSON.parse(fs.readFileSync(p, "utf8")); return v && typeof v === "object" && !Array.isArray(v) ? v : null; } catch { return null; } };
const readKept = (p) => readObj(p) ?? readObj(p + ".bak");
const writeKept = (p, v) => { const t = JSON.stringify(v); writePrivate(p, t); try { writePrivate(p + ".bak", t); } catch { /* the main copy is written */ } };

// B186: the screens' saved data (IndexedDB) belongs to the page's address. It was file:// up to version 143d8e6 and is app://md
// from then on, so this computer's data is carried over once. The old store is never changed or deleted.
// B237: carried over THROUGH CHROMIUM, never by copying folders: Chromium files each database under its page's address
// inside the store, so a copied folder held the data where app://md never looks (the store opened empty, the data lost).
// A hidden window on a file:// page reads the old database (messages, waiting-to-send marks, and the per-computer values:
// passwords, PINs, stay-signed-in) and hands it to main; the app://md page writes it into its own store, reads it back, and
// main writes the carried mark only when every count matches. If they don't, the program goes no further (a plain screen).
// It runs when the old store is there and (a) there is no carried mark, or (b) the mark was written by the folder copy of
// earlier versions (the store it made may be empty: repaired here), or (c) B240: the old store changed after the mark was
// written (an older version opened again): then the screens offer to carry the newer changes over (merge by message id).
// B229: never while the old store is open (an older version still running): its LOCK must be free.
const IDB = () => path.join(app.getPath("userData"), "IndexedDB");
const OLD_IDB = "file__0.indexeddb";
const OLD_DIR = () => path.join(IDB(), OLD_IDB + ".leveldb");
const CARRIED = () => path.join(app.getPath("userData"), "carried.json");
const HAD_OLD_DATA = fs.existsSync(OLD_DIR());
// whether a leveldb folder's LOCK is free: an exclusive, non-waiting open (macOS O_EXLOCK, which meets Chromium's lock)
const O_EXLOCK = process.platform === "darwin" ? 0x20 : 0;
const lockFree = (dir) => {
  const lock = path.join(dir, "LOCK");
  if (!fs.existsSync(lock) || !O_EXLOCK) return true;   // Windows: Chromium itself refuses a store another copy holds
  try { fs.closeSync(fs.openSync(lock, fs.constants.O_RDONLY | O_EXLOCK | (fs.constants.O_NONBLOCK || 0))); return true; } catch { return false; }
};
// B324: the copy (carried.json.bak) when carried.json itself can't be read
const readCarried = () => readKept(CARRIED()) ?? (fs.existsSync(CARRIED()) || fs.existsSync(CARRIED() + ".bak") ? {} : null);
// B320: when the older version's data was first carried over through Chromium (null: not yet)
const carriedAtOf = (c) => (c && c.via === "chromium" && Number.isFinite(Date.parse(String(c.carriedAt || ""))) ? String(c.carriedAt) : null);
// B240: what the old store looks like on disk (its data files: name, size, time), kept in the mark when carried
const oldPrint = () => { try { const d = OLD_DIR(); return fs.readdirSync(d).filter(n => /\.(ldb|log)$|^MANIFEST-/.test(n)).sort().map(n => { const st = fs.statSync(path.join(d, n)); return `${n}:${st.size}:${Math.round(st.mtimeMs)}`; }).join("|"); } catch { return ""; } };
const carryMode = () => {
  if (!HAD_OLD_DATA) return null;
  const c = readCarried();
  if (!c) return "first";
  if (c.via !== "chromium") return "repair";
  const p = oldPrint();
  return p !== c.print && p !== c.declined ? "check" : null;
};
const CARRY_MODE = carryMode();
let CARRY = !CARRY_MODE ? "none" : lockFree(OLD_DIR()) ? "ready" : "busy";   // "none" once carried (or declined) at this start
// the hidden page: a file of the program under file:// (so Chromium opens the old database). Pages under file:// are refused
// (B186) except while it loads: Chromium gives a page served by the program's own file handler no database at all.
const CARRY_PAGE = path.join(__dirname, "carry.html");
const FILES_REFUSED = () => new Response("Files on this computer are not opened by the program's pages.", { status: 403, headers: { "Content-Type": "text/plain" } });
const refuseFiles = () => { if (!protocol.isProtocolHandled("file")) protocol.handle("file", FILES_REFUSED); };
let carryRead = null, carryData = null;
const readOld = () => new Promise((resolve) => {
  try { protocol.unhandle("file"); } catch { /* not handled yet */ }
  const w = new BrowserWindow({ show: false, webPreferences: { preload: path.join(__dirname, "carry-preload.cjs"), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false, devTools: false } });
  let done = false, t = null;
  const on = (e, r) => { if (e.sender === w.webContents) finish(r && typeof r === "object" ? r : { error: "nothing came back" }); };
  function finish(r) { if (done) return; done = true; refuseFiles(); clearTimeout(t); ipcMain.removeListener("carry:old", on); try { if (!w.isDestroyed()) w.destroy(); } catch { /* gone */ } resolve(r); }
  ipcMain.on("carry:old", on);
  t = setTimeout(() => finish({ error: "reading it took too long" }), 30000);
  w.webContents.on("render-process-gone", () => finish({ error: "the page reading it stopped" }));
  w.loadFile(CARRY_PAGE).catch(() => { /* the answer comes through carry:old, or the time runs out */ });
});
const isList = (x) => Array.isArray(x);
// B274: the counts, and when they are enough for the mark (carry-check.cjs, shared with the unit tests)
const { oldCounts, carryOk } = require("./carry-check.cjs");
// what the screens learn: "none", or "ready" with the old data (and the mode), or "unreadable" with why
ipcMain.handle("carry:get", realOnly(async () => {
  if (CARRY !== "ready") return { state: CARRY };
  // before Chromium opens it for the first time, a plain copy of the old store is kept next to it (Chromium may set a store it
  // finds damaged aside; this copy is never opened or changed by the program)
  if (!carryRead && CARRY_MODE !== "check" && !fs.readdirSync(IDB()).some(n => n.startsWith(OLD_IDB + ".leveldb.kept-"))) {
    const to = OLD_DIR() + ".kept-" + Date.now();
    try { fs.cpSync(OLD_DIR(), to + ".part", { recursive: true, filter: (x) => path.basename(x) !== "LOCK" }); fs.renameSync(to + ".part", to); } catch { fs.rmSync(to + ".part", { recursive: true, force: true }); }
  }
  carryRead = carryRead || readOld();
  carryData = await carryRead;
  const o = carryData;
  if (o.error || (!o.none && !(isList(o.changes) && isList(o.outbox) && isList(o.metaKeys) && isList(o.metaVals) && o.metaKeys.length === o.metaVals.length)))
    return { state: "unreadable", mode: CARRY_MODE, why: String(o.error || "what came back was not a store").slice(0, 200) };
  return { state: "ready", mode: CARRY_MODE, data: o, counts: oldCounts(o) };
}));
// the screens' report after writing: the carried mark is written only when the counts match what was read here
ipcMain.handle("carry:done", realOnly((_e, r) => {
  if (CARRY !== "ready" || !carryData || carryData.error || !r || typeof r !== "object") return { ok: false };
  const prev = readCarried() || {}, want = oldCounts(carryData);
  if (TEST && process.env.MD_TEST_CARRY_SHORT === "1") want.changes += 1;   // program tests only: a carry-over that came over short
  const mark = (v) => { fs.mkdirSync(app.getPath("userData"), { recursive: true }); writeKept(CARRIED(), v); };
  const earlier = prev.via === "chromium" ? prev.earlier : (Object.keys(prev).length ? prev : undefined);
  // B320: the mark keeps the FIRST carry's time when it is written again (a B240 merge, a repair, a decline): the old program's
  // boundary never moves forward, so an old-form line dated after the first carry never gets the old program's rules
  const firstAt = carriedAtOf(prev) ?? new Date().toISOString();
  if (r.declined === true) { mark({ ...prev, via: "chromium", earlier, declined: oldPrint(), declinedAt: new Date().toISOString(), ...(carriedAtOf(prev) ? { carriedAt: carriedAtOf(prev) } : {}) }); CARRY = "none"; return { ok: true }; }
  // B274: messages, waiting marks and per-computer values must all match (only B240's merge counts messages alone)
  if (!carryOk(r, want, CARRY_MODE)) return { ok: false, want };
  mark({ via: "chromium", carriedAt: firstAt, ...(carriedAtOf(prev) ? { lastCarriedAt: new Date().toISOString() } : {}), counts: want, kind: r.kind === "merge" ? "merge" : r.kind === "fill" ? "fill" : "all", print: oldPrint(), earlier });
  CARRY = "none";
  return { ok: true };
}));

// B285: when this computer carried the older version's data over (the carried mark), as the old program's boundary for the
// rules: the old program's changes dated before it keep the rules they were made with. null when nothing was carried.
ipcMain.handle("carry:when", realOnly(() => {
  const at = carriedAtOf(readCarried());
  return at ? Date.parse(at) : null;
}));

// B183: this computer is set up. Kept by the program itself, outside the screens' database: if the database is later found
// empty or unreadable, the screens say so and offer the backups, instead of “Set up this computer”.
const INSTALLED = () => path.join(app.getPath("userData"), "installed.json");
// B230: and on the real side, anything this computer kept of having been set up: an older version's data, a backup in its
// backups folder (the real side's folder holds only real backups), or a shared folder it was given
// B271: only a backup that holds at least one change counts (a never-set-up real side has an empty nightly backup)
const holdsChanges = (p) => { let fd = null; try { fd = fs.openSync(p, "r"); const buf = Buffer.alloc(65536); const n = fs.readSync(fd, buf, 0, buf.length, 0); return /"messageId"\s*:/.test(buf.subarray(0, n).toString("utf8")); } catch { return false; } finally { if (fd !== null) try { fs.closeSync(fd); } catch { /* closed */ } } };
const hadBackups = () => { try { const d = path.join(app.getPath("userData"), "backups"); return fs.readdirSync(d).some(n => BACKUP_NAME.test(n) && isPlain(path.join(d, n)) && fs.statSync(path.join(d, n)).size > 0 && holdsChanges(path.join(d, n))); } catch { return false; } };
// B271: an older version's store counts only if it held changes (once carried over, carried.json says how many)
const hadOldChanges = () => { if (!HAD_OLD_DATA) return false; const c = readCarried(); return !(c && c.counts && Number(c.counts.changes) === 0); };
const hadShare = () => typeof readShare().folder === "string";
const installed = () => fs.existsSync(INSTALLED()) || (TRIAL && (hadOldChanges() || hadBackups() || hadShare()));
ipcMain.handle("installed:get", () => installed());
ipcMain.handle("installed:mark", realOnly(() => { if (!fs.existsSync(INSTALLED())) { fs.mkdirSync(app.getPath("userData"), { recursive: true }); writePrivate(INSTALLED(), JSON.stringify({ installedAt: new Date().toISOString() })); } return true; }));
ipcMain.handle("security:filevault", () => checkVault());

const DIST = path.resolve(__dirname, "..", "dist");
const START = "app://md/index.html";
// the one navigation allowed: the program starting its own page again (the error screen's “Start again”, B183's restore)
// B275: never after a failed write (a full disk): Chromium closes the database then, and a store opened again in the same
// session can come back empty at the next start, so the program must be quit and opened again
const startAgain = (url) => !storageBroken && (url === START || url === "app://md/");
// B275: a write of the screens' data failed (the screens say so through md:storage-failed). From then on no page of the program
// is loaded again in this session: any reload gets this plain page (no script, the database is never opened again), and
// closing the window quits the program.
let storageBroken = false;
const DISK_PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>REACH Medical Suite</title><style>body{font:16px -apple-system,system-ui,sans-serif;background:#F4F4F6;color:#1d1d1f;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0}div{background:#fff;border-radius:12px;padding:28px 32px;max-width:520px;box-shadow:0 1px 3px rgba(0,0,0,.12)}h1{font-size:20px;margin:0 0 12px}</style></head><body><div role="alert" data-testid="disk-full-page"><h1>The program has to be quit</h1><p>${DISK_MSG}</p><p>What was saved before is kept on this computer.</p></div></body></html>`;
// B321: "stay signed in" lives in the screens' database, which can't be written on a full disk (or by a screen that hangs while
// signing out): a sign-out could be lost and the next start open as that person. So main keeps its own record next to the data,
// built so that signing out never needs space (on a disk full to the last block APFS refuses even an empty file or a rename;
// removing a file still works):
// - stay-kept: made when "stay signed in" was saved after a sign-in; "stay signed in" is honoured at a start only while it is there;
// - a sign-out removes it FIRST (synchronously, the screen waits), and also leaves a signed-out mark when it can;
// - a failed write of the screens' data removes it too (never "stay signed in" at the next start);
// - marks-ready: made at the first start of this version, so a folder of an older version (or a new one) keeps its "stay signed
//   in" once, and a missing stay-kept after that always means "signed out".
const SIGNED_OUT = () => path.join(app.getPath("userData"), "signed-out");
const STAY_KEPT = () => path.join(app.getPath("userData"), "stay-kept");
const MARKS_READY = () => path.join(app.getPath("userData"), "marks-ready");
const syncDir = (p) => { try { const d = fs.openSync(path.dirname(p), "r"); try { fs.fsyncSync(d); } finally { fs.closeSync(d); } } catch { /* on disk at the next flush */ } };
function makeFile(p) { try { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.closeSync(fs.openSync(p, fs.constants.O_WRONLY | fs.constants.O_CREAT | (fs.constants.O_NOFOLLOW || 0), PRIVATE_FILE)); syncDir(p); return true; } catch { return false; } }
function dropFile(p) { try { fs.unlinkSync(p); syncDir(p); return true; } catch (e) { return !!e && e.code === "ENOENT"; } }
ipcMain.on("md:storage-failed", () => { storageBroken = true; dropFile(STAY_KEPT()); });
// B327 (hostile round 8): decided from the files at EVERY ask, never kept for the life of the program: on a Mac the program keeps
// running when its window is closed, and the window opened again from the Dock (or a page started again in the same program)
// asks again. A sign-out since then (stay-kept gone, signed-out there) or a failed write in this session means no; a sign-in with
// "stay signed in" since then (stay-kept made, signed-out gone) means yes.
// marks-ready (the first start of this version keeps an older folder's "stay signed in" once) is made once, at the start only.
let marksChecked = false;
const marksOnce = () => {
  if (marksChecked) return; marksChecked = true;
  if (!fs.existsSync(MARKS_READY()) && makeFile(MARKS_READY()) && !fs.existsSync(SIGNED_OUT())) makeFile(STAY_KEPT());
};
const stayOk = () => { marksOnce(); return !storageBroken && fs.existsSync(STAY_KEPT()) && !fs.existsSync(SIGNED_OUT()); };
ipcMain.on("md:signed-out", (e) => { const gone = dropFile(STAY_KEPT()); makeFile(SIGNED_OUT()); e.returnValue = gone; });
ipcMain.on("md:stay-kept", (e) => { e.returnValue = makeFile(STAY_KEPT()) && dropFile(SIGNED_OUT()); });
ipcMain.handle("md:stay-ok", () => stayOk());
// B323: whether this computer's disk is full where the data is. The screens ask when the database couldn't even be opened, to say
// "the disk is full" instead of a technical error.
// B328 (hostile round 8): only when a test write the size the database needs to open (8 MB) really fails: little free space
// alone is never taken as "full" (a damaged store on a nearly full disk gets the recovery screen with its backups).
const OPEN_NEEDS = 8 * 1024 * 1024;
ipcMain.handle("md:disk-low", () => !canWriteHere(app.getPath("userData"), OPEN_NEEDS));
ipcMain.handle("md:quit", () => { if (storageBroken) setTimeout(() => app.quit(), 50); return storageBroken; });
function createWindow() {
  const win = new BrowserWindow({
    width: 1240, height: 820, minWidth: 360, minHeight: 560,
    title: TRIAL ? "REACH Medical Suite – real trial" : "REACH Medical Suite",   // until the page loads; then the name from Settings (B61) via document.title
    backgroundColor: "#F4F4F6",
    show: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      backgroundThrottling: !(TEST && process.env.MD_TEST_HIDDEN === "1"),
      devTools: !HARDENED,                             // B91, B182: no Developer Tools in the installed program, nor on real data
      additionalArguments: [...(TRIAL ? ["--md-trial"] : []), ...(TRANSLATED ? ["--md-translated"] : []), ...(!app.isPackaged && !TEST ? ["--md-source"] : []), ...(TEST ? ["--md-test", ...(process.env.MD_TEST_OFFLINE === "1" ? ["--md-test-offline"] : []), ...(process.env.MD_TEST_EMPTY === "1" ? ["--md-test-empty"] : []), ...(TEST_IDLE ? [`--md-test-idle=${TEST_IDLE}`] : [])] : [])],
    },
  });
  // Program tests only: MD_TEST_HIDDEN=1 runs them with no window on screen, so they never get in the way of whoever uses the Mac
  if (!(TEST && process.env.MD_TEST_HIDDEN === "1")) win.once("ready-to-show", () => win.show());
  else if (app.dock) app.dock.hide();
  win.webContents.on("will-navigate", (e, url) => { if (!startAgain(url)) e.preventDefault(); });
  win.on("closed", () => { if (storageBroken) app.quit(); });   // B275: never a new window in this session
  // B278: the screen's process stopped (crashed, killed, out of memory): a plain message instead of a dead blank window, and the
  // program is started again (a new process, never the same database opened again in this session: B275) or quit
  let gone = false;
  win.webContents.on("render-process-gone", (_e, d) => {
    if (gone || (d && d.reason === "clean-exit") || win.isDestroyed()) return;
    gone = true;
    const fresh = !storageBroken;
    const detail = storageBroken ? DISK_MSG
      : "What was saved before is kept on this computer. Something you were typing or saving at that moment may not be: check it once the program is open again.";
    if (TEST) global.__mdGone = { reason: d && d.reason, at: Date.now(), asked: true };
    const box = { type: "warning", buttons: fresh ? ["Open the program again", "Quit"] : ["Quit"], defaultId: 0, cancelId: fresh ? 1 : 0, message: "The program's screen stopped", detail };
    (win.isDestroyed() ? dialog.showMessageBox(box) : dialog.showMessageBox(win, box)).then(({ response }) => {
      if (TEST) global.__mdGone.answer = response;
      if (fresh && response === 0) { if (!TEST) app.relaunch(); app.exit(0); }   // program tests start it again themselves
      else app.quit();
    }, () => app.quit());
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  // B182: even if something asks for them, the Developer Tools close at once where they are switched off
  if (HARDENED) win.webContents.on("devtools-opened", () => win.webContents.closeDevTools());
  // Saving a file the program made (F7 CSV): the computer asks where, with its own Save window.
  // In test mode it goes into the test data folder instead, so tests can read it back.
  win.webContents.session.on("will-download", (_e, item) => {
    if (TEST) { const dir = path.join(app.getPath("userData"), "downloads"); require("fs").mkdirSync(dir, { recursive: true }); item.setSavePath(path.join(dir, item.getFilename())); }
  });
  // B272: a sign-out still being written holds the window open (at most 3 s), so closing at once can't lose it
  let held = false;
  win.on("close", (e) => {
    if (held || !writing.has(win.webContents.id)) return;
    e.preventDefault(); held = true;
    const t0 = Date.now();
    const iv = setInterval(() => { if (!writing.has(win.webContents.id) || Date.now() - t0 > 3000) { clearInterval(iv); writing.delete(win.webContents.id); win.close(); if (quitting) app.quit(); } }, 20);
  });
  // F10.2: closing the program with counts typed but not saved asks first (the screen marks that it has some).
  win.webContents.on("will-prevent-unload", (e) => {
    if (vaultClosing) { e.preventDefault(); return; }   // B346: FileVault turned off: the data closes without a question
    const choice = dialog.showMessageBoxSync(win, { type: "question", buttons: ["Keep counting", "Close and throw them away"], defaultId: 0, cancelId: 0,
      message: "Counts not saved yet", detail: "You typed counts that aren't saved yet. Keep counting, then press Save counts." });
    if (choice === 1) e.preventDefault();   // close anyway
  });
  win.loadURL(START);
  return win;
}

// B79: the DEMO / real switch. Writes the choice, then restarts into it.
ipcMain.handle("mode:get", () => (TRIAL ? "real" : "demo"));
ipcMain.handle("mode:set", (_e, m) => {
  if (m !== "real" && m !== "demo") throw new Error("Not a mode.");
  if (process.env.MD_TRIAL === "1" || process.env.MD_USER_DATA) throw new Error("This copy was started for one kind of data only.");
  fs.mkdirSync(DEMO_DATA, { recursive: true }); writePrivate(MODE_FILE, JSON.stringify({ mode: m }));
  if (!TEST) app.relaunch();   // program tests start it again themselves (a restarted copy would run outside the test)
  app.exit(0);
});

// B79 (A10, Q1 = A): a shared folder (iCloud) as a stand-in for the server. Each computer appends its own change messages to
// its own file (<device>.changes) and reads everyone's. Only that file is ever written; only *.changes files are read.
// Passwords and PINs never go there (they are kept per computer, as before). The folder is chosen with the Mac's own window.
const SHARE_FILE = () => path.join(app.getPath("userData"), "share.json");
// B324: share.json is kept twice (share.json.bak): a share.json that can't be read never gives this computer a new name
// B329 (hostile round 8): the copy is kept in step. Whenever the two differ, the main file (when it reads) is written over the copy
// again: a copy whose write failed, or a crash between the two writes, left it one step older (also a share.json of an older
// version, which has no copy yet). A copy that can't be written in step is removed, so an older state (a folder that was
// forgotten, say) can never come back from it.
const syncShareCopy = (v) => {
  const bak = SHARE_FILE() + ".bak", t = JSON.stringify(v), b = readObj(bak);
  if (b && JSON.stringify(b) === t) return;
  try { writePrivate(bak, t); const back = readObj(bak); if (!back || JSON.stringify(back) !== t) throw new Error("copy not in step"); } catch { dropFile(bak); }
};
const readShare = () => {
  const v = readObj(SHARE_FILE()); if (v) { syncShareCopy(v); return v; }
  const b = readObj(SHARE_FILE() + ".bak");
  if (b) { try { writePrivate(SHARE_FILE(), JSON.stringify(b)); } catch { /* read from the copy next time too */ } return b; }
  return {};
};
const writeShare = (v) => { fs.mkdirSync(app.getPath("userData"), { recursive: true }); writePrivate(SHARE_FILE(), JSON.stringify(v)); syncShareCopy(v); };
const shareInfo = () => {
  const v = readShare();
  if (typeof v.device !== "string" || !/^mac-[0-9a-f]{10}$/.test(v.device)) { v.device = "mac-" + require("crypto").randomBytes(5).toString("hex"); writeShare(v); }
  const folder = typeof v.folder === "string" ? v.folder : null;
  return { device: v.device, folder: folder && fs.existsSync(folder) ? folder : null, chosen: folder };
};
const CHANGES = /^mac-[0-9a-f]{10}\.changes$/;
const PLACEHOLDER = /^\.(mac-[0-9a-f]{10}\.changes)\.icloud$/;     // iCloud keeps a file in the cloud until asked
ipcMain.handle("share:get", () => shareInfo());
ipcMain.handle("share:pick", realOnly(async (e) => {
  const win = BrowserWindow.fromWebContents(e.sender);
  const r = await dialog.showOpenDialog(win, { title: "Pick the shared folder", buttonLabel: "Use this folder", properties: ["openDirectory", "createDirectory"] });
  if (r.canceled || !r.filePaths[0]) return shareInfo();
  writeShare({ ...readShare(), folder: r.filePaths[0] });
  return shareInfo();
}));
if (TEST) ipcMain.handle("share:set", (_e, folder) => { if (folder && typeof folder !== "string") throw new Error("Not a folder."); writeShare({ ...readShare(), folder: folder || undefined }); return shareInfo(); });
ipcMain.handle("share:forget", () => { const v = readShare(); delete v.folder; writeShare(v); return shareInfo(); });
// B88: a link in the folder is never followed (it could point anywhere on this computer)
// B127: only plain files are read. A pipe, socket or device would block the program, so each is checked (without following
// links) before it is opened, opened so that it can't wait, and checked again once open.
const isPlain = (p) => { try { return fs.lstatSync(p).isFile(); } catch { return false; } };
const NB = fs.constants.O_NONBLOCK || 0, NOFOLLOW = fs.constants.O_NOFOLLOW || 0;
const MB = (n) => `${Math.ceil(n / 1e6).toLocaleString("en")} MB`;
const readPlain = (p, max, what) => {
  if (!isPlain(p)) throw new Error(`Only plain files ${what} are read.`);
  const fd = fs.openSync(p, fs.constants.O_RDONLY | NB | NOFOLLOW);
  try {
    const st = fs.fstatSync(fd);
    if (!st.isFile()) throw new Error(`Only plain files ${what} are read.`);
    if (st.size > max) throw new Error(`Too big to read: ${path.basename(p)} is ${MB(st.size)}; the most read ${what} is ${MB(max)}.`);   // B158, B188
    return fs.readFileSync(fd, "utf8");
  } finally { fs.closeSync(fd); }
};
// B127: the same limits as the program's reading side (packages/store/src/folderTransport.ts): one change at most 1,000,000
// characters on its line; one write at most 50,000,000 (the program sends its waiting changes in pieces under both).
// B158: one computer's file at most 64 MB is read (years of real use; a flood of made-up changes is not read).
const MAX_LINE = 1_000_000, MAX_WRITE = 50_000_000, MAX_SHARE_FILE = 64_000_000;
ipcMain.handle("share:list", realOnly(() => {
  const { folder } = shareInfo(); if (!folder) throw new Error("No shared folder.");
  const names = fs.readdirSync(folder);
  for (const n of names) { const m = PLACEHOLDER.exec(n); if (m && process.platform === "darwin") require("child_process").execFile("/usr/bin/brctl", ["download", path.join(folder, n)], () => {}); }
  // B350 (hostile round 9): a file iCloud keeps in the cloud for now (only its placeholder ".<name>.icloud" is here) is listed
  // under its own name: it is there, only not downloaded yet. Reading it says so (share:read) and the store reads it next time;
  // it is never taken as a removed file (whose changes this computer would copy into its own file).
  const out = names.filter(n => CHANGES.test(n) && isPlain(path.join(folder, n)));
  for (const n of names) { const m = PLACEHOLDER.exec(n); if (m && !out.includes(m[1]) && !fs.existsSync(path.join(folder, m[1])) && isPlain(path.join(folder, n))) out.push(m[1]); }
  return out;
}));
ipcMain.handle("share:read", realOnly((_e, name) => {
  const { folder } = shareInfo(); if (!folder) throw new Error("No shared folder.");
  if (typeof name !== "string" || !CHANGES.test(name)) throw new Error("Not a changes file.");
  const p = path.join(folder, name);
  if (isLink(p)) throw new Error("A link in the shared folder is not read.");
  // B350: only the iCloud placeholder is here: not downloaded yet (the store reads it at a later sync)
  if (!fs.existsSync(p) && isPlain(path.join(folder, "." + name + ".icloud"))) throw new Error(`${name} is still being downloaded from iCloud.`);
  return readPlain(p, MAX_SHARE_FILE, "in the shared folder");
}));
ipcMain.handle("share:append", realOnly((_e, text) => {
  const { folder, device } = shareInfo(); if (!folder) throw new Error("No shared folder.");
  if (typeof text !== "string" || text.length > MAX_WRITE || !text.split("\n").filter(Boolean).every(l => { try { const c = JSON.parse(l); return typeof c.messageId === "string" && typeof c.recordType === "string" && typeof c.op === "string" && l.length <= MAX_LINE; } catch { return false; } })) throw new Error("Not change messages.");
  const p = path.join(folder, device + ".changes");
  if (isLink(p)) throw new Error("This computer's file in the shared folder is a link: refused.");
  if (fs.existsSync(p) && !isPlain(p)) throw new Error("This computer's file in the shared folder is not a plain file: refused.");
  // B87: every write starts on a new line, even if the file lost its last line end (a crash, iCloud putting back an older copy)
  let lead = "";
  try { const st = fs.statSync(p); if (st.size > 0) { const fd = fs.openSync(p, fs.constants.O_RDONLY | NB | NOFOLLOW); const b = Buffer.alloc(1); fs.readSync(fd, b, 0, 1, st.size - 1); fs.closeSync(fd); if (b[0] !== 10) lead = "\n"; } } catch { /* a new file */ }
  const fd = fs.openSync(p, fs.constants.O_WRONLY | fs.constants.O_APPEND | fs.constants.O_CREAT | NOFOLLOW | NB, PRIVATE_FILE);   // B233: 0600
  try {
    if (!fs.fstatSync(fd).isFile()) throw new Error("This computer's file in the shared folder is not a plain file: refused.");
    try { fs.fchmodSync(fd, PRIVATE_FILE); } catch { /* a folder that keeps no modes */ }   // B233: an older, looser file put right
    fs.writeSync(fd, lead + (text.endsWith("\n") ? text : text + "\n"));
  } finally { fs.closeSync(fd); }
}));

// F13.1: backups on this computer (until the server keeps them): the program's backups folder, the last 30 nightly ones kept.
// Only names the program makes are accepted, so nothing outside the folder can be read or written.
const BACKUP_NAME = /^medical-suite-backup-\d{4}-\d{2}-\d{2}(-before-restore-\d{6}(-\d{1,3})?)?\.json$/;   // B30: -2, -3 … never overwrite
const NIGHTLY = /^medical-suite-backup-\d{4}-\d{2}-\d{2}\.json$/;
const MAX_BACKUP = 200_000_000;   // B188: far above a real backup (a few MB), so a runaway one can't fill the disk
const backupDir = () => { const d = path.join(app.getPath("userData"), "backups"); fs.mkdirSync(d, { recursive: true, mode: PRIVATE_DIR }); tighten(d, PRIVATE_DIR); return d; };
// B279: half-written backups (<name>.json.part) left by a backup that was interrupted (killed, crashed, the disk full): removed
// at start and after every backup. Only names the program makes, only plain files (never through a link).
const PART_NAME = /^medical-suite-backup-\d{4}-\d{2}-\d{2}(-before-restore-\d{6}(-\d{1,3})?)?\.json\.part$/;
const dropParts = (dir) => { try { for (const n of fs.readdirSync(dir)) if (PART_NAME.test(n) && isPlain(path.join(dir, n))) try { fs.unlinkSync(path.join(dir, n)); } catch { /* next time */ } } catch { /* no folder */ } };
const backupName = (name) => { if (typeof name !== "string" || !BACKUP_NAME.test(name)) throw new Error("Not a backup name."); return name; };
// B231: newest written first (never by the date in the name, which a wrong clock sets), with when each was written; a time
// later than now (written while the clock was ahead) counts as now
const writtenAt = (p) => { try { return Math.min(fs.statSync(p).mtimeMs, Date.now()); } catch { return 0; } };
ipcMain.handle("backups:list", realOnly(() => { const d = backupDir(); return fs.readdirSync(d).filter(n => BACKUP_NAME.test(n) && isPlain(path.join(d, n)))
  .map(name => ({ name, size: fs.statSync(path.join(d, name)).size, writtenAt: writtenAt(path.join(d, name)) })).sort((a, b) => b.writtenAt - a.writtenAt || b.name.localeCompare(a.name)); }));
ipcMain.handle("backups:save", realOnly((_e, name, text) => {
  backupName(name);
  if (typeof text !== "string") throw new Error("Not a backup.");
  const size = Buffer.byteLength(text, "utf8");
  if (size > MAX_BACKUP) throw new Error(`This backup is too big to save (${MB(size)}; the most is ${MB(MAX_BACKUP)}). Nothing was saved.`);
  const dir = backupDir(), tmp = path.join(dir, name + ".part");
  try { fs.unlinkSync(tmp); } catch { /* none */ }                                                   // B88: never written through a link
  const fd = fs.openSync(tmp, fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | NOFOLLOW, PRIVATE_FILE);
  try {
    try { fs.writeFileSync(fd, text); } finally { fs.closeSync(fd); }
    tighten(tmp, PRIVATE_FILE);
    fs.renameSync(tmp, path.join(dir, name));          // never a half-written backup
  } catch (e) { try { fs.unlinkSync(tmp); } catch { /* none left */ } throw e; }   // B279: a refused write leaves no .part
  dropParts(dir);   // B279: and one left by an interrupted backup (a crash, a kill) goes now
  // B172: the last 30 nightly backups by when they were written (never by the date in the name, which a wrong clock sets),
  // and never the one just written
  // B232: a write time later than now (the clock was ahead) counts as now, never as newer than now; and a backup made under
  // a clock that was ahead (written in the future, or named after tomorrow) is the first to go, so it can't push out the ones
  // written since the clock was put right (each new one used to delete the one before it)
  const now = Date.now(), tomorrow = new Date(now + 864e5).toISOString().slice(0, 10);
  const mtime = (n) => { try { return fs.statSync(path.join(dir, n)).mtimeMs; } catch { return 0; } };
  const wrongClock = (n) => mtime(n) > now + 600e3 || n.slice(21, 31) > tomorrow;
  const ranked = fs.readdirSync(dir).filter(n => NIGHTLY.test(n) && n !== name && isPlain(path.join(dir, n)))
    .sort((a, b) => Number(wrongClock(a)) - Number(wrongClock(b)) || Math.min(mtime(b), now) - Math.min(mtime(a), now) || b.localeCompare(a));
  for (const n of ranked.slice(29)) fs.unlinkSync(path.join(dir, n));
}));
ipcMain.handle("backups:read", realOnly((_e, name) => {
  backupName(name);
  const p = path.join(backupDir(), name);
  if (isLink(p)) throw new Error("A link in the backups folder is not read.");
  return readPlain(p, MAX_BACKUP, "in the backups folder");
}));

// Q73 = A (B253): the controlled-drug register printed or saved as a PDF. The screens make the page (plain HTML, every value
// escaped; state/registerPrint.js); here it is loaded into a hidden window with scripts switched off and either saved as a PDF
// (the Mac asks where; a footer "printed by … on …" with page numbers on every page) or sent to the computer's print window.
// Program tests: the PDF goes into the test data folder (downloads) and the print window is not opened.
const PRINT_NAME = /^controlled-drug-register-[a-z0-9-]{1,80}\.pdf$/;
const MAX_PRINT = 20_000_000;
const escHtml = (v) => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[c]);
ipcMain.handle("register:print", realOnly(async (e, how, html, footer, fileName) => {
  if (how !== "pdf" && how !== "print") throw new Error("Not a way of printing.");
  if (typeof html !== "string" || !html.startsWith("<!doctype html>") || html.length > MAX_PRINT) throw new Error("Not a page to print.");
  if (typeof footer !== "string" || footer.length > 300) throw new Error("Not a footer.");
  if (how === "pdf" && (typeof fileName !== "string" || !PRINT_NAME.test(fileName))) throw new Error("Not a file name.");
  const parent = BrowserWindow.fromWebContents(e.sender);
  const w = new BrowserWindow({ show: false, webPreferences: { javascript: false, sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false, devTools: false } });
  try {
    await w.loadURL("data:text/html;charset=utf-8;base64," + Buffer.from(html, "utf8").toString("base64"));
    if (TEST) global.__mdLastPrint = { how, html, footer, fileName };
    if (how === "print") {
      if (TEST) return { done: true };
      const r = await new Promise((res) => w.webContents.print({ silent: false, printBackground: true, landscape: true, footer }, (ok, why) => res({ ok, why })));
      return { done: r.ok === true, why: r.ok ? "" : String(r.why || "") };
    }
    const pdf = await w.webContents.printToPDF({ landscape: true, pageSize: "A4", printBackground: true, displayHeaderFooter: true,
      margins: { top: 0.4, bottom: 0.6, left: 0.4, right: 0.4 }, headerTemplate: "<div></div>",
      footerTemplate: `<div style="font-size:7pt;width:100%;text-align:center;color:#333;font-family:-apple-system,system-ui,sans-serif">${escHtml(footer)} · page <span class="pageNumber"></span> of <span class="totalPages"></span></div>` });
    let to;
    if (TEST) { const dir = path.join(app.getPath("userData"), "downloads"); fs.mkdirSync(dir, { recursive: true }); to = path.join(dir, fileName); }
    else {
      const r = await dialog.showSaveDialog(parent, { title: "Save the register as a PDF", defaultPath: path.join(app.getPath("documents"), fileName), filters: [{ name: "PDF", extensions: ["pdf"] }] });
      if (r.canceled || !r.filePath) return { done: false, why: "" };
      to = r.filePath;
    }
    fs.writeFileSync(to, pdf, { mode: PRIVATE_FILE });   // printed copies hold names: readable by this user only
    return { done: true, file: path.basename(to) };
  } finally { try { if (!w.isDestroyed()) w.destroy(); } catch { /* gone */ } }
}));

// MD5 (F20): the Library's files on this computer and in the shared folder
const libraryShelf = require("./library.cjs").register({ app, ipcMain, protocol, shell, dialog, BrowserWindow, realOnly, shareInfo, TEST });

// Gate 6: every page the program ever makes stays put: no navigating away, no new windows, no embedded pages, and no
// permission (camera, microphone, location …) except writing to the clipboard (Backup screen: “Copy the problems”).
app.on("web-contents-created", (_e, wc) => {
  wc.on("will-navigate", (e, url) => { if (!startAgain(url)) e.preventDefault(); });
  wc.on("will-attach-webview", (e) => e.preventDefault());
  wc.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: "deny" }; });
});
// Gate 6: the pages' Content-Security-Policy, sent with every page the program loads (on top of the one in index.html).
// B186: scripts only from the program itself, never made from text (no eval, no new Function); connections only to itself.
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: libfile:; media-src libfile:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'; frame-ancestors 'none'; worker-src 'self'";   // MD5: the PDF and words readers run as workers from the program's own files
const ALLOWED_PERMISSIONS = new Set(["clipboard-sanitized-write"]);
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".ico": "image/x-icon", ".woff": "font/woff", ".woff2": "font/woff2", ".ttf": "font/ttf", ".map": "application/json" };
const notThere = () => new Response("Not found.", { status: 404, headers: { "Content-Type": "text/plain" } });
// B186: app://md/<file> serves only the program's own built screens (apps/desktop/dist), with the CSP above
function serveApp(req) {
  let u; try { u = new URL(req.url); } catch { return notThere(); }
  if (u.host !== "md" || req.method !== "GET") return notThere();
  // B275: after a failed write no page of the program starts again in this session (a reload, Start again, a new window)
  if (storageBroken) return new Response(DISK_PAGE, { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": CSP, "Cache-Control": "no-store" } });
  let rel; try { rel = decodeURIComponent(u.pathname); } catch { return notThere(); }
  const file = path.resolve(DIST, "." + (rel === "/" ? "/index.html" : rel));
  if (!within(file, DIST) || file === DIST) return notThere();
  let body; try { body = fs.readFileSync(file); } catch {
    // B234: a page address that is no file of the program (no extension, e.g. after history.pushState and a reload) goes back
    // to the program's start page instead of a bare "Not found."
    if (!path.extname(rel)) return new Response(null, { status: 302, headers: { Location: START } });
    return notThere();
  }
  return new Response(body, { status: 200, headers: { "Content-Type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream", "Content-Security-Policy": CSP, "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store" } });
}

app.on("second-instance", () => {
  const [w] = BrowserWindow.getAllWindows();
  if (w) { if (w.isMinimized()) w.restore(); w.focus(); }
});
app.commandLine.appendSwitch("lang", "en-GB");   // D5.4: date boxes show day-month-year like the rest of the program, whatever the Mac's language
app.whenReady().then(() => {
  // B225: the throwaway folder is looked at again just before anything opens (nothing may have been linked in meanwhile)
  { const k = badTestFolder(); if (k) refuseStart(`${k} is for program tests and must be a folder in the temporary folder, with no link in it.`); }
  // B229: an older version of the program still has this computer's data open: nothing is copied or opened
  if (CARRY === "busy") {
    const msg = "An older version of REACH Medical Suite still has this computer's data open. Close it, then open this one again. Nothing was changed.";
    process.stderr.write(`REACH Medical Suite: ${msg}\n`);
    if (!TEST) dialog.showMessageBoxSync({ type: "warning", buttons: ["Close"], message: "The older version is still open", detail: msg });
    app.exit(0); return;
  }
  const { session } = require("electron");
  session.defaultSession.webRequest.onHeadersReceived((d, cb) => cb({ responseHeaders: { ...d.responseHeaders, "Content-Security-Policy": [CSP] } }));
  session.defaultSession.setPermissionRequestHandler((_wc, perm, cb) => cb(ALLOWED_PERMISSIONS.has(perm)));
  session.defaultSession.setPermissionCheckHandler((_wc, perm) => ALLOWED_PERMISSIONS.has(perm));
  protocol.handle("app", serveApp);
  libraryShelf.ready();
  refuseFiles();   // B186
  // B187: files an older version wrote with looser rights are put right
  try { const d = path.join(app.getPath("userData"), "backups"); if (fs.existsSync(d)) { tighten(d, PRIVATE_DIR); for (const n of fs.readdirSync(d)) tighten(path.join(d, n), PRIVATE_FILE); } } catch { /* nothing to put right */ }
  for (const f of [SHARE_FILE(), MODE_FILE, INSTALLED()]) tighten(f, PRIVATE_FILE);
  dropParts(path.join(app.getPath("userData"), "backups"));   // B279 (one copy per data folder: no backup is being written now)
  // B91, B182: the installed program's menu (and the real data's) has no Developer Tools and no reload (the edit menu keeps copy and paste)
  if (HARDENED) Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(process.platform === "darwin" ? [{ role: "appMenu" }] : []),
    { role: "fileMenu" }, { role: "editMenu" },
    { label: "View", submenu: [{ role: "resetZoom" }, { role: "zoomIn" }, { role: "zoomOut" }, { type: "separator" }, { role: "togglefullscreen" }] },
    { role: "windowMenu" },
  ]));
  checkVault().catch(() => {});   // Q57: the real side's first answer, before the screens ask
  marksOnce();                     // B321: before anything of this start can make a mark
  createWindow();
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  // B346: FileVault checked again while the real data is open
  app.on("browser-window-focus", () => { recheckVault().catch(() => {}); });
  if (TRIAL && process.platform === "darwin") setInterval(() => { recheckVault().catch(() => {}); }, VAULT_EVERY).unref?.();
});
// B272: which windows are still writing a sign-out, and whether the program was asked to quit meanwhile
const writing = new Set();
let quitting = false;
app.on("before-quit", () => { quitting = true; });
ipcMain.on("md:writing", (e, busy) => { if (busy === true) writing.add(e.sender.id); else writing.delete(e.sender.id); });
// Q70: the throwaway folder of an unpacked start on the real side goes with it
// (at the very end: Chromium still writes into it while quitting)
if (REFUSED_DIR) process.on("exit", () => { try { fs.rmSync(REFUSED_DIR, { recursive: true, force: true }); } catch { /* the temporary folder is emptied by the Mac */ } });
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });

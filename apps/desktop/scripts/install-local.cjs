// Danny (7 Dec 2026): "always install the latest Version on my Computer right away". After each Mac build, scripts/latest.cjs
// calls this with the new installer. It puts the program into /Applications on this Mac:
// - never while the program is open (Danny's copy is never quit for him): it then waits in the background for up to 24 hours
//   and installs as soon as he quits it;
// - B431 (7 Dec 2026): Danny quit and reopened within seconds; the first version needed 15–20 s after a quit, saw the program open
//   again and gave up for good. Now the new copy is prepared and checked while he works, the swap after a quit takes about 2 s,
//   and losing that race only means it goes in at the next quit;
// - the old copy goes to the Trash (recoverable), never deleted; the data folder is not touched (it lives in Application Support);
// - the new copy is checked (version, both chips) before the old one is moved; anything wrong: the old copy stays.
// Written to ~/Library/Logs/REACH Medical Suite install.log. MD_NO_INSTALL=1 skips it.
const fs = require("fs"); const path = require("path"); const os = require("os"); const { execFileSync, spawn } = require("child_process");
const NAME = "REACH Medical Suite";
// MD_INSTALL_DIR: only for the test, which installs into a scratch folder instead of Applications
const DIR = process.env.MD_INSTALL_DIR || "/Applications";
const APP = `${DIR}/${NAME}.app`;
const TRASH = process.env.MD_INSTALL_DIR ? path.join(DIR, ".Trash") : path.join(os.homedir(), ".Trash");
const LOG = path.join(os.homedir(), "Library/Logs", `${NAME} install.log`);
const POLL = Number(process.env.MD_INSTALL_POLL_MS || 2000);
const log = (s) => { const line = `${new Date().toISOString()} ${s}`; console.log(`install: ${s}`); try { fs.mkdirSync(path.dirname(LOG), { recursive: true }); fs.appendFileSync(LOG, line + "\n"); } catch { /* log only */ } };
const running = () => { try { return execFileSync("/usr/bin/pgrep", ["-f", `${APP}/Contents/MacOS/${NAME}`]).toString().trim() !== ""; } catch { return false; } };
const archs = (exe) => [...new Set(execFileSync("/usr/bin/file", ["-b", exe]).toString().split("\n")[0].match(/\b(x86_64|arm64)\b/g) || [])].sort().join(" ");
const versionOf = (app) => execFileSync("/usr/bin/defaults", ["read", path.join(app, "Contents/Info.plist"), "CFBundleShortVersionString"]).toString().trim();
const staged = (version) => `${DIR}/.${NAME} ${version} (installing).app`;

// copy the new program next to the old one (hidden) and check it; the old one is not touched
function prepare(dmg, version) {
  const m = fs.mkdtempSync(path.join(os.tmpdir(), "md-install-"));
  const next = staged(version);
  try {
    // only our own half-finished copies from earlier tries (hidden, named "(installing)")
    for (const n of fs.readdirSync(DIR)) if (n.startsWith(`.${NAME} `) && n.endsWith(" (installing).app")) fs.rmSync(path.join(DIR, n), { recursive: true, force: true });
    execFileSync("/usr/bin/hdiutil", ["attach", "-nobrowse", "-readonly", "-mountpoint", m, dmg]);
    try { execFileSync("/usr/bin/ditto", [path.join(m, `${NAME}.app`), next]); }
    finally { execFileSync("/usr/bin/hdiutil", ["detach", m]); }
    const v = versionOf(next), a = archs(path.join(next, "Contents/MacOS", NAME));
    if (v !== version || a !== "arm64 x86_64") { fs.rmSync(next, { recursive: true, force: true }); log(`refused: the copy is ${v} (${a}), not ${version} for both chips; the old program stays`); return false; }
    return true;
  } finally { fs.rmSync(m, { recursive: true, force: true }); }
}

// old program to the Trash, prepared copy in its place: two renames, only while the program is closed
function swap(version) {
  if (running()) return false;
  if (fs.existsSync(APP)) {
    const old = (() => { try { return versionOf(APP); } catch { return "old"; } })();
    fs.mkdirSync(TRASH, { recursive: true });
    const trash = path.join(TRASH, `${NAME} ${old} (replaced ${new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-")}).app`);
    log(`moving the old program ${old} to the Trash: ${path.basename(trash)}`);
    fs.renameSync(APP, trash);
  }
  fs.renameSync(staged(version), APP);
  log(`installed ${version} in Applications (Apple chip and Intel)`);
  return true;
}

const [, , mode, dmg, version] = process.argv;
if (process.env.MD_NO_INSTALL === "1") { console.log("install: skipped (MD_NO_INSTALL=1)"); process.exit(0); }
if (!dmg || !fs.existsSync(dmg) || !version) { console.error("install: usage: install-local.cjs now|wait <dmg> <version>"); process.exit(1); }
if (mode === "now") {
  // a newer build replaces an older one still waiting (only our own waiting installs)
  try { execFileSync("/usr/bin/pkill", ["-f", `${__filename} wait`]); } catch { /* none waiting */ }
  if (!running()) { if (prepare(dmg, version) && swap(version)) process.exit(0); }
  // open (or opened while copying): wait in the background (its own process, so the build can finish), with its own copy of the installer
  const keep = path.join(os.tmpdir(), `md-install-${version}.dmg`); fs.copyFileSync(dmg, keep);
  const child = spawn(process.execPath, [__filename, "wait", keep, version], { detached: true, stdio: "ignore", env: process.env }); child.unref();
  log(`the program is open: ${version} goes into Applications as soon as you quit it (waiting up to 24 hours)`);
} else if (mode === "wait") {
  const until = Date.now() + 24 * 3600e3;
  let ready = false;
  try { ready = prepare(dmg, version); } catch (e) { log(`failed to prepare ${version}: ${e.message}; the old program stays`); }
  fs.rmSync(dmg, { force: true });
  if (ready) {
    let missed = false;
    const tick = () => {
      if (Date.now() > until) { fs.rmSync(staged(version), { recursive: true, force: true }); log(`gave up waiting after 24 hours; ${version} not installed (it is in Latest Version)`); return; }
      if (running()) { setTimeout(tick, POLL); return; }
      setTimeout(() => {                                            // closed for a moment longer: really quit
        try { if (swap(version)) return; } catch (e) { log(`failed: ${e.message}; the old program stays`); return; }
        if (!missed) { missed = true; log(`the program was opened again right away; ${version} goes in at the next quit`); }
        setTimeout(tick, POLL);
      }, Math.min(1000, POLL));
    };
    tick();
  }
}

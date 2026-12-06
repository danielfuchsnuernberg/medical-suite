// Hostile round 3, attacker "program" (and the screen parts of B156, B158, B165, B167, B170): the real program, dev build.
// Every start uses a throwaway data folder in the temporary folder (never Danny's folders). Invented names only.
import { test, expect, _electron as electron } from "@playwright/test";
import path from "node:path"; import fs from "node:fs"; import os from "node:os";
import { spawn } from "node:child_process"; import { fileURLToPath } from "node:url"; import { createRequire } from "node:module";
import { signIn } from "./sign-in.mjs";
import { writeOldStore } from "./hostile5-oldstore.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const DESKTOP = path.join(ROOT, "apps/desktop");
const ELECTRON = createRequire(import.meta.url)("electron");   // the path of the dev Electron program
const PKG = path.join(DESKTOP, "release/mac-universal/REACH Medical Suite.app/Contents/MacOS/REACH Medical Suite");
const tmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));
let app = null, page = null;
test.setTimeout(120000);
test.afterEach(async () => { if (app) await app.close().catch(() => {}); app = null; });
async function launch(env, args = []) {
  app = await electron.launch({ args: [DESKTOP, ...args, ...((env && env.MD_TEST) === "1" ? ["-ApplePersistenceIgnoreState", "YES"] : [])], env: { ...process.env, MD_TEST: "", MD_TRIAL: "", MD_APPDATA: "", MD_USER_DATA: "", ...env } });
  page = await app.firstWindow(); await page.waitForLoadState("domcontentloaded");
  return page;
}
const close = async () => { if (app) await app.close().catch(() => {}); app = null; };
const ipc = (what, ...args) => page.evaluate(async ([w, a]) => { const [g, f] = w.split("."); try { return { ok: await window.md[g][f](...a) }; } catch (x) { return { err: String(x && x.message || x).replace(/^Error invoking remote method '[^']+': (Error: )?/, "") }; } }, [what, args]);
async function setUpReal(p, name = "Mara Example", pw = "pass-12345") {
  await p.getByLabel("Your name").fill(name); await p.getByLabel("New password", { exact: true }).fill(pw); await p.getByLabel("New password again").fill(pw);
  await p.getByRole("button", { name: "Set up and sign in" }).click(); await p.waitForSelector(".shell");
}
/** Settings › Sharing › Pick the shared folder, with the Mac's folder window answering `folder`. */
async function pickShare(folder) {
  await app.evaluate(({ dialog }, p) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [p] }); }, folder);
  await page.click('.side [data-view="settings"]');
  await page.getByTestId("share-pick").click();
  await expect(page.getByTestId("share-folder")).toHaveText(folder);
}
const devToolsInfo = () => app.evaluate(async ({ app, Menu, BrowserWindow }) => {
  const w = BrowserWindow.getAllWindows()[0];
  const items = []; const walk = (m) => { for (const i of m.items) { items.push(String(i.role || i.label || "")); if (i.submenu) walk(i.submenu); } }; walk(Menu.getApplicationMenu());
  w.webContents.openDevTools({ mode: "detach" });
  await new Promise(r => setTimeout(r, 800));
  return { isPackaged: app.isPackaged, devToolsPref: w.webContents.getLastWebPreferences().devTools, menu: items.filter(x => /dev|reload/i.test(x)), open: w.webContents.isDevToolsOpened() };
});

/** Starts the program itself (no Playwright), waits up to `ms`; whether it ended by itself, its exit code and output. */
function run(exe, args, env, ms) {
  return new Promise((res) => {
    const p = spawn(exe, args, { env: { ...process.env, MD_TEST: "", MD_APPDATA: "", ...env }, detached: true });
    let out = "", ended = false, code = null;
    p.stdout.on("data", d => (out += d)); p.stderr.on("data", d => (out += d));
    p.on("exit", (c) => { ended = true; code = c; });
    const done = () => { const byItself = ended; if (!ended) { try { process.kill(-p.pid, "SIGKILL"); } catch { /* gone */ } } setTimeout(() => res({ out, ended: byItself, code: byItself ? code : null }), 300); };
    const t = setTimeout(done, ms); p.on("exit", () => { clearTimeout(t); done(); });
  });
}

test("B182 real data on the unpacked program: no Developer Tools, no reload, no test mode without a throwaway folder", async () => {
  // the real trial's way of starting (MD_TRIAL=1, the dev Electron), on a throwaway folder
  await launch({ MD_TRIAL: "1", MD_USER_DATA: tmp("md-h3-trial-") });
  const info = await devToolsInfo();
  expect({ isPackaged: info.isPackaged, menu: info.menu, open: info.open }).toEqual({ isPackaged: false, menu: [], open: false });
  expect(await page.evaluate(() => ({ test: window.md.test, trial: window.md.trial, testControls: typeof window.__mdTest }))).toEqual({ test: false, trial: true, testControls: "undefined" });
  await close();
  // MD_TEST=1 with real data but a data folder outside the temporary folder: no test mode, no tools
  // (B225, round 4: the program now refuses to start at all, instead of starting without test mode)
  if (process.platform === "darwin") {
    const outside = fs.mkdtempSync("/tmp/md-h3-notemp-");
    try {
      const r = await run(ELECTRON, [DESKTOP], { MD_TEST: "1", MD_TRIAL: "1", MD_USER_DATA: outside }, 8000);
      expect({ ended: r.ended, code: r.code }).toEqual({ ended: true, code: 1 });
    } finally { fs.rmSync(outside, { recursive: true, force: true }); }
  }
  // program tests keep their tools only with a throwaway folder
  await launch({ MD_TEST: "1", MD_TRIAL: "1", MD_USER_DATA: tmp("md-h3-trialtest-") });
  expect((await devToolsInfo()).open).toBe(true);
});

test("B185 Chromium switches: real data on the unpacked program refuses them; nothing starts", async () => {
  const sws = ["--no-sandbox", "--disable-web-security", "--proxy-server=127.0.0.1:9", "--host-rules=MAP * 127.0.0.1", "--enable-logging", "--disable-features=RendererCodeIntegrity", "--user-data-dir=/tmp/x", "--remote-allow-origins=*", "-no-sandbox"];
  for (const sw of sws) {
    const r = await run(ELECTRON, [DESKTOP, sw], { MD_TRIAL: "1", MD_USER_DATA: tmp("md-h3-sw-") }, 8000);
    expect({ sw, ended: r.ended, code: r.code, said: /does not start/.test(r.out) }).toEqual({ sw, ended: true, code: 1, said: true });
  }
  const ok = await run(ELECTRON, [DESKTOP], { MD_TRIAL: "1", MD_USER_DATA: tmp("md-h3-sw-") }, 4000);   // without a switch it starts (and keeps running)
  expect({ ended: ok.ended, out: ok.out.slice(0, 300) }).toEqual({ ended: false, out: expect.any(String) });
});

test("B185 the installed program refuses Chromium switches too", async () => {
  test.skip(!fs.existsSync(PKG), "no packaged app built");
  for (const sw of ["--no-sandbox", "--disable-web-security", "--proxy-server=127.0.0.1:9", "--host-rules=MAP * 127.0.0.1", "--enable-logging", "--disable-features=X", "--user-data-dir=/tmp/x"]) {
    const r = await run(PKG, [sw], { MD_USER_DATA: tmp("md-h3-psw-") }, 8000);
    expect({ sw, ended: r.ended, code: r.code }).toEqual({ sw, ended: true, code: 1 });
  }
});

test("B186 the screens load from app://md: no file:// reads, eval and new Function refused, older data carried over", async () => {
  const d = tmp("md-h3-app-");
  await launch({ MD_TEST: "1", MD_USER_DATA: d });
  await signIn(page); await page.waitForSelector(".shell");
  expect(page.url()).toBe("app://md/index.html");
  const r = await page.evaluate(async () => {
    const xhr = (u) => new Promise(res => { try { const x = new XMLHttpRequest(); x.open("GET", u); x.onload = () => res("READ " + x.responseText.length); x.onerror = () => res("blocked"); x.send(); } catch (e) { res("blocked"); } });
    const f = async (u) => { try { const res = await fetch(u); return res.ok ? "READ " + (await res.text()).length : "status " + res.status; } catch { return "blocked"; } };
    return { fetchHosts: await f("file:///etc/hosts"), xhrHosts: await xhr("file:///etc/hosts"), outside: await f("app://md/../electron/main.cjs"), encoded: await f("app://md/%2e%2e/electron/main.cjs"), own: (await f("app://md/index.html")).startsWith("READ") };
  });
  expect(r).toEqual({ fetchHosts: "blocked", xhrHosts: "blocked", outside: "status 404", encoded: "status 404", own: true });
  // a script of the program itself (served from app://md like every other) tries eval and new Function: the page's CSP refuses
  // both (the test harness's own evaluate is exempt from CSP, so the probe runs as a page script)
  const probe = path.join(DESKTOP, "dist", "zz-h3-probe.js");
  fs.writeFileSync(probe, "window.__h3 = {}; try { window.__h3.eval = eval('1+1'); } catch (e) { window.__h3.eval = 'refused ' + e.name; } try { window.__h3.fn = new Function('return 2')(); } catch (e) { window.__h3.fn = 'refused ' + e.name; }");
  try {
    const ran = await page.evaluate(() => new Promise(res => { const s = document.createElement("script"); s.src = "./zz-h3-probe.js"; s.onload = () => res(window.__h3); s.onerror = () => res("not loaded"); document.head.appendChild(s); }));
    expect(ran).toEqual({ eval: "refused EvalError", fn: "refused EvalError" });
  } finally { fs.rmSync(probe, { force: true }); }
  // the data of an older version (kept under file://) comes along once
  await page.evaluate(async () => { const t = window.__mdTest; const me = t.door.records("person").find(p => p.level === "Manage"); await t.accounts.addPerson(me, { name: "Olla Carried", job: "Nurse", level: "Work" }); });
  const kept = await page.evaluate(async () => { const l = await window.__mdTest.backend.load(); return { changes: l.changes, outbox: l.outbox, meta: l.meta }; });
  await close();
  const idb = path.join(d, "IndexedDB");
  // as an older version left it: the data under file:// (B237: written by a file:// page, as the old program did; a renamed
  // app://md folder was no real old store), nothing under app://md
  fs.rmSync(path.join(idb, "app_md_0.indexeddb.leveldb"), { recursive: true, force: true });
  writeOldStore(d, kept);
  await launch({ MD_TEST: "1", MD_USER_DATA: d });
  await page.waitForFunction(() => window.__mdTest && window.__mdTest.door);
  expect(await page.evaluate(() => window.__mdTest.door.records("person").some(p => p.name === "Olla Carried"))).toBe(true);
  expect(fs.existsSync(path.join(idb, "file__0.indexeddb.leveldb"))).toBe(true);   // the old copy stays
});

test("B187 the backups folder is 0700, backups, share.json and the set-up mark 0600 (older loose files put right at start)", async () => {
  const d = tmp("md-h3-modes-"), share = tmp("md-h3-mshare-");
  fs.mkdirSync(path.join(d, "backups"), { mode: 0o755 }); fs.chmodSync(path.join(d, "backups"), 0o755);
  fs.writeFileSync(path.join(d, "backups", "medical-suite-backup-2026-01-01.json"), "", { mode: 0o644 });   // empty: a non-empty backup would count as proof of set-up (B230)
  fs.writeFileSync(path.join(d, "share.json"), "{}", { mode: 0o644 });
  await launch({ MD_TEST: "1", MD_TRIAL: "1", MD_USER_DATA: d });
  await setUpReal(page);
  const mode = (p) => (fs.statSync(path.join(d, p)).mode & 0o777).toString(8);
  expect({ dir: mode("backups"), old: mode("backups/medical-suite-backup-2026-01-01.json"), share: mode("share.json") }).toEqual({ dir: "700", old: "600", share: "600" });
  expect((await ipc("share.set", share)).err).toBeUndefined();
  expect((await ipc("backups.save", "medical-suite-backup-2026-01-02.json", "{}")).err).toBeUndefined();
  await page.waitForTimeout(500);
  expect({ dir: mode("backups"), made: mode("backups/medical-suite-backup-2026-01-02.json"), share: mode("share.json"), mark: mode("installed.json") }).toEqual({ dir: "700", made: "600", share: "600", mark: "600" });
});

test("B188 B158 the program's file handling refuses wrong types and oversized files with a plain message", async () => {
  const d = tmp("md-h3-ipc-"), share = tmp("md-h3-ishare-");
  await launch({ MD_TEST: "1", MD_TRIAL: "1", MD_USER_DATA: d });
  await setUpReal(page);
  const ok = "medical-suite-backup-2026-01-01.json";
  expect(await ipc("backups.save", [ok], "{}")).toEqual({ err: "Not a backup name." });
  expect(await ipc("backups.save", 5, "{}")).toEqual({ err: "Not a backup name." });
  expect(await ipc("backups.save", ok, { a: 1 })).toEqual({ err: "Not a backup." });
  expect(await ipc("backups.read", [ok])).toEqual({ err: "Not a backup name." });
  const big = await page.evaluate(async (n) => { try { await window.md.backups.save(n, "x".repeat(201_000_000)); return "saved"; } catch (e) { return String(e.message).replace(/^Error invoking remote method '[^']+': (Error: )?/, ""); } }, "medical-suite-backup-2026-01-03.json");
  expect(big).toMatch(/^This backup is too big to save \(201 MB; the most is 200 MB\)\. Nothing was saved\.$/);
  expect(fs.existsSync(path.join(d, "backups", "medical-suite-backup-2026-01-03.json"))).toBe(false);
  fs.mkdirSync(path.join(d, "backups", "medical-suite-backup-2026-06-06.json"), { recursive: true });
  expect(await ipc("backups.read", "medical-suite-backup-2026-06-06.json")).toEqual({ err: "Only plain files in the backups folder are read." });
  await pickShare(share);
  expect(await ipc("share.read", ["mac-aaaaaaaaaa.changes"])).toEqual({ err: "Not a changes file." });
  // B158: one computer's file over 64 MB is not read; Settings › Sharing names it
  const flood = path.join(share, "mac-aaaaaaaaaa.changes");
  fs.writeFileSync(flood, ""); fs.truncateSync(flood, 65_000_000);
  expect((await ipc("share.read", "mac-aaaaaaaaaa.changes")).err).toBe("Too big to read: mac-aaaaaaaaaa.changes is 65 MB; the most read in the shared folder is 64 MB.");
  await page.evaluate(() => window.__mdTest.door.sync());
  await page.click('.side [data-view="settings"]');
  await expect(page.getByTestId("share-unread")).toContainText("another computer: Too big to read");   // B263 (round 5): computers by name, never their ids
});

test("B183 a damaged data store on a computer that was set up: no “Set up this computer”, the backups are offered and restore it", async () => {
  const d = tmp("md-h3-cor-");
  await launch({ MD_TEST: "1", MD_TRIAL: "1", MD_USER_DATA: d });
  await expect(page.getByRole("heading", { name: "Set up this computer" })).toBeVisible();   // a new computer: set up (as before)
  await setUpReal(page, "Mara Example");
  const made = await page.evaluate(async () => { const t = window.__mdTest; const me = t.door.records("person")[0]; await t.accounts.addPerson(me, { name: "Rita Kept", job: "Nurse", level: "Work" }); return t.backups.nightly(); });
  expect(made).toMatch(/^medical-suite-backup-\d{4}-\d{2}-\d{2}\.json$/);
  await page.waitForTimeout(500);
  await close();
  const idb = path.join(d, "IndexedDB");
  for (const f of fs.readdirSync(idb, { recursive: true }).map(n => path.join(idb, n)).filter(f => fs.statSync(f).isFile() && /(\.ldb|\.log|MANIFEST-\d+)$/.test(f))) {
    const b = fs.readFileSync(f); for (let i = 0; i < b.length; i += 7) b[i] ^= 0x5a; fs.writeFileSync(f, b);
  }
  await launch({ MD_TEST: "1", MD_TRIAL: "1", MD_USER_DATA: d });
  await expect(page.getByTestId("data-lost")).toBeVisible({ timeout: 20000 });
  await expect(page.getByText("This computer's data couldn't be read")).toBeVisible();
  expect(await page.getByRole("heading", { name: "Set up this computer" }).count()).toBe(0);
  await expect(page.getByTestId("data-lost-pick")).toHaveValue(made);
  await page.getByTestId("data-lost-restore").click();
  await expect(page.getByTestId("data-lost-why")).toHaveText("Tick the box to confirm. Nothing was changed.");
  await page.getByRole("checkbox").check();
  await page.getByTestId("data-lost-restore").click();
  // back: the people of the backup; a Manage-level person from it chooses a new password (passwords are never in a backup)
  await page.waitForFunction(() => window.__mdTest && window.__mdTest.door && window.__mdTest.door.records("person").length > 0, null, { timeout: 20000 });
  expect((await page.evaluate(() => window.__mdTest.door.records("person").map(p => p.name))).sort()).toEqual(["Mara Example", "Rita Kept"]);
  await expect(page.getByRole("heading", { name: "Set up this computer" })).toBeVisible();
  expect(await page.getByTestId("data-lost").count()).toBe(0);
});

test("B165 every start checks the saved shared folder before connecting it (here: it now holds another computer's own set-up)", async () => {
  const d = tmp("md-h3-rs-"), share = tmp("md-h3-rshare-");
  await launch({ MD_TEST: "1", MD_TRIAL: "1", MD_USER_DATA: d });
  await setUpReal(page, "Mara Example");
  await pickShare(share);
  await page.evaluate(() => window.__mdTest.door.sync());
  const app0 = await page.evaluate(() => window.__mdTest.door.messages()[0].app);
  await close();
  await launch({ MD_TEST: "1", MD_TRIAL: "1", MD_USER_DATA: d });
  await page.waitForFunction(() => window.__mdTest && window.__mdTest.door);
  expect(await page.evaluate(() => !!window.__mdTest.door.transport())).toBe(true);   // a good folder is connected at start, as before
  await close();
  // meanwhile another computer, set up on its own, wrote into the same folder
  fs.writeFileSync(path.join(share, "mac-bbbbbbbbbb.changes"), JSON.stringify({ messageId: "h3-other-setup-1", at: Date.now() - 60000, by: "setup", app: app0, recordType: "person", recordId: "h3-other-person", op: "create", data: { name: "Other Setup (DEMO)", job: "", level: "Manage" }, device: "mac-bbbbbbbbbb" }) + "\n");
  const before = fs.readdirSync(share).filter(n => n !== "mac-bbbbbbbbbb.changes").map(n => fs.statSync(path.join(share, n)).size);
  await launch({ MD_TEST: "1", MD_TRIAL: "1", MD_USER_DATA: d });
  await page.waitForFunction(() => window.__mdTest && window.__mdTest.door);
  expect(await page.evaluate(() => !!window.__mdTest.door.transport())).toBe(false);
  await page.evaluate(async () => { const t = window.__mdTest; await t.accounts.addPerson(t.door.records("person").find(p => p.name === "Mara Example"), { name: "Pat Later", job: "Nurse", level: "Work" }); await t.door.sync(); });
  expect(await page.evaluate(() => window.__mdTest.door.records("person").some(p => p.name === "Other Setup (DEMO)"))).toBe(false);   // nothing mixed in
  expect(fs.readdirSync(share).filter(n => n !== "mac-bbbbbbbbbb.changes").map(n => fs.statSync(path.join(share, n)).size)).toEqual(before);   // nothing written
  await signIn(page, "Mara Example", "pass-12345"); await page.waitForSelector(".shell");
  await page.click('.side [data-view="settings"]');
  await expect(page.getByTestId("share-start-problem")).toContainText("already holds another computer's own data");
});

test("B156 a base time zone that doesn't exist and an expiry of 31 February: sign-in and the stock screens still work", async () => {
  const d = tmp("md-h3-bad-");
  await launch({ MD_TEST: "1", MD_USER_DATA: d });
  await signIn(page); await page.waitForSelector(".shell");
  await page.evaluate(async () => {
    const t = window.__mdTest; const by = t.door.records("person").find(p => p.level === "Manage").id;
    const b = t.door.get("settings", "base");
    await t.otherApplies({ recordType: "settings", recordId: "base", op: b ? "set" : "create", data: { timeZone: "Mars/Base" }, by });
    await t.otherApplies({ recordType: "line", recordId: t.door.records("line")[0].id, op: "set", data: { expiry: "2027-02-31" }, by });
    await t.door.sync();
  });
  for (const v of ["overview", "where", "items", "home"]) {
    await page.click(`.side [data-view="${v}"]`); await page.waitForTimeout(300);
    expect({ v, broke: await page.getByTestId("screen-broke").count() + await page.getByTestId("part-broke").count() }).toEqual({ v, broke: 0 });
  }
  await page.click('.side [data-view="where"]');
  await expect(page.locator('[data-expiry="bad"]').first()).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await close();
  await launch({ MD_TEST: "1", MD_USER_DATA: d });                       // a restart: the sign-in screen, and signing in works
  await expect(page.getByTestId("signin")).toBeVisible();
  await signIn(page); await expect(page.locator(".shell")).toBeVisible();
});

test("B167 B170 wrong passwords are shown to the person; a change made here and refused later raises a Home alert and stays listed after sharing stops", async () => {
  const d = tmp("md-h3-alert-"), share = tmp("md-h3-ashare-");
  await launch({ MD_TEST: "1", MD_TRIAL: "1", MD_USER_DATA: d });
  await setUpReal(page, "Mara Example");
  await page.evaluate(async () => { const t = window.__mdTest; await t.accounts.addPerson(t.door.records("person")[0], { name: "Lee Example", job: "Pilot", level: "Manage" }); });
  // B167: one wrong password, then the right one
  await page.getByRole("button", { name: "Sign out" }).click();
  await signIn(page, "Mara Example", "wrong-pass-1"); await expect(page.getByTestId("signin-error")).toBeVisible();
  await signIn(page, "Mara Example", "pass-12345"); await page.waitForSelector(".shell");
  await expect(page.getByTestId("home-wrong-tries")).toContainText("1 wrong password");
  // B170: Lee (on another computer, earlier) lowers Mara to View; Mara adds a category here afterwards: refused when they meet
  await pickShare(share);
  await page.evaluate(() => window.__mdTest.door.sync());
  const t0 = await page.evaluate(() => window.__mdTest.door.now());
  await page.waitForTimeout(50);
  await page.evaluate(async () => { const t = window.__mdTest; await t.settings.add(t.door.records("person").find(p => p.name === "Mara Example"), "category", "Made here (DEMO)"); await t.door.sync(); });
  const lower = await page.evaluate((at) => { const t = window.__mdTest; const c = t.door.messages()[0]; const mara = t.door.records("person").find(p => p.name === "Mara Example"); const lee = t.door.records("person").find(p => p.name === "Lee Example");
    return JSON.stringify({ messageId: "other-lower-1", at, by: lee.id, app: c.app, recordType: "person", recordId: mara.id, op: "set", data: { level: "View" }, device: "mac-bbbbbbbbbb" }); }, t0);
  fs.writeFileSync(path.join(share, "mac-bbbbbbbbbb.changes"), lower + "\n");
  await page.evaluate(() => window.__mdTest.door.sync());
  await page.click('.side [data-view="home"]');
  await expect(page.getByTestId("home-refused")).toContainText("a new category");   // B263 (round 5): plain words
  // after Stop sharing the list is still there
  await page.evaluate(async () => { await window.md.share.forget(); await window.__mdTest.door.setTransport(null); });
  await page.click('.side [data-view="settings"]');
  await expect(page.getByTestId("share-refused")).toContainText("a new category");   // B263 (round 5)
});

test("B172 nightly backups are pruned by when they were written: one made under a clock a year behind stays, the 30 newest are kept", async () => {
  const d = tmp("md-h3-prune-");
  await launch({ MD_TEST: "1", MD_TRIAL: "1", MD_USER_DATA: d });
  await setUpReal(page);
  for (let i = 1; i <= 30; i++) expect((await ipc("backups.save", `medical-suite-backup-2026-10-${String(i).padStart(2, "0")}.json`, "{}")).err).toBeUndefined();
  await page.waitForTimeout(20);
  expect((await ipc("backups.save", "medical-suite-backup-2025-11-28.json", "{}")).err).toBeUndefined();   // the clock a year behind
  const left = fs.readdirSync(path.join(d, "backups")).filter(n => /^medical-suite-backup-\d{4}-\d{2}-\d{2}\.json$/.test(n));
  expect(left).toContain("medical-suite-backup-2025-11-28.json");
  expect(left.length).toBe(30);
  expect(left).not.toContain("medical-suite-backup-2026-10-01.json");   // the oldest written goes
});

test("B174 Management lifts a sign-in pause from Settings", async () => {
  await launch({ MD_TEST: "1", MD_USER_DATA: tmp("md-h3-lift-") });
  await signIn(page); await page.waitForSelector(".shell");
  await page.evaluate(async () => { const t = window.__mdTest; for (let i = 0; i < 5; i++) await t.accounts.signIn("demo-p1", "wrong-" + i); });
  await page.click('.side [data-view="settings"]');
  const r = page.locator('[data-person="demo-p1"]');
  await expect(r.getByTestId("signin-paused")).toBeVisible();
  await r.getByRole("button", { name: "Lift pause" }).click();
  await expect(r.getByTestId("signin-paused")).toHaveCount(0);
  expect(await page.evaluate(() => window.__mdTest.accounts.signInLocked("demo-p1"))).toBe(0);
});

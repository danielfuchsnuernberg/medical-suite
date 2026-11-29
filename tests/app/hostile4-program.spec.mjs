// Hostile round 4, fixer "program": the installed program's start (B225, B226, B228, B229), the recovery screen (B220, B230,
// B231, B234, B235), backups (B232), file modes (B233), and screen parts (B210, B219, B222, B236, Q56 scrolling).
// Every start uses a throwaway data folder in the temporary folder (never Danny's folders). Invented names only.
import { test, expect, _electron as electron } from "@playwright/test";
import path from "node:path"; import fs from "node:fs"; import os from "node:os";
import { spawn } from "node:child_process"; import { fileURLToPath } from "node:url"; import { createRequire } from "node:module";
import { signIn } from "./sign-in.mjs";
import { writeOldStore } from "./hostile5-oldstore.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const DESKTOP = path.join(ROOT, "apps/desktop");
const ELECTRON = createRequire(import.meta.url)("electron");
const tmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));
const CLEAN = { MD_TEST: "", MD_TRIAL: "", MD_APPDATA: "", MD_USER_DATA: "", MD_TEST_IDLE: "", MD_TEST_FILEVAULT: "", MD_TEST_EMPTY: "", MD_TEST_OFFLINE: "" };
let app = null, page = null;
const extra = [];
test.setTimeout(150000);
test.afterEach(async () => { if (app) await app.close().catch(() => {}); app = null; for (const a of extra.splice(0)) await a.close().catch(() => {}); });
async function launch(env) {
  app = await electron.launch({ args: [DESKTOP, ...((env && env.MD_TEST) === "1" ? ["-ApplePersistenceIgnoreState", "YES"] : [])], env: { ...process.env, TZ: "Pacific/Port_Moresby", ...CLEAN, ...env } });
  page = await app.firstWindow(); await page.waitForLoadState("domcontentloaded");
  return page;
}
const close = async () => { if (app) await app.close().catch(() => {}); app = null; };
/** A start that ends by itself (here: the program starting again to carry data over): waits for it to end. */
async function launchToExit(env) {
  const a = await electron.launch({ args: [DESKTOP, ...((env && env.MD_TEST) === "1" ? ["-ApplePersistenceIgnoreState", "YES"] : [])], env: { ...process.env, TZ: "Pacific/Port_Moresby", ...CLEAN, ...env } });
  const p = a.process();
  await new Promise((res, rej) => { if (p.exitCode !== null) return res(); const t = setTimeout(() => rej(new Error("the program did not end by itself")), 40000); p.once("exit", () => { clearTimeout(t); res(); }); });
  await a.close().catch(() => {});
}
const real = (d, more = {}) => ({ MD_TEST: "1", MD_TRIAL: "1", MD_USER_DATA: d, ...more });
const ipc = (what, ...args) => page.evaluate(async ([w, a]) => { const [g, f] = w.split("."); try { return { ok: await window.md[g][f](...a) }; } catch (x) { return { err: String(x && x.message || x).replace(/^Error invoking remote method '[^']+': (Error: )?/, "") }; } }, [what, args]);
async function setUpReal(name = "Mara Example", pw = "pass-12345") {
  await page.getByLabel("Your name").fill(name); await page.getByLabel("New password", { exact: true }).fill(pw); await page.getByLabel("New password again").fill(pw);
  await page.getByRole("button", { name: "Set up and sign in" }).click(); await page.waitForSelector(".shell");
}
const addPerson = (name) => page.evaluate(async (n) => { const t = window.__mdTest; const me = t.door.records("person").find(p => p.level === "Manage"); await t.accounts.addPerson(me, { name: n, job: "Nurse", level: "Work" }); }, name);
const people = () => page.evaluate(() => window.__mdTest.door.records("person").map(p => p.name).sort());
/** Spoils the store's files (as a broken disk would): the program can't read them any more. */
function damage(d) {
  const idb = path.join(d, "IndexedDB");
  for (const f of fs.readdirSync(idb, { recursive: true }).map(n => path.join(idb, n)).filter(f => fs.statSync(f).isFile() && /(\.ldb|\.log|MANIFEST-\d+)$/.test(f))) {
    const b = fs.readFileSync(f); for (let i = 0; i < b.length; i += 7) b[i] ^= 0x5a; fs.writeFileSync(f, b);
  }
}
/** Starts the program itself (no Playwright), waits up to `ms`; whether it ended by itself, its exit code and output. */
function run(args, env, ms) {
  return new Promise((res) => {
    const p = spawn(ELECTRON, args, { env: { ...process.env, ...CLEAN, ...env }, detached: true });
    let out = "", ended = false, code = null;
    p.stdout.on("data", d => (out += d)); p.stderr.on("data", d => (out += d));
    p.on("exit", (c) => { ended = true; code = c; });
    const done = () => { const byItself = ended; if (!ended) { try { process.kill(-p.pid, "SIGKILL"); } catch { /* gone */ } } setTimeout(() => res({ out, ended: byItself, code: byItself ? code : null }), 300); };
    const t = setTimeout(done, ms); p.on("exit", () => { clearTimeout(t); done(); });
  });
}

// ---------- B225: test mode never reaches real data through a link ----------
test("B225 a throwaway folder with a link (or a second name) anywhere under it, or test mode on real data without one: the program doesn't start", async () => {
  const realx = fs.mkdtempSync(path.join(ROOT, "node_modules", ".md-h4-realx-"));   // stands in for a real data folder (outside the temporary folder)
  try {
    fs.mkdirSync(path.join(realx, "IndexedDB"));
    // the IndexedDB folder is a link to the "real" store: refused, on the real side and on the DEMO side
    const linked = tmp("md-h4-link-"); fs.symlinkSync(path.join(realx, "IndexedDB"), path.join(linked, "IndexedDB"));
    for (const env of [{ MD_TEST: "1", MD_TRIAL: "1", MD_USER_DATA: linked }, { MD_TEST: "1", MD_USER_DATA: linked }]) {
      const r = await run([DESKTOP], env, 8000);
      expect({ env: Object.keys(env).join(","), ended: r.ended, code: r.code, said: /must be a folder in the temporary folder, with no link in it/.test(r.out) }).toEqual({ env: Object.keys(env).join(","), ended: true, code: 1, said: true });
    }
    // a link two levels down
    const deep = tmp("md-h4-deep-"); fs.mkdirSync(path.join(deep, "IndexedDB", "app_md_0.indexeddb.leveldb"), { recursive: true });
    fs.symlinkSync(path.join(realx, "IndexedDB"), path.join(deep, "IndexedDB", "app_md_0.indexeddb.leveldb", "x"));
    expect((await run([DESKTOP], { MD_TEST: "1", MD_TRIAL: "1", MD_USER_DATA: deep }, 8000)).code).toBe(1);
    // a file with a second name (hard link) to a file elsewhere
    const hard = tmp("md-h4-hard-"); fs.writeFileSync(path.join(realx, "000003.log"), "x"); fs.mkdirSync(path.join(hard, "IndexedDB"));
    fs.linkSync(path.join(realx, "000003.log"), path.join(hard, "IndexedDB", "000003.log"));
    expect((await run([DESKTOP], { MD_TEST: "1", MD_TRIAL: "1", MD_USER_DATA: hard }, 8000)).code).toBe(1);
    // test mode on the real side with a folder outside the temporary folder: not started at all (it used to start without test mode)
    const r2 = await run([DESKTOP], { MD_TEST: "1", MD_TRIAL: "1", MD_USER_DATA: realx }, 8000);
    expect({ ended: r2.ended, code: r2.code }).toEqual({ ended: true, code: 1 });
    // a plain throwaway folder still works
    const ok = await run([DESKTOP], { MD_TEST: "1", MD_TRIAL: "1", MD_USER_DATA: tmp("md-h4-ok-") }, 5000);
    expect(ok.ended).toBe(false);
  } finally { fs.rmSync(realx, { recursive: true, force: true }); }
});

// ---------- B226: switches before the program's folder ----------
test("B226 the unpacked real trial refuses switches placed before its folder too (--browser-subprocess-path among them)", async () => {
  for (const sw of ["--browser-subprocess-path=/bin/echo", "--disable-features=Foo", "--force-device-scale-factor=2", "--proxy-auto-detect", "--disable-blink-features=X", "--user-agent=x", "--renderer-process-limit=1"]) {
    const r = await run([sw, DESKTOP], { MD_TRIAL: "1", MD_USER_DATA: tmp("md-h4-sw-") }, 8000);
    expect({ sw, ended: r.ended, code: r.code, said: /does not start with a switch/.test(r.out) }).toEqual({ sw, ended: true, code: 1, said: true });
  }
  const ok = await run([DESKTOP], { MD_TRIAL: "1", MD_USER_DATA: tmp("md-h4-sw-") }, 5000);
  expect(ok.ended).toBe(false);
});

// ---------- B228: a carry-over that failed is tried again ----------
// Round 5 (B237): the carry-over reads the old store through Chromium; the old store is now made by a file:// page (as the
// old program did) instead of a renamed app://md folder, and a failed read shows a plain screen instead of restarting.
test("B228 an older version's data that couldn't be carried over once comes over at a later start; an empty new store is never taken as done", async () => {
  const d = tmp("md-h4-carry-");
  await launch(real(d)); await setUpReal("Mara Example"); await addPerson("Olla Carried");
  await page.waitForTimeout(300);
  const kept = await page.evaluate(async () => { const l = await window.__mdTest.backend.load(); return { changes: l.changes, outbox: l.outbox, meta: l.meta }; });
  await close();
  // as an older version left it: the data under file://, no set-up mark, no carried mark
  const idb = path.join(d, "IndexedDB");
  fs.rmSync(path.join(idb, "app_md_0.indexeddb.leveldb"), { recursive: true, force: true });
  writeOldStore(d, kept);
  fs.rmSync(path.join(d, "installed.json"), { force: true });
  // one file of it can't be read at the first start (a busy disk): nothing is carried, a plain screen, no mark, no restarts
  const old = path.join(idb, "file__0.indexeddb.leveldb");
  const stuck = path.join(old, fs.readdirSync(old).find(n => /^MANIFEST-/.test(n)));
  fs.chmodSync(stuck, 0o000);
  try {
    await launch(real(d));
    await expect(page.getByTestId("carry-problem")).toBeVisible({ timeout: 30000 });
    await expect(page.getByTestId("setup")).toHaveCount(0);
    expect(fs.existsSync(path.join(d, "carried.json"))).toBe(false);
    await close();
  } finally { fs.chmodSync(stuck, 0o600); }
  await launch(real(d));                                  // the cause is gone: the old data comes over
  await page.waitForFunction(() => window.__mdTest && window.__mdTest.door && window.__mdTest.door.records("person").length > 0, null, { timeout: 20000 });
  expect(await people()).toEqual(["Mara Example", "Olla Carried"]);
  expect(fs.existsSync(path.join(d, "carried.json"))).toBe(true);
  expect(fs.existsSync(old)).toBe(true);                  // the old copy stays
  await close();
  // a store already here with data (carried before, its mark lost) is kept as it is, and marked
  fs.rmSync(path.join(d, "carried.json")); fs.rmSync(path.join(d, "carried.json.bak"), { force: true });   // B324 (round 7): the mark is kept twice
  await launch(real(d));
  await page.waitForFunction(() => window.__mdTest && window.__mdTest.door && window.__mdTest.door.records("person").length > 0, null, { timeout: 20000 });
  await expect.poll(() => fs.existsSync(path.join(d, "carried.json"))).toBe(true);
  expect(await people()).toEqual(["Mara Example", "Olla Carried"]);
});

// ---------- B229: a second start, and an older version still open ----------
test("B229 a second start on the same folder ends before anything else runs; an older version holding its store: nothing copied", async () => {
  // (a) copy A runs (FileVault off: its store is never opened); then an older version's store turns up; copy B starts
  const d = tmp("md-h4-second-");
  await launch(real(d, { MD_TEST_FILEVAULT: "off" }));
  await expect(page.getByTestId("filevault-off")).toBeVisible();
  const old = path.join(d, "IndexedDB", "file__0.indexeddb.leveldb"); fs.mkdirSync(old, { recursive: true }); fs.writeFileSync(path.join(old, "000003.log"), "old data");
  const b = await run([DESKTOP], real(d, { MD_TEST_FILEVAULT: "off" }), 10000);
  expect({ ended: b.ended, code: b.code }).toEqual({ ended: true, code: 0 });
  expect(fs.existsSync(path.join(d, "IndexedDB", "app_md_0.indexeddb.leveldb"))).toBe(false);
  await close();
  // (b) an older version has its store open (its LOCK is held): the new one copies nothing and says so
  test.skip(process.platform !== "darwin", "the lock check is macOS's");
  const d2 = tmp("md-h4-busy-");
  const old2 = path.join(d2, "IndexedDB", "file__0.indexeddb.leveldb"); fs.mkdirSync(old2, { recursive: true });
  fs.writeFileSync(path.join(old2, "000003.log"), "old data"); fs.writeFileSync(path.join(old2, "LOCK"), "");
  const holder = spawn("/usr/bin/perl", ["-e", 'use Fcntl ":flock"; open(F,"<",$ARGV[0]) or die; flock(F,LOCK_EX) or die; print "held\\n"; $|=1; sleep 30', path.join(old2, "LOCK")]);
  try {
    await new Promise(r => holder.stdout.once("data", r));
    const r = await run([DESKTOP], real(d2), 12000);
    expect({ ended: r.ended, code: r.code, said: /still has this computer's data open/.test(r.out) }).toEqual({ ended: true, code: 0, said: true });
    expect(fs.existsSync(path.join(d2, "IndexedDB", "app_md_0.indexeddb.leveldb"))).toBe(false);
  } finally { holder.kill(); }
});

// ---------- B230 / B231: proof of set-up, and the newest written backup first ----------
test("B230 B231 no set-up mark but a backup is there: the recovery screen (never set-up); backups newest written first, with when", async () => {
  const d = tmp("md-h4-proof-");
  await launch(real(d)); await setUpReal("Mara Example"); await addPerson("Rita Kept");
  const today = await page.evaluate(() => window.__mdTest.backups.nightly());
  expect(today).toMatch(/^medical-suite-backup-\d{4}-\d{2}-\d{2}\.json$/);
  await page.waitForTimeout(300);
  // a backup named 2027-03-01 (a clock that was ahead), really written a month ago
  const text = fs.readFileSync(path.join(d, "backups", today), "utf8");
  const wrong = "medical-suite-backup-2027-03-01.json";
  expect((await ipc("backups.save", wrong, text)).err).toBeUndefined();
  const month = (Date.now() - 30 * 864e5) / 1000; fs.utimesSync(path.join(d, "backups", wrong), month, month);
  await close();
  damage(d); fs.rmSync(path.join(d, "installed.json"));
  await launch(real(d));
  await expect(page.getByTestId("data-lost")).toBeVisible({ timeout: 20000 });
  expect(await page.getByRole("heading", { name: "Set up this computer" }).count()).toBe(0);
  await expect(page.getByTestId("data-lost-pick")).toHaveValue(today);                  // not the 2027 one
  const opts = await page.getByTestId("data-lost-pick").locator("option").allTextContents();
  expect(opts.length).toBe(2);
  expect(opts.every(o => /· written \d{1,2} \w+ \d{4}, \d{2}:\d{2} ·/.test(o))).toBe(true);
  await page.getByRole("checkbox").check();
  await page.getByTestId("data-lost-restore").click();
  await page.waitForFunction(() => window.__mdTest && window.__mdTest.door && window.__mdTest.door.records("person").length > 0, null, { timeout: 20000 });
  expect(await people()).toEqual(["Mara Example", "Rita Kept"]);
});

// ---------- B220 / B230: a sharing computer whose store is damaged ----------
test("B220 B230 a damaged store on a computer that shares a folder: the recovery screen first (passwords explained), the folder is a choice there", async () => {
  const d = tmp("md-h4-sharelost-"), share = tmp("md-h4-sharedir-");
  await launch(real(d)); await setUpReal("Mara Example"); await addPerson("Rita Kept");
  expect((await ipc("share.set", share)).err).toBeUndefined();
  await close();
  await launch(real(d));                                   // connected at start, its changes written to the folder
  await page.waitForFunction(() => window.__mdTest && window.__mdTest.door && window.__mdTest.door.transport(), null, { timeout: 20000 });
  await page.evaluate(() => window.__mdTest.door.sync());
  expect(fs.readdirSync(share).some(n => /\.changes$/.test(n))).toBe(true);
  await close();
  damage(d); fs.rmSync(path.join(d, "installed.json")); fs.rmSync(path.join(d, "backups"), { recursive: true, force: true });   // only share.json is left as proof
  await launch(real(d));
  await expect(page.getByTestId("data-lost")).toBeVisible({ timeout: 20000 });
  expect(await page.getByRole("heading", { name: "Set up this computer" }).count()).toBe(0);
  await expect(page.getByTestId("data-lost-passwords")).toContainText("Passwords and PINs are kept only on this computer");
  expect(await page.evaluate(() => window.__mdTest.door.transport())).toBeFalsy();          // not refilled unasked
  await page.getByTestId("data-lost-refill").click();
  await expect(page.getByRole("heading", { name: "Set up this computer" })).toBeVisible({ timeout: 20000 });
  expect((await page.getByLabel("You", { exact: true }).locator("option").allTextContents())).toContain("Mara Example");
});

// ---------- B235: another computer's backup ----------
test("B235 the recovery screen puts back only this computer's own backups", async () => {
  const d = tmp("md-h4-own-"), other = tmp("md-h4-other-");
  await launch(real(other)); await setUpReal("Otto Example"); await addPerson("Pia Example");
  const name = await page.evaluate(() => window.__mdTest.backups.nightly());
  await page.waitForTimeout(300); await close();
  await launch(real(d)); await setUpReal("Mara Example"); await page.waitForTimeout(300); await close();
  fs.mkdirSync(path.join(d, "backups"), { recursive: true, mode: 0o700 });
  fs.copyFileSync(path.join(other, "backups", name), path.join(d, "backups", name));
  damage(d);
  await launch(real(d));
  await expect(page.getByTestId("data-lost")).toBeVisible({ timeout: 20000 });
  await page.getByTestId("data-lost-pick").selectOption(name);
  await page.getByRole("checkbox").check();
  await page.getByTestId("data-lost-restore").click();
  await expect(page.getByTestId("data-lost-why")).toContainText("This backup was made on another computer");
  await expect(page.getByTestId("data-lost")).toBeVisible();
});

// ---------- B232: pruning after the clock went back ----------
test("B232 after the clock went back, new nightly backups and the last real one are kept; those made under the wrong clock go first", async () => {
  const d = tmp("md-h4-prune-");
  await launch(real(d)); await setUpReal();
  const dir = path.join(d, "backups");
  const future = (Date.now() + 40 * 864e5) / 1000;
  for (let i = 1; i <= 29; i++) { const n = `medical-suite-backup-2027-01-${String(i).padStart(2, "0")}.json`; expect((await ipc("backups.save", n, "{}")).err).toBeUndefined(); fs.utimesSync(path.join(dir, n), future, future); }
  for (const n of fs.readdirSync(dir).filter(n => !/^medical-suite-backup-2027-01-/.test(n))) fs.rmSync(path.join(dir, n));   // only these (no first nightly)
  expect((await ipc("backups.save", "medical-suite-backup-2026-11-18.json", "{}")).err).toBeUndefined();   // today's real one, before the clock was put right
  expect((await ipc("backups.save", "medical-suite-backup-2026-11-20.json", "{}")).err).toBeUndefined();
  expect((await ipc("backups.save", "medical-suite-backup-2026-11-21.json", "{}")).err).toBeUndefined();
  const left = fs.readdirSync(dir).filter(n => /^medical-suite-backup-\d{4}-\d{2}-\d{2}\.json$/.test(n));
  expect(left.length).toBe(30);
  for (const n of ["2026-11-18", "2026-11-20", "2026-11-21"]) expect(left).toContain(`medical-suite-backup-${n}.json`);
  const listed = (await ipc("backups.list")).ok;
  expect(listed.every(b => b.writtenAt <= Date.now() + 1000)).toBe(true);                // a time in the future counts as now
});

// ---------- B233: the shared file is this user's only ----------
test("B233 this computer's .changes file in the shared folder is made 0600 (and an older 0644 one is put right)", async () => {
  const d = tmp("md-h4-mode-"), share = tmp("md-h4-mshare-");
  await launch(real(d)); await setUpReal();
  expect((await ipc("share.set", share)).err).toBeUndefined();
  const line = JSON.stringify({ messageId: "x1", recordType: "event", op: "create", recordId: "e1", at: 1, by: "p", data: {} });
  expect((await ipc("share.append", line)).err).toBeUndefined();
  const f = fs.readdirSync(share).find(n => /\.changes$/.test(n));
  expect((fs.statSync(path.join(share, f)).mode & 0o777).toString(8)).toBe("600");
  fs.chmodSync(path.join(share, f), 0o644);
  expect((await ipc("share.append", line.replace("x1", "x2"))).err).toBeUndefined();
  expect((fs.statSync(path.join(share, f)).mode & 0o777).toString(8)).toBe("600");
});

// ---------- B234 ----------
test("B234 a set-up mark with no data, no backup and no folder: set-up is offered after a warning; pushState and a reload show the program", async () => {
  const d = tmp("md-h4-forged-");
  fs.writeFileSync(path.join(d, "installed.json"), JSON.stringify({ installedAt: "2026-01-01T00:00:00Z" }));
  await launch(real(d));
  await expect(page.getByTestId("data-lost")).toBeVisible({ timeout: 20000 });
  await expect(page.getByTestId("data-lost-none")).toBeVisible();
  await page.getByTestId("data-lost-new").getByRole("button", { name: "Set up as a new computer…" }).click();
  await expect(page.getByTestId("data-lost-new-go")).toBeDisabled();
  await page.getByTestId("data-lost-new-ok").check();
  await page.getByTestId("data-lost-new-go").click();
  await expect(page.getByRole("heading", { name: "Set up this computer" })).toBeVisible();
  await setUpReal("Mara Example");
  // an address that is no file of the program, then a reload: the program, not a bare "Not found."
  await page.evaluate(() => history.pushState({}, "", "/x/y"));
  await page.reload();
  await page.waitForLoadState("domcontentloaded");
  await expect(page.locator(".shell, [data-testid='signin']").first()).toBeVisible({ timeout: 20000 });
  expect(await page.locator("body").innerText()).not.toMatch(/^Not found\.$/);
});

// ---------- B219 ----------
test("B219 joining with this computer's clock behind: the message names the date and time, and the new-person form is not offered", async () => {
  const a = tmp("md-h4-ja-"), b = tmp("md-h4-jb-"), share = tmp("md-h4-jshare-");
  await launch(real(a)); await setUpReal("Danny Example");
  expect((await ipc("share.set", share)).err).toBeUndefined();
  await close();
  await launch(real(a));
  await page.waitForFunction(() => window.__mdTest && window.__mdTest.door && window.__mdTest.door.transport(), null, { timeout: 20000 });
  await page.evaluate(() => window.__mdTest.door.sync());
  await close();
  // the other computer's changes look two days ahead of this computer's clock (as when this clock is two days behind)
  const f = fs.readdirSync(share).find(n => /\.changes$/.test(n));
  const ahead = fs.readFileSync(path.join(share, f), "utf8").split("\n").filter(Boolean).map(l => { const c = JSON.parse(l); c.at += 2 * 864e5; if (c.data && Number.isFinite(c.data.createdAt)) c.data.createdAt += 2 * 864e5; return JSON.stringify(c); }).join("\n") + "\n";
  fs.writeFileSync(path.join(share, f), ahead);
  await launch(real(b));
  await app.evaluate(({ dialog }, p) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [p] }); }, share);
  await page.getByTestId("join-share").getByRole("button", { name: "Pick the shared folder…" }).click();
  await expect(page.getByTestId("join-share")).toContainText("This computer's date and time are behind the other computers'");
  await expect(page.getByTestId("join-share")).toContainText("System Settings › General › Date & Time");
  await expect(page.getByLabel("Your name")).toHaveCount(0);                           // no new-person form
  await expect(page.getByTestId("join-first")).toBeVisible();
});

// ---------- B210 ----------
test("B210 Controlled drugs › Who may approve: a Work-level nurse sees no medical codes; Management does", async () => {
  await launch({ MD_TEST: "1", MD_USER_DATA: tmp("md-h4-codes-") });
  await signIn(page, "Anna Example"); await page.waitForSelector(".shell");
  await page.click('.side [data-view="cd"]');
  const docs = page.locator("[data-doctor]");
  await expect(docs.first()).toBeVisible();
  expect((await docs.allTextContents()).some(t => / · code /.test(t))).toBe(false);
  await page.getByRole("button", { name: "Sign out" }).click();
  await signIn(page, "Cara Demo"); await page.waitForSelector(".shell");
  const lvl = await page.evaluate(() => window.__mdTest.accounts.person(window.__mdTest.door.records("person").find(p => p.name === "Cara Demo").id).level);
  await page.click('.side [data-view="cd"]');
  if (lvl === "Manage") expect((await page.locator("[data-doctor]").allTextContents()).some(t => / · code /.test(t))).toBe(true);
});

// ---------- B222 ----------
test("B222 the restore box shows what the restore would really do: people stay, the list of what is set back", async () => {
  await launch({ MD_TEST: "1", MD_USER_DATA: tmp("md-h4-restore-") });
  await signIn(page, "Cara Demo"); await page.waitForSelector(".shell");
  await page.evaluate(() => window.__mdTest.door.setTransport(null));   // no restore while sharing
  const before = await page.evaluate(async () => { const t = window.__mdTest; await t.backups.nightly(); return (await t.backups.list())[0].name; });
  expect(before).toMatch(/^medical-suite-backup-/);
  await page.evaluate(async () => { const t = window.__mdTest; const me = t.door.records("person").find(p => p.name === "Cara Demo"); await t.accounts.addPerson(t.accounts.person(me.id), { name: "Pat Example", job: "Nurse", level: "Work" }); });
  const nowPeople = await page.evaluate(() => window.__mdTest.door.records("person").filter(p => p.state === "Active").length);
  await page.click('.side [data-view="settings"]');
  await page.locator(`[data-backup="${before}"]`).getByRole("button", { name: "Restore…" }).click();
  const box = page.getByTestId("restore");
  await expect(box.getByTestId("restore-what")).not.toContainText("Working out", { timeout: 20000 });
  await expect(box.locator('tr[data-row="people"] td')).toHaveText(["People", String(nowPeople), String(nowPeople)]);   // nobody goes (B164)
  await expect(box.locator('tr[data-row="people"]')).not.toHaveClass(/diff/);
});

// ---------- B236 ----------
test("B236 a box holds the keyboard whether or not the window has the focus: Enter aimed behind it never acts in it", async () => {
  await launch({ MD_TEST: "1", MD_USER_DATA: tmp("md-h4-box-") });
  await signIn(page, "Anna Example"); await page.waitForSelector(".shell");
  await app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows()[0]; w.show(); w.focus(); });
  await page.bringToFront();
  await page.click('.side [data-view="where"]');
  const opener = page.locator("button[aria-label^='Restock ']").first();
  await opener.focus();
  await page.keyboard.press("Enter");
  const box = page.locator('[role="dialog"]');
  await expect(box).toBeVisible();
  await page.getByLabel("How many to add").fill("3");
  for (let i = 0; i < 5; i++) {
    expect(await page.evaluate(() => document.hasFocus())).toBe(true);
    await page.evaluate(() => document.querySelector('.side [data-view="overview"]').focus());   // the cursor pulled out of the box
    await page.keyboard.press("Enter");
    await expect(box).toBeVisible();
    await expect(page.getByLabel("How many to add")).toHaveValue("3");
  }
  await expect(page.locator(".topbar h1")).toHaveText("Store and bags");
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => !!document.activeElement.closest('[role="dialog"]'))).toBe(true);
});

// ---------- Q56: scrolling alone doesn't keep a person signed in ----------
test("Q56 the real side: scrolling (wheel) alone does not keep a person signed in", async () => {
  await launch(real(tmp("md-h4-wheel-"), { MD_TEST_IDLE: "5000:3000" }));
  await setUpReal();
  const end = Date.now() + 9000;
  let signedOutAt = null;
  while (Date.now() < end) {
    await page.mouse.move(400, 400);
    await page.mouse.wheel(0, 200);
    await page.evaluate(() => window.dispatchEvent(new WheelEvent("wheel", { deltaY: 100, bubbles: true })));
    if (await page.getByTestId("signin").count()) { signedOutAt = Date.now(); break; }
    await page.waitForTimeout(250);
  }
  expect(signedOutAt).not.toBeNull();
});

// ---------- B203 / B197 / B221 on Home ----------
test("B203 a computer set up with its clock 8 days back: Danny's Home still warns (counted from when it arrived here)", async () => {
  const a = tmp("md-h4-ba-"), b = tmp("md-h4-bb-"), share = tmp("md-h4-bshare-");
  await launch(real(a));
  await page.evaluate(() => { const real = Date.now.bind(Date); Date.now = () => real() - 14 * 864e5; });   // Danny set up on trial day 1, 14 days ago
  await setUpReal("Danny Example");
  expect((await ipc("share.set", share)).err).toBeUndefined();
  await close();
  await launch(real(a));
  await page.waitForFunction(() => window.__mdTest && window.__mdTest.door && window.__mdTest.door.transport(), null, { timeout: 20000 });
  await page.evaluate(() => window.__mdTest.door.sync());
  await signIn(page, "Danny Example", "pass-12345"); await page.waitForSelector(".shell");
  const A = { a: app, p: page }; extra.push(app); app = null;
  // the burglar's Mac joins as Danny
  await launch(real(b));
  await app.evaluate(({ dialog }, p) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [p] }); }, share);
  await page.getByTestId("join-share").getByRole("button", { name: "Pick the shared folder…" }).click();
  await page.getByLabel("You", { exact: true }).selectOption({ label: "Danny Example" });
  await page.getByLabel("New password", { exact: true }).fill("other-pass-1"); await page.getByLabel("New password again").fill("other-pass-1");
  await page.getByRole("button", { name: "Set up and sign in" }).click(); await page.waitForSelector(".shell");
  await page.evaluate(() => window.__mdTest.door.sync());
  const mine = await page.evaluate(() => window.md.share.get().then(s => s.device));
  await close();
  // its clock was 8 days back: every change it wrote is dated 8 days ago
  const f = path.join(share, `${mine}.changes`);
  fs.writeFileSync(f, fs.readFileSync(f, "utf8").split("\n").filter(Boolean).map(l => { const c = JSON.parse(l); if (c.device === mine) c.at -= 8 * 864e5; return JSON.stringify(c); }).join("\n") + "\n");
  await A.p.evaluate(async () => { await window.__mdTest.door.sync(); await window.__mdTest.door.sync(); });
  expect(await A.p.evaluate((dv) => window.__mdTest.door.log().some(e => e.recordType === "event" && e.data && e.data.what === "this computer set up" && e.device === dv), mine)).toBe(true);
  await A.p.click('.side [data-view="settings"]'); await A.p.click(".logo");
  await expect(A.p.getByTestId("home-new-computer")).toContainText("Danny Example set up a new computer");
  await expect(A.p.getByTestId("home-new-computer")).toContainText("that computer's date may be wrong");
});

test("B197 B221 Home tells Management when a sharing limit is near, and lists what looks made twice", async () => {
  await launch({ MD_TEST: "1", MD_USER_DATA: tmp("md-h4-cap-") });
  await signIn(page, "Cara Demo"); await page.waitForSelector(".shell");
  const lvl = await page.evaluate(() => window.__mdTest.door.records("person").find(p => p.name === "Cara Demo").level);
  test.skip(lvl !== "Manage", "Cara Demo is the DEMO Management person");
  // the store says a limit is 80 % reached (here forced: reaching it for real takes 16,000 notes)
  await page.evaluate(() => { const d = window.__mdTest.door; d.capWarnings = () => [{ limit: "notes", used: 16500, max: 20000, device: "mac-bbbbbbbbbb", text: "Notes from computer mac-bbbbbbbbbb fill 82 % of its allowance." }]; });
  // two computers apart each made a bag of the same name (here: one made through the other stand-in computer)
  await page.evaluate(async () => { const t = window.__mdTest; await t.otherApplies({ recordType: "location", op: "create", data: { name: "Bag 1 (adult)", kind: "bag" }, by: "demo-p3" }); await t.door.sync(); });
  await page.click('.side [data-view="settings"]'); await page.click(".logo");
  await expect(page.getByTestId("home-cap")).toContainText("Notes from computer mac-bbbbbbbbbb fill 82 % of its allowance.");
  const names = await page.evaluate(() => window.__mdTest.door.records("location").filter(l => l.state === "Active").map(l => l.name));
  expect(names.filter(n => n === "Bag 1 (adult)").length).toBe(2);
  await expect(page.getByTestId("home-duplicates")).toContainText("2 places called “Bag 1 (adult)”");
  // a Work-level nurse sees neither
  await page.getByRole("button", { name: "Sign out" }).click();
  await signIn(page, "Anna Example"); await page.waitForSelector(".shell");
  await expect(page.getByTestId("home-cap")).toHaveCount(0);
  await expect(page.getByTestId("home-duplicates")).toHaveCount(0);
});

// ---------- screen parts of the people/import fixes (B207, B215, B221) ----------
test("B221 a staff number and an item number given twice while apart: shown apart, the later person gets a new number", async () => {
  await launch({ MD_TEST: "1", MD_USER_DATA: tmp("md-h4-nums-") });
  await signIn(page, "Cara Demo"); await page.waitForSelector(".shell");
  await page.evaluate(async () => { const t = window.__mdTest;
    await t.otherApplies({ recordType: "person", recordId: "h4-mia", op: "create", data: { name: "Mia Example", job: "Nurse", level: "Work", staffNo: "S-001", profession: "Nurse" }, by: "demo-p3" });
    await t.otherApplies({ recordType: "item", recordId: "h4-tape", op: "create", data: { name: "Tape 2.5 cm", unit: "roll", itemNo: "I-0001", controlled: false }, by: "demo-p3" });
    await t.door.sync(); });
  expect(await page.evaluate(() => !!window.__mdTest.door.get("person", "h4-mia"))).toBe(true);
  await page.click('.side [data-view="items"]');
  await expect(page.locator('[data-item="h4-tape"] td').first()).toHaveText("I-0001-2");
  await page.click('.side [data-view="staff"]');
  await page.getByRole("button", { name: "Mia Example" }).first().click();
  await expect(page.getByTestId("prof-staffno-taken")).toBeVisible();
  await page.getByRole("button", { name: "New number" }).click();
  await expect(page.getByTestId("prof-staffno-taken")).toHaveCount(0);
  expect(await page.evaluate(() => window.__mdTest.door.get("person", "h4-mia").staffNo)).not.toBe("S-001");
});

test("B215 an ordinary item named like a controlled drug waits for the Head Doctor on Controlled drugs; she answers there", async () => {
  await launch({ MD_TEST: "1", MD_USER_DATA: tmp("md-h4-same-") });
  await signIn(page, "Dr Ben Sample"); await page.waitForSelector(".shell");
  await page.evaluate(async () => { const t = window.__mdTest;
    await t.otherApplies({ recordType: "item", recordId: "h4-mor", op: "create", data: { name: "Morphine 10mg/ml (demo)", unit: "amp", controlled: false }, by: "demo-p3" });
    await t.door.sync(); });
  await page.click('.side [data-view="cd"]');
  const box = page.getByTestId("same-drug");
  await expect(box).toContainText("Morphine 10mg/ml (demo)");
  await expect(box).toContainText("Morphine 10 mg/ml (demo)");
  const pin = box.getByLabel("Your PIN"); if (await pin.count()) await pin.fill("1234");
  await box.getByRole("button", { name: "A different drug" }).click();
  await expect(page.getByTestId("same-drug")).toHaveCount(0);
  expect(await page.evaluate(() => window.__mdTest.door.get("item", "h4-mor").notSameDrug)).toContain("demo-i5");
});

test("B207 set up before, but nobody here can sign in any more: the sign-in screen says so (no set-up offered)", async () => {
  await launch(real(tmp("md-h4-nobody-")));
  await setUpReal("Mara Example");
  await page.evaluate(async () => { const t = window.__mdTest; const me = t.door.records("person").find(p => p.name === "Mara Example");
    const bea = await t.accounts.addPerson(t.accounts.person(me.id), { name: "Bea Example", job: "Manager", level: "Manage" });
    await t.door.apply({ recordType: "person", recordId: me.id, op: "archive", by: bea.id }); });   // archived on another computer, as it were
  await expect(page.getByTestId("signin")).toBeVisible({ timeout: 15000 });
  await expect(page.getByTestId("nobody-can-sign-in")).toContainText("Nobody can sign in on this computer");
  expect(await page.getByRole("heading", { name: "Set up this computer" }).count()).toBe(0);
});

// ---------- screen parts of the rules fixes (B193 same name, B198 source, B209) ----------
test("B193 B198 Home warns Management about another computer using this one's name; a refusal names the file it was read from", async () => {
  await launch(real(tmp("md-h4-clone-")));
  await setUpReal("Mara Example");
  await page.evaluate(() => { const d = window.__mdTest.door; d.sameNameChanges = () => 3;
    const me = d.records("person")[0].id;
    d.refused = () => [{ messageId: "x-1", by: me, recordType: "item", op: "set", at: Date.now(), why: "made by someone who isn't in the people list", device: "mac-aaaaaaaaaa", source: "mac-cccccccccc.changes" }]; });
  await page.click('.side [data-view="settings"]'); await page.click(".logo");
  await expect(page.getByTestId("home-same-name")).toContainText("Another computer is using this computer's name");
  await page.click('.side [data-view="settings"]');
  await expect(page.getByTestId("share-refused")).toContainText("(from another computer) · read from the file of another computer");   // B263 (round 5): no computer ids on screen
});

test("B209 a delete the rules kept as an archive shows as “archived (was a delete)” in Activity", async () => {
  const a = tmp("md-h4-da-"), b = tmp("md-h4-db-"), share = tmp("md-h4-dshare-");
  await launch(real(a)); await setUpReal("Danny Example");
  expect((await ipc("share.set", share)).err).toBeUndefined();
  await close();
  await launch(real(a));
  await page.waitForFunction(() => window.__mdTest && window.__mdTest.door && window.__mdTest.door.transport(), null, { timeout: 20000 });
  await page.evaluate(async () => { const t = window.__mdTest; const me = t.door.records("person")[0];
    const n = await t.accounts.addPerson(t.accounts.person(me.id), { name: "Nia Example", job: "Nurse", level: "Work" });
    const o = await t.accounts.addPerson(t.accounts.person(me.id), { name: "Ola Example", job: "Nurse", level: "Work" });
    for (const id of [n.id, o.id]) await t.door.apply({ recordType: "person", recordId: id, op: "set", data: { profession: "Nurse" }, by: me.id });
    await t.inventory.addItem(t.accounts.person(o.id), { name: "Gauze pad", unit: "pack", locationId: t.door.records("location").find(l => l.kind === "store").id, qty: 10 });
    await t.door.sync(); });
  await signIn(page, "Danny Example", "pass-12345"); await page.waitForSelector(".shell");
  const A = { a: app, p: page }; extra.push(app); app = null;
  await launch(real(b));
  await app.evaluate(({ dialog }, p) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [p] }); }, share);
  await page.getByTestId("join-share").getByRole("button", { name: "Pick the shared folder…" }).click();
  await page.getByLabel("You", { exact: true }).selectOption({ label: "Danny Example" });
  await page.getByLabel("New password", { exact: true }).fill("other-pass-1"); await page.getByLabel("New password again").fill("other-pass-1");
  await page.getByRole("button", { name: "Set up and sign in" }).click(); await page.waitForSelector(".shell");
  // apart: on B, Nia counts the gauze; on A, Danny deletes Nia as a mistake (A doesn't know she did anything)
  await page.evaluate(async () => { const t = window.__mdTest; await t.door.setTransport(null);
    const nia = t.door.records("person").find(p => p.name === "Nia Example"); const line = t.door.records("line").find(l => l.state === "Active");
    await t.door.apply({ recordType: "line", recordId: line.id, op: "count", data: { qty: 9, basedOn: line.qty }, by: nia.id }); });
  const nia = await A.p.evaluate(async () => { const t = window.__mdTest; const nia = t.door.records("person").find(p => p.name === "Nia Example");
    await t.door.apply({ recordType: "person", recordId: nia.id, op: "delete", data: { reason: "mistake" }, by: t.door.records("person").find(p => p.name === "Danny Example").id }); await t.door.sync(); return nia.id; });
  expect(await A.p.evaluate((id) => !!window.__mdTest.door.get("person", id), nia)).toBe(false);
  await close();
  await launch(real(b));                                   // B starts again: connected to the folder, its count goes out
  await page.waitForFunction(() => window.__mdTest && window.__mdTest.door && window.__mdTest.door.transport(), null, { timeout: 20000 });
  await page.evaluate(async () => { await window.__mdTest.door.sync(); });
  await A.p.evaluate(async () => { await window.__mdTest.door.sync(); await window.__mdTest.door.sync(); });
  expect(await A.p.evaluate((id) => window.__mdTest.door.get("person", id)?.state ?? null, nia)).toBe("Archived");
  await A.p.click('.side [data-view="log"]');
  const row = A.p.locator(`[data-record="${nia}"][data-op="delete"]`).first();
  await expect(row).toContainText("archived");
  await expect(row.getByTestId("was-delete")).toBeVisible();
});

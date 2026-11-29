// Hostile round 7, fixer "program": the program itself (main.cjs, the screens). From the repros of attackers "crash2" and
// "screens2". B320 (the carry mark keeps the first carry time), B321 (a sign-out survives a full disk, a hung screen and a failed
// write), B322 (a full disk at start: the disk words, not silence), B323 (the store can't even open on a nearly full disk: the
// disk words), B324 (the program's small files written whole, share.json kept twice), B311–B319 (screens). Throwaway data
// folders in the temporary folder only (a full disk is a small disk image mounted there). Invented names only.
import { test, expect, _electron as electron } from "@playwright/test";
import path from "node:path"; import fs from "node:fs"; import os from "node:os";
import { execFileSync, spawn } from "node:child_process";
import { fileURLToPath } from "node:url"; import { createRequire } from "node:module";
import { writeOldStore } from "./hostile5-oldstore.mjs";
import { signIn } from "./sign-in.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DESKTOP = path.join(path.resolve(HERE, "../.."), "apps/desktop");
const ELECTRON = createRequire(import.meta.url)("electron");
const tmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));
const CLEAN = { MD_TEST: "", MD_TRIAL: "", MD_APPDATA: "", MD_USER_DATA: "", MD_TEST_IDLE: "", MD_TEST_FILEVAULT: "", MD_TEST_EMPTY: "", MD_TEST_OFFLINE: "", MD_TEST_CARRY_SHORT: "" };
const real = (d, more = {}) => ({ MD_TEST: "1", MD_TRIAL: "1", MD_USER_DATA: d, MD_TEST_FILEVAULT: "on", ...more });
const demo = (d, more = {}) => ({ MD_TEST: "1", MD_USER_DATA: d, ...more });
// macOS asks "reopen the windows?" (a modal that blocks every later start) after a program was killed (kill -9) repeatedly;
// this start-only setting (NSUserDefaults argument) skips that question for these test starts, changing nothing on the Mac
const NO_REOPEN = ["-ApplePersistenceIgnoreState", "YES"];
const DISK_MSG = "This computer's disk is full or can't be written. Quit the program, free space, then open it again.";
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
let open = [];
test.setTimeout(900000);
test.afterEach(async () => { for (const a of open) await Promise.race([a.close().catch(() => {}), sleep(8000)]); open = []; });

async function launch(env, tries = 2) {
  try { return await launch1(env); } catch (e) { if (tries <= 1) throw e; await sleep(3000); return launch(env, tries - 1); }   // a copy still closing holds the one-copy lock
}
async function launch1(env) {
  const app = await electron.launch({ args: [DESKTOP, ...NO_REOPEN], env: { ...process.env, TZ: "Pacific/Port_Moresby", ...CLEAN, ...env } });
  open.push(app); app.__pid = app.process().pid;
  const page = await app.firstWindow({ timeout: 30000 }).catch(async (e) => { try { process.kill(app.process().pid, "SIGKILL"); } catch { /* gone */ } open = open.filter(a => a !== app); throw e; });
  await page.waitForLoadState("domcontentloaded").catch(() => {});
  return { app, page, pid: app.process().pid };
}
const closeApp = async (app) => { let pid = app.__pid; try { pid = pid ?? app.process().pid; } catch { /* closed */ } await Promise.race([app.close().catch(() => {}), sleep(8000)]); open = open.filter(a => a !== app); for (let i = 0; i < 100 && pid && alive(pid); i++) await sleep(100); };
const childPids = (pid) => { try { return execFileSync("/usr/bin/pgrep", ["-P", String(pid)], { encoding: "utf8" }).split("\n").filter(Boolean).map(Number); } catch { return []; } };
async function kill9(app, pid) {
  const kids = childPids(pid);
  try { process.kill(pid, "SIGKILL"); } catch { /* gone */ }
  for (let i = 0; i < 200 && (alive(pid) || kids.some(alive)); i++) await sleep(50);
  for (const k of kids) if (alive(k)) try { process.kill(k, "SIGKILL"); } catch { /* gone */ }
  await closeApp(app);
}
async function look(page) {
  await page.waitForSelector('[data-testid="carry-problem"], [data-testid="carry-offer"], [data-testid="setup"], [data-testid="data-lost"], [data-testid="signin"], [data-testid="disk-full"], [data-testid="disk-full-page"], .shell, .opening b', { timeout: 90000 }).catch(() => {});
  await sleep(300);
  return page.evaluate(() => { for (const t of ["carry-problem", "carry-offer", "setup", "data-lost", "signin", "disk-full", "disk-full-page"]) if (document.querySelector(`[data-testid="${t}"]`)) return t; return document.querySelector(".shell") ? "shell" : "OTHER: " + document.body.innerText.slice(0, 160); }).catch(e => "PAGE GONE " + String(e).slice(0, 60));
}
const readJson = (p) => { try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch { return fs.existsSync(p) ? "UNREADABLE" : null; } };
async function setUpReal(page, name = "Mara Example", pw = "pass-12345") {
  await page.waitForSelector('[data-testid="setup"]', { timeout: 30000 });
  await page.getByLabel("Your name").fill(name); await page.getByLabel("New password", { exact: true }).fill(pw); await page.getByLabel("New password again").fill(pw);
  await page.getByRole("button", { name: "Set up and sign in" }).click(); await page.waitForSelector(".shell");
  await page.waitForFunction(() => window.__mdTest && window.__mdTest.door);
}
const signOutUI = (page) => page.locator(".topbar").getByRole("button", { name: "Sign out" }).click();
function mountSmallDisk(mb) {
  const base = tmp("md-h7p-disk-"); const img = path.join(base, "small.dmg"); const where = path.join(base, "mnt"); fs.mkdirSync(where);
  execFileSync("/usr/bin/hdiutil", ["create", "-size", `${mb}m`, "-fs", "APFS", "-volname", "MDH7P", img], { stdio: "ignore" });
  execFileSync("/usr/bin/hdiutil", ["attach", "-nobrowse", "-mountpoint", where, img], { stdio: "ignore" });
  return { where, detach: () => { try { execFileSync("/usr/bin/hdiutil", ["detach", "-force", where], { stdio: "ignore" }); } catch { /* gone */ } fs.rmSync(base, { recursive: true, force: true }); } };
}
const fillDisk = (dir, leave) => {
  const f = path.join(dir, "filler"), spare = path.join(dir, "spare"); for (const x of [f, spare]) try { fs.unlinkSync(x); } catch { /* none */ }
  if (leave > 0) fs.writeFileSync(spare, Buffer.alloc(leave, 2));
  const fd = fs.openSync(f, "w");
  for (const sz of [1 << 20, 65536, 4096, 512]) { const b = Buffer.alloc(sz, 1); for (;;) { try { fs.writeSync(fd, b); } catch { break; } } }
  fs.closeSync(fd); if (leave > 0) fs.unlinkSync(spare);
  return f;
};
const AT = Date.UTC(2026, 5, 1);
const person = (id, name, level, job, by) => ({ messageId: "old-" + id, at: AT + Number(id.replace(/\D/g, "")), by, app: "MD", recordType: "person", recordId: id, op: "create", data: { name, job, level, office: "Clinic" }, device: "this-computer" });
function oldFixture(NE) {
  const fix = tmp("md-h7p-carryfix-");
  const changes = [person("p1", "Mara Example", "Manage", "", "setup"), person("p2", "Kai Testdoc", "Work", "Doctor", "p1")];
  for (let i = 0; i < NE; i++) changes.push({ messageId: "old-e" + i, at: AT + 1000 + i, by: "p1", app: "MD", recordType: "event", recordId: "e" + i, op: "create", data: { what: "note", text: "carried note " + i + " " + "n".repeat(120) }, device: "this-computer" });
  const outbox = changes.slice(2).map(c => c.messageId);
  const cred = { salt: "00112233445566778899aabbccddeeff", hash: "ab".repeat(32), iterations: 600000, mustChange: false, setAt: AT, setBy: "p1" };
  writeOldStore(fix, { changes, outbox, meta: { schemaVersion: 2, "local:cred:p1": cred, "local:pin:p2": { ...cred, setBy: "p2" } } });
  return { fix, changes, outbox };
}
const storeMeta = (page, k) => page.evaluate(async (k) => { const t = window.__mdTest; return t && t.backend ? (await t.backend.load()).meta[k] : "no store"; }, k).catch(() => "page gone");
const leftTmp = (d) => fs.readdirSync(d).filter(n => /\.tmp$/.test(n));

// ---------- B320 + B324: the carry mark keeps the first carry time; a lost mark comes back from its copy ----------
test("B320 the carry mark written again (old store opened again, mark emptied) keeps the first carry time; the boundary never moves", async () => {
  const F = oldFixture(50);
  const d = tmp("md-h7p-lb-"); fs.cpSync(F.fix, d, { recursive: true });
  let L = await launch(real(d)); await L.page.waitForFunction(() => !!(window.__mdTest && window.__mdTest.door), null, { timeout: 60000 });
  const mark0 = readJson(path.join(d, "carried.json")); const lb0 = await storeMeta(L.page, "legacyBefore");
  await closeApp(L.app);
  expect(mark0.via).toBe("chromium");
  expect(lb0).toBe(Date.parse(mark0.carriedAt));
  expect(readJson(path.join(d, "carried.json.bak"))).toEqual(mark0);              // B324: kept twice
  for (const v of ["touch-old", "torn-mark"]) {
    await sleep(2500);
    if (v === "touch-old") { const od = path.join(d, "IndexedDB", "file__0.indexeddb.leveldb"); const f = fs.readdirSync(od).find(n => /\.log$/.test(n)); const t = new Date(); fs.utimesSync(path.join(od, f), t, t); }
    if (v === "torn-mark") fs.writeFileSync(path.join(d, "carried.json"), "");
    L = await launch(real(d)); await L.page.waitForFunction(() => !!(window.__mdTest && window.__mdTest.door), null, { timeout: 60000 });
    const lb = await storeMeta(L.page, "legacyBefore"); const mark = readJson(path.join(d, "carried.json"));
    const when = await L.page.evaluate(() => window.md.carry.when());
    await closeApp(L.app);
    console.log(`B320 ${v}: mark ${JSON.stringify(mark).slice(0, 160)} lb ${lb} (first ${lb0})`);
    expect(lb, v).toBe(lb0);
    expect(when, v).toBe(lb0);
    if (mark !== "UNREADABLE") expect(mark.carriedAt, v).toBe(mark0.carriedAt);
    expect(leftTmp(d), v).toEqual([]);
  }
});

// ---------- B324: share.json emptied (a full disk, a kill) never gives this computer a new name ----------
test("B324 share.json written whole and kept twice: an empty or torn share.json keeps the computer's name and folder", async () => {
  const d = tmp("md-h7p-share-"); const folder = tmp("md-h7p-sharef-");
  let L = await launch(real(d)); await setUpReal(L.page);
  const i0 = await L.page.evaluate((f) => window.md.share.set(f), folder);
  await closeApp(L.app);
  expect(i0.device).toMatch(/^mac-[0-9a-f]{10}$/);
  expect(readJson(path.join(d, "share.json.bak")).device).toBe(i0.device);
  for (const bad of ["", "{\"device\":\"mac-01"]) {
    fs.writeFileSync(path.join(d, "share.json"), bad);
    L = await launch(real(d)); await L.page.waitForFunction(() => !!(window.__mdTest && window.__mdTest.door), null, { timeout: 60000 });
    const i = await L.page.evaluate(() => window.md.share.get());
    await closeApp(L.app);
    expect(i.device, JSON.stringify(bad)).toBe(i0.device);
    expect(i.chosen, JSON.stringify(bad)).toBe(folder);
    expect(readJson(path.join(d, "share.json")).device).toBe(i0.device);   // put right from the copy
    expect(leftTmp(d)).toEqual([]);
  }
});

// ---------- B321: a sign-out survives a full disk ----------
test("B321 signing out on a full disk: after freeing space the program opens on the sign-in screen, never as that person", async () => {
  const disk = mountSmallDisk(64);
  try {
    const d = path.join(disk.where, "data"); fs.mkdirSync(d, { mode: 0o700 });
    let L = await launch(real(d)); await setUpReal(L.page);
    // signed out, then in again with "stay signed in" (the sign-out mark goes once it is kept): the next start is signed in
    await signOutUI(L.page); await L.page.waitForSelector('[data-testid="signin"]');
    expect(fs.existsSync(path.join(d, "stay-kept"))).toBe(false);
    await signIn(L.page, "Mara Example", "pass-12345", { stay: true }); await L.page.waitForSelector(".shell");
    await expect.poll(() => fs.existsSync(path.join(d, "stay-kept"))).toBe(true);
    await closeApp(L.app);
    L = await launch(real(d)); expect(await look(L.page)).toBe("shell");
    // the disk fills; the store can't write any more (as after a refused write on a full disk: B275 refuses every later write);
    // Sign out (the store refuses to forget "stay signed in")
    const filler = fillDisk(disk.where, 0);
    await L.page.evaluate(() => { window.__mdTest.backend.failed = "disk full (test)"; });
    await signOutUI(L.page);
    await L.page.waitForSelector('[data-testid="signin"], [data-testid="disk-full"]', { timeout: 20000 });
    const forgotten = await L.page.evaluate(async () => { const l = await window.__mdTest.backend.load(); return l.meta["local:session"] ?? null; }).catch(() => "unknown");
    console.log(`B321 full disk: session in the store after the sign-out: ${JSON.stringify(forgotten)}`);
    expect(forgotten && forgotten.personId).toBeTruthy();             // the store still says "stay signed in"
    expect(fs.existsSync(path.join(d, "stay-kept"))).toBe(false);   // removed first: needs no space
    await kill9(L.app, L.pid);
    fs.unlinkSync(filler);
    L = await launch(real(d)); const s = await look(L.page);
    expect(s).toBe("signin");
    await closeApp(L.app);
  } finally { disk.detach(); }
});

// ---------- B321: a sign-out survives a screen that hangs while it is written ----------
test("B321 the screen hangs while signing out (and the program is quit): the next start is on the sign-in screen", async () => {
  for (let i = 0; i < 2; i++) {
    const d = tmp("md-h7p-hold-");
    let L = await launch(real(d)); await setUpReal(L.page);
    await signOutUI(L.page); await signIn(L.page, "Mara Example", "pass-12345", { stay: true }); await L.page.waitForSelector(".shell");
    await closeApp(L.app);
    L = await launch(real(d)); expect(await look(L.page)).toBe("shell");
    // the sign-out's write never finishes (a screen that hangs while writing it)
    await L.page.evaluate(() => { window.__mdTest.backend.setMeta = () => new Promise(() => {}); });
    const rpid = await L.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.getOSProcessId());
    await signOutUI(L.page);
    try { process.kill(rpid, "SIGSTOP"); } catch { /* gone */ }
    void L.app.evaluate(({ app }) => app.quit()).catch(() => {});
    await sleep(5000); try { process.kill(rpid, "SIGCONT"); } catch { /* gone */ }
    for (let k = 0; k < 150 && alive(L.pid); k++) await sleep(100);
    if (alive(L.pid)) await kill9(L.app, L.pid); else await closeApp(L.app);
    L = await launch(real(d)); const s = await look(L.page);
    await closeApp(L.app);
    expect(s, `try ${i}`).toBe("signin");
  }
});

// ---------- B321: never "stay signed in" at the first start after a failed write ----------
test("B321 the first start after a storage failure is on the sign-in screen; after signing in with stay the next start is signed in", async () => {
  const d = tmp("md-h7p-fail-");
  let L = await launch(real(d)); await setUpReal(L.page);
  await signOutUI(L.page); await signIn(L.page, "Mara Example", "pass-12345", { stay: true }); await L.page.waitForSelector(".shell");
  await L.page.evaluate(() => window.md.storage.failed());
  await expect.poll(() => fs.existsSync(path.join(d, "stay-kept"))).toBe(false);
  await kill9(L.app, L.pid);
  L = await launch(real(d)); expect(await look(L.page)).toBe("signin");
  await signIn(L.page, "Mara Example", "pass-12345", { stay: true }); await L.page.waitForSelector(".shell");
  await closeApp(L.app);
  L = await launch(real(d)); expect(await look(L.page)).toBe("shell");
  await closeApp(L.app);
});

// ---------- B322: a start on a completely full disk says so ----------
function runPlain(env, ms = 40000) {
  return new Promise((resolve) => {
    const p = spawn(ELECTRON, [DESKTOP, ...NO_REOPEN], { env: { ...process.env, TZ: "Pacific/Port_Moresby", ...CLEAN, ...env }, stdio: ["ignore", "pipe", "pipe"] });
    let err = ""; p.stderr.on("data", (b) => { err += b; }); p.stdout.on("data", () => {});
    const t = setTimeout(() => { try { p.kill("SIGKILL"); } catch { /* gone */ } resolve({ code: "TIMEOUT", err }); }, ms);
    p.on("exit", (code) => { clearTimeout(t); resolve({ code, err }); });
  });
}
test("B322 starting on a completely full disk ends with the disk words (not silently); a second copy on a roomy disk still ends quietly", async () => {
  const disk = mountSmallDisk(64);
  try {
    const d = path.join(disk.where, "data"); fs.mkdirSync(d, { mode: 0o700 });
    let L = await launch(real(d)); await setUpReal(L.page); await closeApp(L.app);
    const filler = fillDisk(disk.where, 0);
    const r = await runPlain(real(d));
    console.log(`B322 full start: exit ${r.code}; stderr ${JSON.stringify(r.err.slice(-300))}`);
    expect(r.code).toBe(1);
    expect(r.err).toContain(DISK_MSG);
    fs.unlinkSync(filler);
    // a second copy while one is open: no disk words, exit 0
    L = await launch(real(d)); await L.page.waitForSelector('[data-testid="signin"], .shell');
    const r2 = await runPlain(real(d));
    expect(r2.code).toBe(0);
    expect(r2.err).not.toContain(DISK_MSG);
    await closeApp(L.app);
  } finally { disk.detach(); }
});

// ---------- B323: the store can't even be opened on a nearly full disk ----------
test("B323 the carry-over on a nearly full disk shows the disk words (never a technical error); after freeing space it carries completely", async () => {
  const F = oldFixture(Number(process.env.H7_NE || 20000));
  const disk = mountSmallDisk(96);
  try {
    const d = path.join(disk.where, "data"); fs.cpSync(F.fix, d, { recursive: true });
    const filler = fillDisk(disk.where, Number(process.env.H7_LEAVE || 1_000_000));
    const L = await launch(real(d)); const s = await look(L.page);
    const text = await L.page.evaluate(() => document.body.innerText).catch(() => "");
    console.log(`B323 nearly full: ${s}: ${JSON.stringify(text.slice(0, 700))}`);
    await kill9(L.app, L.pid);
    expect(text).not.toMatch(/backing store|indexedDB|Internal error/i);
    expect(s).toBe("disk-full");
    expect(readJson(path.join(d, "carried.json"))).toBe(null);
    fs.unlinkSync(filler);
    const L2 = await launch(real(d)); const s2 = await look(L2.page);
    // round 8 (B330, rules fixer): the door adds its one carry note ("the old program's data carried over") after a carry: not counted here
    const n = await L2.page.evaluate(async () => (await window.__mdTest.backend.load()).changes.filter(c => !(c.recordType === "event" && c.data && c.data.what === "the old program's data carried over")).length).catch(() => -1);
    await closeApp(L2.app);
    expect(["signin", "shell"]).toContain(s2);
    expect(n).toBe(F.changes.length);
  } finally { disk.detach(); }
});

// ---------- B311 / B318: empty password or PIN never sent; Enter submits ----------
test("B311 B318 an empty password or PIN is never sent (no wrong try counted); Enter in a password box presses the main button", async () => {
  const L = await launch(demo(tmp("md-h7p-pw-"))); const page = L.page;
  await page.waitForFunction(() => !!(window.__mdTest && window.__mdTest.door));
  await signIn(page, "Anna Example"); await page.waitForSelector(".shell");
  await page.click('.side [data-view="staff"]'); await page.locator('[data-person="demo-p1"] button.who-cell').click();
  await page.getByTestId("change-my-password").click();
  const box = page.getByTestId("change-password");
  const btn = box.getByRole("button", { name: "Change my password" });
  await expect(btn).toBeDisabled();
  await box.getByLabel("Your password now").press("Enter");
  await box.getByLabel("Your password now").fill("demo"); await box.getByLabel("New password", { exact: true }).fill("anna-new-pass-1");
  await expect(btn).toBeDisabled();
  expect(await page.evaluate(() => window.__mdTest.accounts.wrongPasswordAlerts("demo-p1").length)).toBe(0);
  await box.getByLabel("New password again").fill("anna-new-pass-1");
  await expect(btn).toBeEnabled();
  await box.getByLabel("New password again").press("Enter");         // B318
  await expect(box).toHaveCount(0);
  expect(await page.evaluate(async () => (await window.__mdTest.accounts.signIn("demo-p1", "anna-new-pass-1")).ok)).toBe(true);
  // sign-in: an empty password isn't a try either
  await signOutUI(page); await page.waitForSelector('[data-testid="signin"]');
  const sel = page.getByLabel("Your name"); const lab = (await sel.locator("option").allTextContents()).find(t => t.startsWith("Anna Example")); await sel.selectOption({ label: lab });
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByTestId("signin-error")).toHaveText("Type your password.");
  expect(await page.evaluate(() => window.__mdTest.accounts.wrongPasswordAlerts("demo-p1").length)).toBe(0);
  // a doctor's PIN-reset notice: "Confirm with my PIN" waits for a PIN
  await page.evaluate(async () => { const t = window.__mdTest; await t.register.resetPin(t.door.get("person", "demo-p3"), "demo-p2"); });
  await signIn(page, "Dr Ben Sample"); await page.waitForSelector(".shell");
  const notice = page.getByTestId("home-pin-reset");
  await expect(notice.getByRole("button", { name: "Confirm with my PIN" })).toBeDisabled();
  await notice.getByLabel("My PIN to confirm").press("Enter");
  expect(await page.evaluate(() => window.__mdTest.register.wrongPinAlerts("demo-p2").length)).toBe(0);
  await closeApp(L.app);
});

// ---------- B312: a frozen same-drug line in a count ----------
test("B312 counting a bag with an item that waits for the Head Doctor: that line is read-only with the reason, the rest saves", async () => {
  const L = await launch(demo(tmp("md-h7p-count-"))); const page = L.page;
  await page.waitForFunction(() => !!(window.__mdTest && window.__mdTest.door));
  await signIn(page, "Anna Example"); await page.waitForSelector(".shell");
  const s = await page.evaluate(async () => { const t = window.__mdTest, d = t.door;
    const loc = d.records("line").find(l => l.state === "Active" && d.get("item", l.itemId)?.controlled !== true && /Gauze/.test(d.get("item", l.itemId)?.name ?? ""))?.locationId;
    await t.inventory.addItem(d.get("person", "demo-p1"), { name: "Morphine sulfate 5 mg (demo)", unit: "amp", locationId: loc, qty: 2 });
    const gauze = d.records("line").find(l => l.locationId === loc && l.state === "Active" && /Gauze/.test(d.get("item", l.itemId)?.name ?? ""));
    return { loc, gauze: gauze.id, gauzeQty: gauze.qty, gauzeName: d.get("item", gauze.itemId).name, frozen: !!t.inventory.sameDrugProblem(d.records("item").find(i => i.name === "Morphine sulfate 5 mg (demo)").id) }; });
  expect(s.frozen).toBe(true);
  await page.click('.side [data-view="count"]');
  await page.getByLabel("Place to count").selectOption(s.loc);
  const row = page.locator("tr").filter({ hasText: "Morphine sulfate 5 mg (demo)" });
  await expect(row.getByTestId("count-frozen")).toContainText("Waits for the Head Doctor");
  await expect(row.locator("input")).toHaveCount(0);
  const want = Number(s.gauzeQty) + 3;
  await page.locator(`tr[data-line="${s.gauze}"] input`).fill(String(want));
  await page.getByRole("button", { name: /Save counts/ }).click();
  await expect(page.getByTestId("count-result")).toContainText("Saved: 1 changed");
  expect(await page.evaluate((id) => window.__mdTest.door.get("line", id).qty, s.gauze)).toBe(want);
  await closeApp(L.app);
});

// ---------- B313 / B318: the Head Doctor handover box ----------
test("B313 B318 Head Doctor handover: a wrong Head PIN keeps the box open with the PIN typed and the refusal inside; Enter presses Name Head Doctor", async () => {
  const L = await launch(demo(tmp("md-h7p-head-"))); const page = L.page;
  await page.waitForFunction(() => !!(window.__mdTest && window.__mdTest.door));
  await signIn(page, "Cara Demo"); await page.waitForSelector(".shell");
  const mia = await page.evaluate(async () => {
    const t = window.__mdTest, d = t.door, P = (id) => d.get("person", id);
    try { await t.register.setPin(P("demo-p2"), "13572468", "13572468", "1234"); } catch { await t.register.setPin(P("demo-p2"), "13572468", "13572468"); }
    const mia = await t.accounts.addPerson(P("demo-p3"), { name: "Mia Second", job: "Doctor", level: "Work" });
    await t.accounts.setProfession(P("demo-p3"), mia.id, "Doctor"); await t.accounts.setMedicalCode(P(mia.id), "DEMO-MD-0002");
    await t.register.grant(P("demo-p2"), mia.id); await t.register.setPin(P(mia.id), "24681357", "24681357");
    await t.register.setHead(P("demo-p3"), "demo-p2", true).catch(() => {});
    return mia.id; });
  await page.click('.side [data-view="settings"]');
  await page.locator(`tr[data-person="${mia}"]`).getByRole("checkbox", { name: /Head Doctor/ }).click();
  const box = page.getByTestId("head-pin");
  await expect(box.getByRole("button", { name: "Name Head Doctor" })).toBeDisabled();   // B311: nothing typed yet
  await box.getByLabel("Head Doctor's PIN").fill("99998888");
  await box.getByLabel("Head Doctor's PIN").press("Enter");                               // B318
  await expect(box.getByTestId("head-refusal")).toBeVisible();
  await expect(box).toHaveCount(1);
  await expect(box.getByLabel("Head Doctor's PIN")).toHaveValue("99998888");
  expect(await page.evaluate(() => window.__mdTest.register.heads().map(p => p.id))).toEqual(["demo-p2"]);
  await box.getByLabel("Head Doctor's PIN").fill("13572468");
  await box.getByRole("button", { name: "Name Head Doctor" }).click();
  await expect(box).toHaveCount(0);
  expect(await page.evaluate(() => window.__mdTest.register.heads().map(p => p.id))).toEqual([mia]);
  await closeApp(L.app);
});

// ---------- B314, B316, B317, B319: words and places on the screens ----------
test("B314 B316 B317 B319 sharing details inside the window at 375 px; no “?”; own-computer version words; plain file names, sizes and numbers", async () => {
  const L = await launch(demo(tmp("md-h7p-words-"))); const page = L.page;
  await page.waitForFunction(() => !!(window.__mdTest && window.__mdTest.door));
  await signIn(page, "Cara Demo"); await page.waitForSelector(".shell");
  const r = await page.evaluate(async () => {
    const t = window.__mdTest, d = t.door, P = (id) => d.get("person", id);
    const a = await t.accounts.addPerson(P("demo-p3"), { name: "Ola Same", job: "Nurse", level: "Work" });
    const numA = d.get("person", a.id).staffNo;
    await t.other.apply({ recordType: "person", op: "create", data: { name: "Pia Other", job: "Nurse", level: "Work", staffNo: numA, office: "Clinic" }, by: "demo-p3" });
    await t.other.apply({ recordType: "person", op: "create", data: { name: "Ola Same", job: "Nurse", level: "Work", office: "Clinic" }, by: "demo-p3" });
    await t.other.apply({ recordType: "item", op: "create", data: { name: "Gauze 10×10 cm", unit: "pack" }, by: "demo-p3" }).catch(() => {});
    await t.other.sync(); await d.sync();
    d.versionProblems = () => [{ kind: "older", device: d.device(), count: 1 }];
    await t.settings.add(P("demo-p3"), "category", "Nudge h7").catch(() => {});
    return { numA, taken: d.records("person").filter(p => t.accounts.staffNoTaken(p.id)).map(p => p.id) }; });
  // B316: duplicates on Home never show "?"; B317: the version banner names this computer
  await page.click(".logo").catch(() => {});
  const dups = await page.getByTestId("home-duplicates").innerText();
  expect(dups).not.toMatch(/\(\?|, \?|\?\)/);                      // never a bare "?" for a copy
  expect(dups).toMatch(/without a number/);
  const ver = await page.getByTestId("home-version").innerText();
  expect(ver).toContain("on this computer");
  expect(ver).not.toContain("Update that computer");
  // B319: the second holder's number as stored, "(taken twice)"
  expect(r.taken.length).toBe(1);
  await page.click('.side [data-view="staff"]'); await page.locator(`tr[data-person="${r.taken[0]}"] button.who-cell`).click();
  await expect(page.getByTestId("prof-staffno")).toContainText(`${r.numA} (taken twice)`);
  await expect(page.getByTestId("prof-staffno")).not.toContainText(`${r.numA}-2`);
  // B319: the backups list
  await page.evaluate(() => window.__mdTest.backups.nightly().catch(() => {}));
  await page.click('.side [data-view="settings"]');
  const settingsText = await page.locator(".content").innerText();
  expect(settingsText).not.toContain("REACH SD2");
  expect(settingsText).not.toMatch(/\b0 KB\b/);
  // B316: the register's opening line has a place in words
  await page.click('.side [data-view="cd"]');
  const places = await page.getByTestId("cd-place").allInnerTexts();
  expect(places.length).toBeGreaterThan(0);
  for (const p of places) expect(p).not.toContain("?");
  // B314: at 375 px the sharing details stay inside the window
  await page.setViewportSize({ width: 375, height: 812 }); await sleep(300);
  await page.getByTestId("sync").click();
  const rect = () => page.getByTestId("sync-pop").evaluate(e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth ? "inside" : `${Math.round(r.left)}..${Math.round(r.right)} of ${innerWidth}`; });
  await expect.poll(rect).toBe("inside");
  await closeApp(L.app);
});

// ---------- B325 (screen part): "PIN being set" in the Activity log ----------
test("B325 Activity: a PIN being set without a PIN set after it says plainly that the PIN was not stored", async () => {
  const L = await launch(demo(tmp("md-h7p-pinlog-"))); const page = L.page;
  await page.waitForFunction(() => !!(window.__mdTest && window.__mdTest.door));
  await signIn(page, "Dr Ben Sample"); await page.waitForSelector(".shell");
  await page.evaluate(async () => { const t = window.__mdTest; await t.door.apply({ recordType: "event", op: "create", data: { what: "PIN being set", personId: "demo-p2" }, by: "demo-p2" }); });
  await page.click('.side [data-view="log"]');
  await expect(page.getByText("started setting a new PIN (on this computer)").first()).toBeVisible();
  await expect(page.getByTestId("pin-not-stored")).toHaveCount(1);
  await page.evaluate(async () => { const t = window.__mdTest; await t.register.setPin(t.door.get("person", "demo-p2"), "13572468", "13572468", "1234"); });
  await expect(page.getByTestId("pin-not-stored")).toHaveCount(0);
  await closeApp(L.app);
});

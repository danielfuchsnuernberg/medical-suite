// Hostile round 6, fixer "program": crash consistency and clocks in the program itself. B274 (the carry-over killed at random
// moments), B275 (a full disk: no reload ever starts the store again), B278 (the screen's process killed), B279 (half-written
// backups cleaned up), B281 (idle sign-out and a clock set back), B282 (the backups list in the base's time), B296 (sign-in
// refused by the store: plain words). From the repros of attackers "crash" and "time". Throwaway data folders in the temporary
// folder only (the full disk is a small disk image mounted there). Invented names only.
import { test, expect, _electron as electron } from "@playwright/test";
import path from "node:path"; import fs from "node:fs"; import os from "node:os";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { writeOldStore } from "./hostile5-oldstore.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DESKTOP = path.join(path.resolve(HERE, "../.."), "apps/desktop");
const tmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));
const CLEAN = { MD_TEST: "", MD_TRIAL: "", MD_APPDATA: "", MD_USER_DATA: "", MD_TEST_IDLE: "", MD_TEST_FILEVAULT: "", MD_TEST_EMPTY: "", MD_TEST_OFFLINE: "", MD_TEST_CARRY_SHORT: "" };
const real = (d, more = {}) => ({ MD_TEST: "1", MD_TRIAL: "1", MD_USER_DATA: d, MD_TEST_FILEVAULT: "on", ...more });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
let open = [];
test.setTimeout(600000);
test.afterEach(async () => { for (const a of open) await Promise.race([a.close().catch(() => {}), sleep(8000)]); open = []; });

async function launch(env) {
  const app = await electron.launch({ args: [DESKTOP, ...((env && env.MD_TEST) === "1" ? ["-ApplePersistenceIgnoreState", "YES"] : [])], env: { ...process.env, TZ: "Pacific/Port_Moresby", ...CLEAN, ...env } });
  open.push(app);
  const page = await app.firstWindow({ timeout: 30000 }); await page.waitForLoadState("domcontentloaded").catch(() => {});
  return { app, page, pid: app.process().pid };
}
const closeApp = async (app) => { await Promise.race([app.close().catch(() => {}), sleep(8000)]); open = open.filter(a => a !== app); };
const childPids = (pid) => { try { return execFileSync("/usr/bin/pgrep", ["-P", String(pid)], { encoding: "utf8" }).split("\n").filter(Boolean).map(Number); } catch { return []; } };
/** kill -9 the main process, and wait until it and its helpers are gone */
async function kill9(app, pid) {
  const kids = childPids(pid);
  try { process.kill(pid, "SIGKILL"); } catch { /* gone */ }
  for (let i = 0; i < 200 && (alive(pid) || kids.some(alive)); i++) await sleep(50);
  for (const k of kids) if (alive(k)) try { process.kill(k, "SIGKILL"); } catch { /* gone */ }
  await closeApp(app);
}
async function look(page) {
  await page.waitForSelector('[data-testid="carry-problem"], [data-testid="carry-offer"], [data-testid="setup"], [data-testid="data-lost"], [data-testid="signin"], [data-testid="disk-full"], .shell', { timeout: 60000 }).catch(() => {});
  const screen = await page.evaluate(() => { for (const t of ["carry-problem", "carry-offer", "setup", "data-lost", "signin", "disk-full"]) if (document.querySelector(`[data-testid="${t}"]`)) return t; return document.querySelector(".shell") ? "shell" : document.body.innerText.slice(0, 120); });
  const store = await page.evaluate(async () => { const t = window.__mdTest; if (!t || !t.backend) return null; const l = await t.backend.load(); return { ids: l.changes.map(c => c.messageId), outbox: l.outbox, meta: l.meta }; }).catch(() => null);
  return { screen, store };
}
const readJson = (p) => { try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch { return fs.existsSync(p) ? "UNREADABLE" : null; } };
async function setUpReal(page, name = "Mara Example", pw = "pass-12345") {
  await page.waitForSelector('[data-testid="setup"]', { timeout: 30000 });
  await page.getByLabel("Your name").fill(name); await page.getByLabel("New password", { exact: true }).fill(pw); await page.getByLabel("New password again").fill(pw);
  await page.getByRole("button", { name: "Set up and sign in" }).click(); await page.waitForSelector(".shell");
  await page.waitForFunction(() => window.__mdTest && window.__mdTest.door);
}

// ---------- B274: the carry-over from the older version, killed (kill -9) at seeded random moments ----------
const AT = Date.UTC(2026, 5, 1);
const person = (id, name, level, job, by) => ({ messageId: "old-" + id, at: AT + Number(id.replace(/\D/g, "")), by, app: "MD", recordType: "person", recordId: id, op: "create", data: { name, job, level, office: "Clinic" }, device: "this-computer" });
function prng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
test("B274 the carry-over killed at random moments: never marked done over a short store, never “Set up this computer”, complete after a restart", async () => {
  const NE = Number(process.env.H6_CARRY_EVENTS || 20000), N = Number(process.env.H6_N || 6);
  const fix = tmp("md-h6p-carryfix-");
  const changes = [person("p1", "Mara Example", "Manage", "", "setup"), person("p2", "Kai Testdoc", "Work", "Doctor", "p1")];
  for (let i = 0; i < NE; i++) changes.push({ messageId: "old-e" + i, at: AT + 1000 + i, by: "p1", app: "MD", recordType: "event", recordId: "e" + i, op: "create", data: { what: "note", text: "carried note " + i }, device: "this-computer" });
  const outbox = changes.slice(2).map(c => c.messageId);
  const cred = { salt: "00112233445566778899aabbccddeeff", hash: "ab".repeat(32), iterations: 600000, mustChange: false, setAt: AT, setBy: "p1" };
  writeOldStore(fix, { changes, outbox, meta: { schemaVersion: 2, "local:cred:p1": cred, "local:pin:p2": { ...cred, setBy: "p2" } } });
  const complete = (s) => !!s && changes.every((c, i) => i < 0 || s.ids.includes(c.messageId)) && s.outbox.length >= outbox.length && !!s.meta["local:cred:p1"] && !!s.meta["local:pin:p2"];
  // an undisturbed carry-over, timed: the kills land inside it
  const d0 = tmp("md-h6p-carry0-"); fs.cpSync(fix, d0, { recursive: true });
  const t0 = Date.now(); const L0 = await launch(real(d0));
  let tMark = null; for (let i = 0; i < 2400 && tMark === null; i++) { if (fs.existsSync(path.join(d0, "carried.json"))) tMark = Date.now() - t0; else await sleep(25); }
  const r0 = await look(L0.page); await closeApp(L0.app);
  expect(tMark).not.toBe(null);
  expect(complete(r0.store)).toBe(true);
  const lo = Math.round(tMark * 0.35), hi = Math.round(tMark * 1.05);
  const r = prng(6); const tally = {};
  for (let i = 0; i < N; i++) {
    const delay = Math.round(lo + r() * (hi - lo));
    const d = tmp("md-h6p-carry-"); fs.cpSync(fix, d, { recursive: true });
    const L = await launch(real(d)); const st = Date.now();
    await sleep(Math.max(0, delay - (Date.now() - st)));
    await kill9(L.app, L.pid);
    const markAfterKill = readJson(path.join(d, "carried.json"));
    const L2 = await launch(real(d)); const o = await look(L2.page); await closeApp(L2.app);
    const mark = readJson(path.join(d, "carried.json"));
    const kind = `${markAfterKill ? "marked-before-restart" : "not-marked"}/${o.screen}/${complete(o.store) ? "complete" : "INCOMPLETE"}`;
    tally[kind] = (tally[kind] ?? 0) + 1;
    console.log(`B274 try ${i} kill at ${delay} ms (carry ${tMark} ms): ${kind}`);
    expect(o.screen, `try ${i}`).not.toBe("setup");
    expect(complete(o.store), `try ${i}: ${kind}`).toBe(true);
    expect(mark && mark.via, `try ${i}`).toBe("chromium");
    if (markAfterKill) { expect(markAfterKill.counts.outbox).toBe(outbox.length); expect(markAfterKill.counts.meta).toBe(3); }
  }
  console.log("B274 SUMMARY " + JSON.stringify(tally));
});

// ---------- B275: a full disk: no reload, the plain message; the data is all there at the next start ----------
// fills the disk, leaving about `leave` bytes free: a spare file of that size first, the filler until the disk is full, then the
// spare goes (APFS can refuse even a truncate on a full disk)
const fillDisk = (dir, leave) => {
  const f = path.join(dir, "filler"), spare = path.join(dir, "spare"); for (const x of [f, spare]) try { fs.unlinkSync(x); } catch { /* none */ }
  fs.writeFileSync(spare, Buffer.alloc(leave, 2));
  const fd = fs.openSync(f, "w"); const b = Buffer.alloc(65536, 1);
  for (;;) { try { fs.writeSync(fd, b); } catch { break; } }
  const small = Buffer.alloc(4096, 1); for (;;) { try { fs.writeSync(fd, small); } catch { break; } }
  fs.closeSync(fd); fs.unlinkSync(spare);
  return f;
};
function mountSmallDisk(mb) {
  const base = tmp("md-h6p-disk-"); const img = path.join(base, "small.dmg"); const where = path.join(base, "mnt"); fs.mkdirSync(where);
  execFileSync("/usr/bin/hdiutil", ["create", "-size", `${mb}m`, "-fs", "APFS", "-volname", "MDH6", img], { stdio: "ignore" });
  execFileSync("/usr/bin/hdiutil", ["attach", "-nobrowse", "-mountpoint", where, img], { stdio: "ignore" });
  return { where, detach: () => { try { execFileSync("/usr/bin/hdiutil", ["detach", "-force", where], { stdio: "ignore" }); } catch { /* gone */ } fs.rmSync(base, { recursive: true, force: true }); } };
}
test("B275 a full disk: the plain message, a reload (Start again, the menu) never starts the store again, and every saved change is there at the next start", async () => {
  const disk = mountSmallDisk(64);
  try {
    const d = path.join(disk.where, "data"); fs.mkdirSync(d, { mode: 0o700 });
    const L = await launch(real(d)); await setUpReal(L.page);
    await L.page.evaluate(async () => { const t = window.__mdTest; const m = t.door.records("person").find(p => p.level === "Manage"); await t.accounts.stay(m.id); await t.accounts.addPerson(m, { name: "Nia Example", job: "Nurse", level: "Work" }); });
    const filler = fillDisk(disk.where, 300_000);
    const res = await L.page.evaluate(async () => { const t = window.__mdTest; const m = t.door.records("person").find(p => p.level === "Manage"); const out = [];
      for (let k = 0; k < 400; k++) { try { const cs = await t.door.applyAll([0, 1, 2, 3, 4, 5, 6, 7].map(j => ({ recordType: "event", op: "create", data: { what: "note", text: `full ${k}.${j} ` + "f".repeat(1900) }, by: m.id }))); out.push(cs[0].save); } catch (e) { out.push("ERR " + String(e && e.message || e).slice(0, 60)); } }
      return out; });
    const oks = res.filter(x => !x.startsWith("ERR"));
    expect(res.length - oks.length).toBeGreaterThan(0);                          // the disk filled up: saves were refused
    await expect(L.page.getByTestId("disk-full")).toBeVisible();
    await expect(L.page.getByTestId("disk-full-text")).toHaveText("This computer's disk is full or can't be written. Quit the program, free space, then open it again.");
    fs.unlinkSync(filler); await sleep(500);
    // a reload, as “Start again” or the menu would: the program's page doesn't start again (no database opened again)
    await L.page.reload().catch(() => {});
    await expect(L.page.getByTestId("disk-full-page")).toBeVisible();
    expect(await L.page.evaluate(() => !!window.__mdTest)).toBe(false);
    // “Start again” on a broken screen: no reload either (the screens' own way)
    expect(await L.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.getURL())).toMatch(/^app:\/\/md\//);
    await closeApp(L.app);
    const L2 = await launch(real(d)); const o = await look(L2.page);
    const all = await L2.page.evaluate(async () => (await window.__mdTest.backend.load()).changes).catch(() => []);
    await closeApp(L2.app);
    const saves = new Set(all.map(c => c.save).filter(Boolean));
    expect(o.screen).toBe("signin");                                               // B321 (round 7): never "stay signed in" after a failed write; the data is all there (below)
    expect(oks.filter(s => !saves.has(s))).toEqual([]);                            // every save reported as saved is there
    expect(all.some(c => c.recordType === "person" && c.data && c.data.name === "Nia Example")).toBe(true);
  } finally { disk.detach(); }
});

test("B275 Start again on a broken screen and the recovery screens never reload after a failed write", async () => {
  const d = tmp("md-h6p-start-");
  const L = await launch(real(d)); await setUpReal(L.page);
  // a real write failure, as Chromium gives it once the disk is full: the backend's own report
  await L.page.evaluate(() => { const b = window.__mdTest.backend; b.failed = null; b.onFailure && b.onFailure("QuotaExceededError"); });
  await expect(L.page.getByTestId("disk-full")).toBeVisible();
  // the page asks to start again (as Start again did): main refuses it, the page stays as it is (never opened afresh)
  await L.page.evaluate(() => { window.__h6stay = 1; setTimeout(() => location.reload(), 0); });
  await sleep(1500);
  const after = await L.app.evaluate(async ({ BrowserWindow }) => { const wc = BrowserWindow.getAllWindows()[0].webContents; return wc.executeJavaScript("({ stay: window.__h6stay === 1, full: !!document.querySelector('[data-testid=\"disk-full\"]'), page: !!document.querySelector('[data-testid=\"disk-full-page\"]') })"); });
  expect(after.page || (after.stay && after.full), JSON.stringify(after)).toBe(true);
  // a reload from outside the page (the menu's Reload): only the plain page, no database
  await L.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.reload());
  await sleep(1500);
  const after2 = await L.app.evaluate(async ({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.executeJavaScript("({ test: !!window.__mdTest, text: document.body.innerText })"));
  expect(after2.test).toBe(false);
  expect(after2.text).toContain("Quit the program, free space, then open it again.");
  // Quit: the program quits
  const pid = L.pid; await closeApp(L.app);
  expect(alive(pid)).toBe(false);
});

// ---------- B278: the screen's process killed ----------
test("B278 the screen's process killed: a plain message, then the program starts again (never a dead blank window)", async () => {
  const d = tmp("md-h6p-gone-");
  const L = await launch(real(d)); await setUpReal(L.page);
  await L.page.evaluate(async () => { const t = window.__mdTest; const m = t.door.records("person").find(p => p.level === "Manage"); await t.accounts.stay(m.id); });
  await L.app.evaluate(({ dialog }) => { global.__asked = []; dialog.showMessageBox = async (...a) => { global.__asked.push(a.find(x => x && x.message)); return { response: 0 }; }; });
  const exited = new Promise(res => L.app.process().once("exit", res));
  const rpid = await L.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.getOSProcessId());
  process.kill(rpid, "SIGKILL");
  await Promise.race([exited, sleep(15000)]);
  expect(alive(L.pid)).toBe(false);                                                // answered “Open the program again”: it quit to start anew
  open = open.filter(a => a !== L.app);
  const L2 = await launch(real(d)); const o = await look(L2.page);
  expect(o.screen).toBe("shell");
  await closeApp(L2.app);
});
test("B278 the dialog says what happened", async () => {
  const d = tmp("md-h6p-gone2-");
  const L = await launch(real(d)); await setUpReal(L.page);
  await L.app.evaluate(({ dialog }) => { global.__asked = []; dialog.showMessageBox = (...a) => { global.__asked.push(a.find(x => x && x.message)); return new Promise(() => {}); }; });
  const rpid = await L.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.getOSProcessId());
  process.kill(rpid, "SIGKILL");
  let asked = []; for (let i = 0; i < 100 && !asked.length; i++) { await sleep(100); asked = await L.app.evaluate(() => global.__asked); }
  expect(asked[0].message).toBe("The program's screen stopped");
  expect(asked[0].buttons).toEqual(["Open the program again", "Quit"]);
  expect(asked[0].detail).toMatch(/What was saved before is kept on this computer/);
  await kill9(L.app, L.pid);
});

// ---------- B279: half-written backups ----------
test("B279 half-written backups (.part) are removed at start and after a backup; a refused backup leaves none", async () => {
  const d = tmp("md-h6p-part-"); const b = path.join(d, "backups"); fs.mkdirSync(b, { recursive: true, mode: 0o700 });
  fs.writeFileSync(path.join(b, "medical-suite-backup-2026-11-20.json.part"), "x".repeat(1000));
  fs.writeFileSync(path.join(b, "not-ours.json.part"), "keep");
  let L = await launch(real(d)); await setUpReal(L.page);
  expect(fs.existsSync(path.join(b, "medical-suite-backup-2026-11-20.json.part"))).toBe(false);
  expect(fs.existsSync(path.join(b, "not-ours.json.part"))).toBe(true);           // only names the program makes
  // left by a backup killed while it was written (made while the program runs), then the next backup
  fs.writeFileSync(path.join(b, "medical-suite-backup-2026-11-21.json.part"), "y".repeat(1000));
  await L.page.evaluate(() => window.md.backups.save("medical-suite-backup-2026-11-22.json", JSON.stringify({ x: 1 })));
  expect(fs.existsSync(path.join(b, "medical-suite-backup-2026-11-21.json.part"))).toBe(false);
  // a backup whose write is refused (here: its name is taken by a folder, so the last step fails) leaves no .part
  fs.mkdirSync(path.join(b, "medical-suite-backup-2026-11-23.json"));
  const err = await L.page.evaluate(() => window.md.backups.save("medical-suite-backup-2026-11-23.json", JSON.stringify({ x: 2 })).then(() => "saved", e => String(e.message || e)));
  expect(err).not.toBe("saved");
  expect(fs.readdirSync(b).filter(n => /^medical-suite-backup-.*\.part$/.test(n))).toEqual([]);
  await closeApp(L.app);
});

// ---------- B281: idle sign-out and the Mac's clock ----------
test("B281 idle sign-out: the clock set back an hour gives no extra time", async () => {
  const L = await launch(real(tmp("md-h6p-idle-"), { MD_TEST_IDLE: "7000:4500" })); const page = L.page;
  await setUpReal(page);
  await page.clock.install({ time: Date.now() });
  await page.keyboard.press("Shift");                       // last action now
  await page.clock.setSystemTime(Date.now() - 3600_000);    // the Mac's clock goes back an hour
  await expect(page.getByTestId("signin")).toBeVisible({ timeout: 15000 });
});
test("B281 idle sign-out: the clock jumping forward (a Mac waking from sleep) signs out at once", async () => {
  const L = await launch(real(tmp("md-h6p-idle2-"), { MD_TEST_IDLE: "60000:50000" })); const page = L.page;
  await setUpReal(page);
  await page.clock.install({ time: Date.now() });
  await page.keyboard.press("Shift");
  await page.clock.setSystemTime(Date.now() + 3600_000);    // an hour later on the wall clock; the steady clock barely moved
  await expect(page.getByTestId("signin")).toBeVisible({ timeout: 5000 });
});
test("B281 idle sign-out: a key press keeps the person signed in (time counts from the last one)", async () => {
  const L = await launch(real(tmp("md-h6p-idle3-"), { MD_TEST_IDLE: "4000:3000" })); const page = L.page;
  await setUpReal(page);
  for (let i = 0; i < 4; i++) { await sleep(1500); await page.keyboard.press("Shift"); }
  await expect(page.locator(".shell")).toBeVisible();
  await expect(page.getByTestId("signin")).toBeVisible({ timeout: 10000 });
});

// ---------- B282: the saved-backups list in the base's time ----------
test("B282 saved backups: “written” in the base's date and time and the country's date style, not the Mac's zone", async () => {
  const d = tmp("md-h6p-zone-");
  const L = await launch(real(d, { TZ: "America/Denver" })); const page = L.page;
  await setUpReal(page);
  await page.evaluate(async () => {
    const t = window.__mdTest; const me = t.accounts.people().find(p => p.name === "Mara Example");
    await t.settings.saveBase(me, { baseName: "Port Moresby base", country: "PG", timeZone: "Pacific/Port_Moresby", dateStyle: "long", dayShift: "07:00–19:00", nightShift: "19:00–07:00" });
    await window.md.backups.save("medical-suite-backup-2026-11-29.json", JSON.stringify({ x: 1 }));
  });
  // written at 01:00 on 29 November in Port Moresby (08:00 on 28 November in Denver)
  const at = Date.UTC(2026, 10, 28, 15, 0) / 1000;
  fs.utimesSync(path.join(d, "backups", "medical-suite-backup-2026-11-29.json"), at, at);
  await page.click('.side [data-view="settings"]');
  const row = page.locator('[data-backup="medical-suite-backup-2026-11-29.json"]');
  await expect(row).toContainText("written 29 Nov 2026, 01:00");   // the country's "long" style, as every other screen
  await expect(row).not.toContainText("28 Nov");
});

// ---------- B296: the store refuses while signing in ----------
test("B296 sign-in: a refusal of the store during the check gives a plain message, never “Refused … Nothing was saved”", async () => {
  const d = tmp("md-h6p-signin-");
  const L = await launch(real(d)); const page = L.page;
  await setUpReal(page);
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForSelector('[data-testid="signin"]');
  await page.evaluate(() => { window.__mdTest.accounts.signIn = async () => { throw new Error("Refused: made by Mara Example while archived; made more than 3 days after it. Nothing was saved."); }; });
  await page.getByLabel("Your name").selectOption({ label: "Mara Example" });
  await page.getByLabel("Password", { exact: true }).fill("pass-12345");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByTestId("signin-error")).toHaveText("Not signed in: this computer couldn't finish signing in just now. Try again; if it happens again, tell a Manage-level person.");
  await expect(page.getByTestId("signin-error")).not.toContainText("Refused");
});

// ---------- B285: a carried-over store keeps its old-program boundary (the carry-over time), whatever arrives ----------
const FIXTURE = process.env.MD_V143_FIXTURE || "/private/tmp/claude-501/-Users-danielfuchs-Documents-GitHub-medical-suite/364d7284-42b3-4267-9961-e1bdc1cbeefd/scratchpad/fixtures/v143";
test("B285 data of the real older program (143d8e6): the boundary is the carry-over time, a forged back-dated line moves nothing and refuses nothing more of the old month", async () => {
  test.skip(!fs.existsSync(path.join(FIXTURE, "expected-real.json")), `the 143d8e6 fixture isn't at ${FIXTURE} (see hostile5-program.spec.mjs)`);
  const want = JSON.parse(fs.readFileSync(path.join(FIXTURE, "expected-real.json"), "utf8"));
  const oldIds = want.dump.changes.map(c => c.messageId);
  const d = tmp("md-h6p-b285-"); fs.cpSync(path.join(FIXTURE, "real"), d, { recursive: true });
  const state = (page) => page.evaluate(async (ids) => { const t = window.__mdTest; const l = await t.backend.load(); const refused = t.door.refused().map(r => r.messageId);
    return { lb: l.meta.legacyBefore, refusedOld: ids.filter(id => refused.includes(id)), kept: ids.filter(id => t.door.messages().some(m => m.messageId === id)).length, refused }; }, oldIds);
  let L = await launch(real(d)); await L.page.waitForFunction(() => !!(window.__mdTest && window.__mdTest.door), null, { timeout: 30000 });
  const mark = readJson(path.join(d, "carried.json"));
  expect(mark.via).toBe("chromium");
  const when = Date.parse(mark.carriedAt);
  let s = await state(L.page);
  expect(s.lb).toBe(when);                                        // the boundary is this computer's carry-over time
  expect(s.kept).toBe(oldIds.length);
  // nothing of the old month is refused (rules fixer: an old action's parts are checked in the order the action made them)
  const refusedAtOpen = s.refusedOld;
  expect(refusedAtOpen).toEqual([]);
  // a shared folder with another computer's file holding a forged, back-dated "system" line in today's format
  const folder = tmp("md-h6p-b285f-");
  await L.page.evaluate((f) => window.md.share.set(f), folder);
  fs.writeFileSync(path.join(folder, "mac-bbbbbbbbbb.changes"), JSON.stringify({ messageId: "mac-bbbbbbbbbb~forged1", at: 1, by: "system", app: "MD", recordType: "event", recordId: "forged1", op: "create", data: { what: "signed in" }, device: "mac-bbbbbbbbbb", format: 1 }) + "\n");
  await closeApp(L.app);
  L = await launch(real(d)); await L.page.waitForFunction(() => !!(window.__mdTest && window.__mdTest.door && window.__mdTest.door.transport()), null, { timeout: 30000 });
  await L.page.evaluate(async () => { for (let i = 0; i < 3; i++) await window.__mdTest.door.sync(); });
  s = await state(L.page);
  expect(await L.page.evaluate(() => window.__mdTest.door.messages().some(m => m.messageId === "mac-bbbbbbbbbb~forged1") || window.__mdTest.door.refused().some(r => r.messageId === "mac-bbbbbbbbbb~forged1"))).toBe(true);   // it was read
  expect(s.lb).toBe(when);                                        // not moved
  expect(s.refusedOld).toEqual(refusedAtOpen); expect(s.kept).toBe(oldIds.length);   // nothing more of the old month refused
  await closeApp(L.app);
});

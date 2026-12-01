// Hostile round 8, fixer "program": B327 ("may stay signed in" decided at every ask: window closed and opened again from the Dock,
// a page started again), B328 (a damaged store on a nearly full disk: the recovery screen, not "disk full"), B329 (share.json's
// copy kept in step), B336 (recovered from this computer's own older backup: its own later changes are its own), B338 (taking the
// data from the folder with a wrong clock: the clock is named), B345 (the other computer's restore question names the stock
// lines), B346 (FileVault checked again while open; closing after an idle sign-out asks nothing). Throwaway data folders in the
// temporary folder only (a nearly full disk is a small disk image mounted there). Invented names only.
import { test, expect, _electron as electron } from "@playwright/test";
import path from "node:path"; import fs from "node:fs"; import os from "node:os";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { signIn } from "./sign-in.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DESKTOP = path.join(path.resolve(HERE, "../.."), "apps/desktop");
const tmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));
const CLEAN = { MD_TEST: "", MD_TRIAL: "", MD_APPDATA: "", MD_USER_DATA: "", MD_TEST_IDLE: "", MD_TEST_FILEVAULT: "", MD_TEST_EMPTY: "", MD_TEST_OFFLINE: "", MD_TEST_CARRY_SHORT: "", MD_TEST_FV_EVERY: "" };
const real = (d, more = {}) => ({ MD_TEST: "1", MD_TRIAL: "1", MD_USER_DATA: d, MD_TEST_FILEVAULT: "on", ...more });
// macOS asks "reopen the windows?" after repeated kills; this start-only setting skips that question for these test starts
const NO_REOPEN = ["-ApplePersistenceIgnoreState", "YES"];
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
let open = [];
test.setTimeout(600000);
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
const closeApp = async (app) => { const pid = app.__pid; await Promise.race([app.close().catch(() => {}), sleep(8000)]); open = open.filter(a => a !== app); for (let i = 0; i < 100 && pid && alive(pid); i++) await sleep(100); if (pid && alive(pid)) try { process.kill(pid, "SIGKILL"); } catch { /* gone */ } };
async function look(page) {
  await page.waitForSelector('[data-testid="carry-problem"], [data-testid="carry-offer"], [data-testid="setup"], [data-testid="data-lost"], [data-testid="signin"], [data-testid="disk-full"], [data-testid="disk-full-page"], [data-testid="filevault-off"], .shell', { timeout: 60000 }).catch(() => {});
  await sleep(400);
  return page.evaluate(() => { for (const t of ["carry-problem", "carry-offer", "setup", "data-lost", "signin", "disk-full", "disk-full-page", "filevault-off"]) if (document.querySelector(`[data-testid="${t}"]`)) return t; return document.querySelector(".shell") ? "shell" : "OTHER: " + document.body.innerText.slice(0, 200).replace(/\n/g, " | "); }).catch(e => "PAGE GONE " + String(e).slice(0, 60));
}
async function setUpReal(page, name = "Mara Example", pw = "pass-12345") {
  await page.waitForSelector('[data-testid="setup"]', { timeout: 30000 });
  await page.getByLabel("Your name").fill(name); await page.getByLabel("New password", { exact: true }).fill(pw); await page.getByLabel("New password again").fill(pw);
  await page.getByRole("button", { name: "Set up and sign in" }).click(); await page.waitForSelector(".shell");
  await page.waitForFunction(() => window.__mdTest && window.__mdTest.door);
}
// stock is changed by a doctor or nurse: a second Manage person sets Mara's profession (nobody sets their own)
const makeNurse = (page) => page.evaluate(async () => { const t = window.__mdTest; const me = t.accounts.people().find(p => p.name === "Mara Example"); const bea = await t.accounts.addPerson(me, { name: "Bea Example", level: "Manage" }); await t.door.apply({ recordType: "person", recordId: me.id, op: "set", data: { profession: "Nurse" }, by: bea.id }); });
const signOutUI = (page) => page.locator(".topbar").getByRole("button", { name: "Sign out" }).click();
const marks = (d) => ["stay-kept", "signed-out", "marks-ready"].filter(n => fs.existsSync(path.join(d, n))).join(",") || "none";
const sessionOf = (page) => page.evaluate(async () => { const t = window.__mdTest; if (!t || !t.backend) return "no store"; const l = await t.backend.load(); return l.meta["local:session"] ? l.meta["local:session"].personId : null; }).catch(() => "page gone");
const ipc = (page, what, ...args) => page.evaluate(async ([w, a]) => { const [g, f] = w.split("."); try { return { ok: await window.md[g][f](...a) }; } catch (x) { return { err: String(x && x.message || x).replace(/^Error invoking remote method '[^']+': (Error: )?/, "") }; } }, [what, args]);
// a macOS user closes the window (red button: the program keeps running in the Dock) and clicks the Dock icon
async function closeWindowAndReopen(app) {
  await app.evaluate(({ BrowserWindow }) => { const [w] = BrowserWindow.getAllWindows(); if (w) w.close(); });
  for (let i = 0; i < 80; i++) { const n = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length).catch(() => -1); if (n === 0) break; await sleep(100); }
  expect(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)).toBe(0);   // the program still runs, no window
  const p = app.waitForEvent("window", { timeout: 20000 });
  await app.evaluate(({ app }) => app.emit("activate"));
  const page = await p; await page.waitForLoadState("domcontentloaded").catch(() => {});
  return page;
}
/** Spoils the store's files (as a broken disk would): the program can't read them any more. */
function damage(d) {
  const idb = path.join(d, "IndexedDB");
  for (const f of fs.readdirSync(idb, { recursive: true }).map(n => path.join(idb, n)).filter(f => fs.statSync(f).isFile() && /(\.ldb|\.log|MANIFEST-\d+)$/.test(f))) {
    const b = fs.readFileSync(f); for (let i = 0; i < b.length; i += 7) b[i] ^= 0x5a; fs.writeFileSync(f, b);
  }
}

// ---------- B327: "may stay signed in" decided at every ask ----------
test("B327 'stay signed in' survives closing the window and opening it again from the Dock (normal use)", async () => {
  const d = tmp("md-h8p-stay-");
  let L = await launch(real(d)); await setUpReal(L.page);
  await signOutUI(L.page); await L.page.waitForSelector('[data-testid="signin"]');
  await closeApp(L.app);
  L = await launch(real(d)); expect(await look(L.page)).toBe("signin");
  await signIn(L.page, "Mara Example", "pass-12345", { stay: true }); await L.page.waitForSelector(".shell"); await sleep(500);
  expect(marks(d)).toContain("stay-kept");
  const page = await closeWindowAndReopen(L.app);
  expect(await look(page)).toBe("shell");
  expect(await sessionOf(page)).toBeTruthy();                                // the store's "stay signed in" is not erased
  await closeApp(L.app);
  L = await launch(real(d)); expect(await look(L.page)).toBe("shell");      // and the next real start keeps it too
  await closeApp(L.app);
});

for (const how of ["Dock", "reload"]) test(`B327 a sign-out whose write never finishes is kept when the page opens again in the same program (${how})`, async () => {
  const d = tmp("md-h8p-hang-");
  let L = await launch(real(d)); await setUpReal(L.page);
  await signOutUI(L.page); await signIn(L.page, "Mara Example", "pass-12345", { stay: true }); await L.page.waitForSelector(".shell");
  await closeApp(L.app);
  L = await launch(real(d)); expect(await look(L.page)).toBe("shell");      // "stay signed in" honoured at this start
  await L.page.evaluate(() => { window.__mdTest.backend.setMeta = () => new Promise(() => {}); });   // the sign-out's store write hangs
  await signOutUI(L.page);
  await L.page.waitForSelector('[data-testid="signin"]', { timeout: 5000 }).catch(() => {});
  expect(marks(d)).not.toContain("stay-kept");
  let page;
  if (how === "Dock") page = await closeWindowAndReopen(L.app);
  else { page = L.page; await L.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.reload()); await sleep(1500); }
  expect(await look(page)).toBe("signin");
  expect(await sessionOf(page)).toBe(null);                                  // and the store forgets it too
  await closeApp(L.app);
});

// ---------- B328: a damaged store on a nearly full disk ----------
function mountSmallDisk(mb) {
  const base = tmp("md-h8p-disk-"); const img = path.join(base, "small.dmg"); const where = path.join(base, "mnt"); fs.mkdirSync(where);
  execFileSync("/usr/bin/hdiutil", ["create", "-size", `${mb}m`, "-fs", "APFS", "-volname", "MDH8P", img], { stdio: "ignore" });
  execFileSync("/usr/bin/hdiutil", ["attach", "-nobrowse", "-mountpoint", where, img], { stdio: "ignore" });
  return { where, detach: () => { try { execFileSync("/usr/bin/hdiutil", ["detach", "-force", where], { stdio: "ignore" }); } catch { /* gone */ } fs.rmSync(base, { recursive: true, force: true }); } };
}
test("B328 a damaged store on a disk with 40 MB free: the recovery screen with the backups, not 'disk full'; 'stay signed in' kept", async () => {
  const disk = mountSmallDisk(100);
  try {
    const d = path.join(disk.where, "data"); fs.mkdirSync(d, { recursive: true, mode: 0o700 });
    let L = await launch(real(d)); await setUpReal(L.page);
    await signOutUI(L.page); await signIn(L.page, "Mara Example", "pass-12345", { stay: true }); await L.page.waitForSelector(".shell");
    await closeApp(L.app);
    const idb = path.join(d, "IndexedDB"); const dbdir = fs.readdirSync(idb).find(n => /^app_md.*leveldb$/.test(n));
    fs.renameSync(path.join(idb, dbdir), path.join(d, "saved-db")); fs.writeFileSync(path.join(idb, dbdir), "not a folder");
    const st = fs.statfsSync(d); const fr = Number(st.bavail) * Number(st.bsize);
    fs.writeFileSync(path.join(disk.where, "filler"), Buffer.alloc(Math.max(0, fr - 40e6), 1));
    const free = Number(fs.statfsSync(d).bavail) * Number(fs.statfsSync(d).bsize);
    expect(free).toBeLessThan(64e6); expect(free).toBeGreaterThan(20e6);
    L = await launch(real(d)); const s = await look(L.page);
    await closeApp(L.app);
    expect(s).toBe("data-lost");
    expect(marks(d)).toContain("stay-kept");                                   // not taken as a storage failure
    fs.unlinkSync(path.join(idb, dbdir)); fs.renameSync(path.join(d, "saved-db"), path.join(idb, dbdir)); fs.rmSync(path.join(disk.where, "filler"), { force: true });
    L = await launch(real(d)); expect(await look(L.page)).toBe("shell"); await closeApp(L.app);
  } finally { disk.detach(); }
});

// ---------- B329: share.json's copy kept in step ----------
test("B329 share.json.bak is put back in step with share.json; after 'Forget the shared folder' a lost share.json never brings the folder back", async () => {
  const d = tmp("md-h8p-share-"), folder = tmp("md-h8p-sharedir-"), old = tmp("md-h8p-oldshare-");
  let L = await launch(real(d)); await setUpReal(L.page);
  expect((await ipc(L.page, "share.set", folder)).err).toBeUndefined();
  const dev = JSON.parse(fs.readFileSync(path.join(d, "share.json"), "utf8")).device;
  await closeApp(L.app);
  // a copy one step older (its write failed, or a crash between the two writes)
  fs.writeFileSync(path.join(d, "share.json.bak"), JSON.stringify({ device: dev, folder: old }));
  L = await launch(real(d)); await look(L.page);
  expect((await ipc(L.page, "share.get")).ok.chosen).toBe(folder);
  expect(JSON.parse(fs.readFileSync(path.join(d, "share.json.bak"), "utf8"))).toEqual(JSON.parse(fs.readFileSync(path.join(d, "share.json"), "utf8")));
  // forget the folder; the copy is cleared too
  expect((await ipc(L.page, "share.forget")).ok.chosen).toBe(null);
  expect(JSON.parse(fs.readFileSync(path.join(d, "share.json.bak"), "utf8")).folder).toBeUndefined();
  await closeApp(L.app);
  // a stale copy left by an older version, then share.json lost (deleted by hand, a one-file restore): never the forgotten folder
  fs.writeFileSync(path.join(d, "share.json.bak"), JSON.stringify({ device: dev, folder }));
  L = await launch(real(d)); await look(L.page);
  expect((await ipc(L.page, "share.get")).ok.chosen).toBe(null);              // read once: the copy is put in step
  await closeApp(L.app);
  fs.rmSync(path.join(d, "share.json"));
  L = await launch(real(d)); await look(L.page);
  const info = (await ipc(L.page, "share.get")).ok;
  await closeApp(L.app);
  expect(info.chosen).toBe(null);
  expect(info.device).toBe(dev);
  expect(fs.readdirSync(d).filter(n => n.endsWith(".tmp"))).toEqual([]);
});

// ---------- B336 / B338: the recovery screen on a computer that shares a folder ----------
async function sharingMacWithBackup(d, folder) {
  let L = await launch(real(d)); await setUpReal(L.page);
  expect((await ipc(L.page, "share.set", folder)).err).toBeUndefined();
  await closeApp(L.app);
  L = await launch(real(d)); await look(L.page);
  await L.page.waitForFunction(() => window.__mdTest && window.__mdTest.door && window.__mdTest.door.transport(), null, { timeout: 20000 });
  await L.page.evaluate(() => window.__mdTest.door.sync());
  const name = await L.page.evaluate(async () => { await window.__mdTest.backups.nightly(); const l = await window.md.backups.list(); return l.length ? l[0].name : null; });   // this computer's own backup
  // work after the backup, shared through the folder
  await L.page.evaluate(async () => { const t = window.__mdTest; const me = t.door.records("person").find(p => p.level === "Manage"); await t.accounts.addPerson(me, { name: "Rita Later", job: "Nurse", level: "Work" }); await t.door.sync(); });
  await sleep(300); await closeApp(L.app);
  return name;
}
test("B336 recovered from this computer's own older backup: its own later changes in its folder file are its own (no 'another computer using this name')", async () => {
  const d = tmp("md-h8p-recover-"), folder = tmp("md-h8p-recoverdir-");
  const name = await sharingMacWithBackup(d, folder);
  expect(name).toBeTruthy();
  damage(d);
  let L = await launch(real(d));
  await expect(L.page.getByTestId("data-lost")).toBeVisible({ timeout: 20000 });
  await L.page.getByTestId("data-lost-pick").selectOption(name);
  await L.page.getByRole("checkbox").first().check();
  await L.page.getByTestId("data-lost-restore").click();
  await L.page.waitForFunction(() => window.__mdTest && window.__mdTest.door && window.__mdTest.door.transport(), null, { timeout: 30000 });
  for (let i = 0; i < 3; i++) await L.page.evaluate(() => window.__mdTest.door.sync());
  const r = await L.page.evaluate(() => { const d = window.__mdTest.door; return { clones: d.sameNameChanges(), people: d.records("person").map(p => p.name).sort() }; });
  await closeApp(L.app);
  expect(r.people).toContain("Rita Later");                                    // its own later change taken back
  expect(r.clones).toBe(0);                                                    // and not taken as another computer's
});

test("B338 taking the data from the shared folder with the clock a year behind: the screen names the date and time, not iCloud", async () => {
  const d = tmp("md-h8p-clock-"), folder = tmp("md-h8p-clockdir-");
  await sharingMacWithBackup(d, folder);
  damage(d);
  const L = await launch(real(d));
  await expect(L.page.getByTestId("data-lost")).toBeVisible({ timeout: 20000 });
  await L.page.evaluate(() => { const real = Date.now.bind(Date); Date.now = () => real() - 365 * 864e5; });   // this Mac's clock set back a year
  await L.page.getByTestId("data-lost-refill").click();
  const why = L.page.getByTestId("data-lost-folder-why");
  await expect(why).toContainText("this computer's date and time are wrong", { timeout: 20000 });
  await expect(why).not.toContainText("iCloud");
  await closeApp(L.app);
});

// ---------- B345: the other computer's restore question names what changes ----------
test("B345 the other computer's restore question names the stock lines it sets back (item in place), as the restoring computer's preview does", async () => {
  const a = tmp("md-h8p-ra-"), b = tmp("md-h8p-rb-"), folder = tmp("md-h8p-rdir-");
  let A = await launch(real(a)); await setUpReal(A.page); await makeNurse(A.page);
  const text = await A.page.evaluate(async () => {
    const t = window.__mdTest; const me = t.door.records("person").find(p => p.level === "Manage");
    const store = t.door.records("location").find(l => l.kind === "store");
    await t.inventory.addItem(t.accounts.person(me.id), { name: "Gauze pad (DEMO)", unit: "pack", locationId: store.id, qty: 40 });
    return t.backups.exportFile(t.accounts.person(me.id)).text;
  });
  const lineId = await A.page.evaluate(() => window.__mdTest.door.records("line")[0].id);
  await A.page.evaluate(async (id) => { const t = window.__mdTest; const me = t.door.records("person").find(p => p.level === "Manage"); await t.inventory.adjust(t.accounts.person(me.id), id, "dispense", 5); }, lineId);
  // B356 (30 Nov 2026): a base setting changed after the backup is named in plain words too, never "a settings"
  await A.page.evaluate(async () => { const t = window.__mdTest; const me = t.door.records("person").find(p => p.level === "Manage"); await t.settings.saveBase(t.accounts.person(me.id), { baseName: "Second base (DEMO)", country: "PG", timeZone: "Pacific/Port_Moresby", dateStyle: "long", dayShift: "07:00-19:00", nightShift: "19:00-07:00" }); });
  await closeApp(A.app);
  fs.cpSync(path.join(a, "IndexedDB"), path.join(b, "IndexedDB"), { recursive: true });   // B holds the same data (as after joining)
  A = await launch(real(a)); await look(A.page);
  expect((await ipc(A.page, "share.set", folder)).err).toBeUndefined();
  let B = await launch(real(b)); await look(B.page);
  expect((await ipc(B.page, "share.set", folder)).err).toBeUndefined();
  await closeApp(B.app); await closeApp(A.app);
  A = await launch(real(a)); await signIn(A.page, "Mara Example", "pass-12345"); await A.page.waitForSelector(".shell");
  await A.page.waitForFunction(() => window.__mdTest.door.transport(), null, { timeout: 20000 });
  await A.page.evaluate(async (backup) => {
    const t = window.__mdTest; const tr = t.door.transport(); const me = t.door.records("person").find(p => p.level === "Manage");
    await t.door.sync(); await t.door.setTransport(null);
    await t.backups.restore(t.accounts.person(me.id), backup, true);
    await t.door.setTransport(tr, { all: true }); await t.door.sync();
  }, text);
  await closeApp(A.app);
  B = await launch(real(b)); await signIn(B.page, "Mara Example", "pass-12345"); await B.page.waitForSelector(".shell");
  await B.page.waitForFunction(() => window.__mdTest.door.transport(), null, { timeout: 20000 });
  for (let i = 0; i < 2; i++) await B.page.evaluate(() => window.__mdTest.door.sync());
  await B.page.click('.side [data-view="home"]');
  const box = B.page.getByTestId("home-restore");
  await expect(box).toContainText("Take it over?", { timeout: 20000 });
  const words = await box.innerText();
  await closeApp(B.app);
  expect(words).toContain("sets back Gauze pad (DEMO) in");
  expect(words).not.toContain("a stock line");
  expect(words).toContain("the base's settings");                                          // B356
  expect(words).not.toContain("a settings");
});

// ---------- B346: FileVault checked again while open; closing after an idle sign-out ----------
for (const how of ["focus", "timer"]) test(`B346 FileVault turned off while the real data is open: closed with the FileVault screen (${how})`, async () => {
  const d = tmp("md-h8p-fv-");
  const L = await launch(real(d, how === "timer" ? { MD_TEST_FV_EVERY: "1500" } : {})); await setUpReal(L.page);
  await sleep(2500); expect(await look(L.page)).toBe("shell");                // still on: stays open
  await L.app.evaluate(() => { process.env.MD_TEST_FILEVAULT = "off"; });
  if (how === "focus") await L.app.evaluate(({ app, BrowserWindow }) => app.emit("browser-window-focus", {}, BrowserWindow.getAllWindows()[0]));
  await expect(L.page.getByTestId("filevault-off")).toBeVisible({ timeout: 15000 });
  expect(await L.page.evaluate(() => !!document.querySelector(".shell"))).toBe(false);
  expect((await ipc(L.page, "backups.list")).err).toMatch(/FileVault/);       // the program's own files are closed too
  await closeApp(L.app);
});

test("B346 closing the program after an idle sign-out with counts kept asks nothing (nobody signed in can save them)", async () => {
  const d = tmp("md-h8p-idle-");
  const L = await launch(real(d, { MD_TEST_IDLE: "9000:6000" })); await setUpReal(L.page); await makeNurse(L.page);
  await L.page.evaluate(async () => { const t = window.__mdTest; const me = t.door.records("person").find(p => p.level === "Manage"); const store = t.door.records("location").find(l => l.kind === "store"); await t.inventory.addItem(t.accounts.person(me.id), { name: "Gauze pad (DEMO)", unit: "pack", locationId: store.id, qty: 10 }); });
  await L.page.click('.side [data-view="count"]');
  await L.page.getByLabel("Counted Gauze pad (DEMO)").fill("7");
  await expect(L.page.getByTestId("signin")).toBeVisible({ timeout: 25000 });   // signed out for being idle, the count kept for her
  await L.app.evaluate(({ dialog }) => { globalThis.__asked = []; dialog.showMessageBoxSync = (w, o) => { globalThis.__asked.push(o.message); return 0; }; });
  await L.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
  await expect.poll(() => L.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length), { timeout: 10000 }).toBe(0);
  expect(await L.app.evaluate(() => globalThis.__asked)).toEqual([]);
  await closeApp(L.app);
});

// ---------- B343 / B344 (screen part): the same-drug answers say what really happens ----------
test("B343 B344 the same-drug answers: 'its own register' (never 'into its register'); another strength offered only for a close name; the card explains it", async () => {
  const d = tmp("md-h8p-same-");
  const L = await launch({ MD_TEST: "1", MD_USER_DATA: d }); const page = L.page;
  await signIn(page, "Dr Ben Sample"); await page.waitForSelector(".shell");
  await page.evaluate(async () => { const t = window.__mdTest;
    await t.otherApplies({ recordType: "item", recordId: "h8-mor", op: "create", data: { name: "Morphine 10mg/ml (demo)", unit: "amp", controlled: false }, by: "demo-p3" });
    await t.otherApplies({ recordType: "item", recordId: "h8-mor2", op: "create", data: { name: "Morphine sulfate 10mg/ml (demo)", unit: "amp", controlled: false }, by: "demo-p3" });
    await t.door.sync(); });
  const hows = await page.evaluate(() => Object.fromEntries(window.__mdTest.register.sameDrugOpen().map(x => [x.item.id, x.how])));
  await page.click('.side [data-view="cd"]');
  const box = page.getByTestId("same-drug");
  await expect(box).toContainText("Morphine 10mg/ml (demo)");
  await expect(box).not.toContainText("into its register");
  for (const [id, how] of Object.entries(hows)) {
    const row = box.locator(`[data-same="${id}"]`);
    await expect(row.getByRole("button", { name: "The same drug: a controlled drug too, its own register" })).toHaveCount(1);
    await expect(row.getByRole("button", { name: "A different drug (ordinary stock)" })).toHaveCount(1);
    await expect(row.getByRole("button", { name: "A controlled drug too, another strength: its own register" })).toHaveCount(how === "near" ? 1 : 0);
  }
  const pin = box.getByLabel("Your PIN"); if (await pin.count()) await pin.fill("1234");
  const row = box.locator('[data-same="h8-mor"]');
  await row.getByLabel("Witness for Morphine 10mg/ml (demo)").selectOption({ label: "Anna Example" });
  await row.getByLabel("Witness's password").fill("demo");                                               // Q74 = A
  await row.getByRole("button", { name: "The same drug: a controlled drug too, its own register" }).click();
  await expect(page.getByText("Morphine 10mg/ml (demo): a controlled drug now, with its own register")).toBeVisible({ timeout: 10000 });
  await expect(page.locator('.cdcard[data-drug="h8-mor"] [data-testid="cd-note"]')).toHaveCount(1);
  await closeApp(L.app);
});

// ---------- B337 (screen part): a computer's file gone from the folder is said in Settings › Sharing ----------
test("B337 Settings › Sharing says when another computer's file is missing from the shared folder", async () => {
  const d = tmp("md-h8p-gone-"), folder = tmp("md-h8p-gonedir-");
  let L = await launch(real(d)); await setUpReal(L.page);
  await L.page.evaluate(async () => { const t = window.__mdTest; await t.accounts.addPerson(t.door.records("person")[0], { name: "Lee Example", job: "Pilot", level: "Manage" }); });
  expect((await ipc(L.page, "share.set", folder)).err).toBeUndefined();
  await closeApp(L.app);
  L = await launch(real(d)); await signIn(L.page, "Mara Example", "pass-12345"); await L.page.waitForSelector(".shell");
  await L.page.waitForFunction(() => window.__mdTest.door.transport(), null, { timeout: 20000 });
  const line = await L.page.evaluate(() => { const t = window.__mdTest; const lee = t.door.records("person").find(p => p.name === "Lee Example");
    return JSON.stringify({ messageId: "mac-bbbbbbbbbb~h8gone1", at: t.door.now() + 500, by: lee.id, app: t.door.messages()[0].app, recordType: "person", recordId: "h8-pia", op: "create", data: { name: "Pia Example", job: "Nurse", level: "Work" }, device: "mac-bbbbbbbbbb" }); });
  await sleep(1000);
  fs.writeFileSync(path.join(folder, "mac-bbbbbbbbbb.changes"), line + "\n");
  await L.page.evaluate(() => window.__mdTest.door.sync());
  expect(await L.page.evaluate(() => !!window.__mdTest.door.get("person", "h8-pia"))).toBe(true);
  fs.rmSync(path.join(folder, "mac-bbbbbbbbbb.changes"));                      // someone tidies the folder
  for (let i = 0; i < 2; i++) await L.page.evaluate(() => window.__mdTest.door.sync());
  await L.page.click('.side [data-view="settings"]');
  await expect(L.page.getByTestId("share-missing")).toContainText("Lee Example's computer's file is missing from the shared folder", { timeout: 10000 });
  await closeApp(L.app);
});

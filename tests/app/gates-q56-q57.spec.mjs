// Security gates page, Danny's answers: Q56 = A (gate 3, sessions expire) and Q57 = A (gate 5, data at rest: FileVault).
// The real program (dev build). Every start uses a throwaway folder in the temporary folder. Invented names only.
import { test, expect, _electron as electron } from "@playwright/test";
import path from "node:path"; import fs from "node:fs"; import os from "node:os"; import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { signIn } from "./sign-in.mjs";
const require_ = createRequire(import.meta.url);

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const DESKTOP = path.join(ROOT, "apps/desktop");
const tmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));
let app = null, page = null;
test.setTimeout(120000);
test.afterEach(async () => { if (app) await app.close().catch(() => {}); app = null; });
async function launch(env) {
  app = await electron.launch({ args: [DESKTOP, ...((env && env.MD_TEST) === "1" ? ["-ApplePersistenceIgnoreState", "YES"] : [])], env: { ...process.env, TZ: "Pacific/Port_Moresby", MD_TEST: "", MD_TRIAL: "", MD_APPDATA: "", MD_USER_DATA: "", MD_TEST_IDLE: "", MD_TEST_FILEVAULT: "", ...env } });
  page = await app.firstWindow(); await page.waitForLoadState("domcontentloaded");
  return page;
}
const ipc = (what, ...args) => page.evaluate(async ([w, a]) => { const [g, f] = w.split("."); try { return { ok: await window.md[g][f](...a) }; } catch (x) { return { err: String(x && x.message || x).replace(/^Error invoking remote method '[^']+': (Error: )?/, "") }; } }, [what, args]);
async function setUpReal(name = "Mara Example", pw = "pass-12345") {
  await page.getByLabel("Your name").fill(name); await page.getByLabel("New password", { exact: true }).fill(pw); await page.getByLabel("New password again").fill(pw);
  await page.getByRole("button", { name: "Set up and sign in" }).click(); await page.waitForSelector(".shell");
}
const signedOut = () => expect(page.getByTestId("signin")).toBeVisible({ timeout: 15000 });

// ---------- Q56 = A: the real side signs out after a time without a click or key ----------
test("Q56 the real side: a notice before, any key keeps you in, then signed out; typed counts come back to the same person only", async () => {
  await launch({ MD_TEST: "1", MD_TRIAL: "1", MD_USER_DATA: tmp("md-q56-"), MD_TEST_IDLE: "7000:4500", MD_TEST_FILEVAULT: "on" });
  await expect(page.getByTestId("setup")).toBeVisible();
  await setUpReal();
  // a stock line to count, and a second person with a one-time password
  const code = await page.evaluate(async () => {
    const t = window.__mdTest; const me = t.accounts.people().find(p => p.name === "Mara Example");
    const store = t.door.records("location").find(l => l.kind === "store");
    const bea = await t.accounts.addPerson(me, { name: "Bea Example", level: "Manage" });
    await t.door.apply({ recordType: "person", recordId: me.id, op: "set", data: { profession: "Nurse" }, by: bea.id });   // nobody sets their own
    await t.inventory.addItem(t.accounts.person(me.id), { name: "Gauze pad (DEMO)", unit: "pack", locationId: store.id, qty: 10 });
    return t.accounts.giveOneTime(me, bea.id);
  });
  await page.click('.side [data-view="count"]');
  const box = page.getByLabel("Counted Gauze pad (DEMO)");
  await box.fill("7");
  // the notice comes; a key press keeps Mara signed in
  await expect(page.getByTestId("idle-notice")).toHaveText("Signing out in 1 minute — press any key to stay", { timeout: 10000 });
  await page.keyboard.press("Shift");
  await expect(page.getByTestId("idle-notice")).toHaveCount(0);
  await page.waitForTimeout(3000);                                                   // past the first notice time, counted from the key
  await expect(page.locator(".shell")).toBeVisible();
  // then nothing: signed out, although counts were typed (the "Counts not saved yet" question never holds it up)
  await expect(page.getByTestId("idle-notice")).toBeVisible({ timeout: 10000 });
  await signedOut();
  await expect(page.getByTestId("leave-count")).toHaveCount(0);
  // another person never sees Mara's counts
  await signIn(page, "Bea Example", code);
  await expect(page.getByTestId("choose-own")).toBeVisible();
  await page.getByLabel("New password", { exact: true }).fill("bea-pass-123"); await page.getByLabel("New password again").fill("bea-pass-123");
  await page.getByRole("button", { name: "Save and open" }).click();
  await expect(page.getByTestId("who")).toHaveText("Bea Example · Manage");
  await page.click('.side [data-view="count"]');
  await expect(page.getByLabel("Counted Gauze pad (DEMO)")).toHaveValue("");
  await page.getByRole("button", { name: "Sign out" }).click(); await signedOut();
  // Mara again (and "stay signed in" ticked): her typed count is back, on the count screen
  await signIn(page, "Mara Example", "pass-12345", { stay: true });
  await expect(page.getByTestId("who")).toHaveText("Mara Example · Manage");
  await expect(page.getByLabel("Counted Gauze pad (DEMO)")).toHaveValue("7");
  expect(await page.evaluate(() => window.__mdTest.accounts.stayed())).toBeTruthy();
  // "Stay signed in on this computer" does not stop the idle sign-out on the real side, and is forgotten by it
  await signedOut();
  expect(await page.evaluate(() => window.__mdTest.accounts.stayed())).toBeFalsy();
  // her typed count is kept again (in memory). B346 (round 8): closing the program asks nothing then (nobody signed in can save it)
  await app.evaluate(({ dialog }) => { globalThis.__asked = 0; dialog.showMessageBoxSync = () => { globalThis.__asked++; return 1; }; });
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
  await expect.poll(() => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)).toBe(0);
  expect(await app.evaluate(() => globalThis.__asked)).toBe(0);
});

test("Q56 the DEMO side stays as it was: no idle sign-out", async () => {
  await launch({ MD_TEST: "1", MD_USER_DATA: tmp("md-q56d-"), MD_TEST_IDLE: "2000:1000" });
  await signIn(page, "Cara Demo"); await page.waitForSelector(".shell");
  await page.waitForTimeout(4500);
  await expect(page.locator(".shell")).toBeVisible();
  await expect(page.getByTestId("idle-notice")).toHaveCount(0);
});

// ---------- Q57 = A: the real side opens only with FileVault on ----------
test("Q57 FileVault off: the real data is not opened; a blocking screen says why and how; Check again opens it once on", async () => {
  const dir = tmp("md-q57-");
  await launch({ MD_TEST: "1", MD_TRIAL: "1", MD_USER_DATA: dir, MD_TEST_FILEVAULT: "off" });
  const scr = page.getByTestId("filevault-off");
  await expect(scr).toBeVisible();
  await expect(scr).toContainText("this Mac's disk is not encrypted (FileVault is off)");
  await expect(page.getByTestId("filevault-steps")).toContainText("System Settings › Privacy & Security › FileVault");
  await expect(page.getByTestId("filevault-steps")).toContainText("Turn On…");
  await expect(page.getByTestId("setup")).toHaveCount(0);
  await expect(page.getByTestId("signin")).toHaveCount(0);
  expect(await page.evaluate(() => typeof window.__mdTest)).toBe("undefined");      // the data door was never opened
  expect(fs.existsSync(path.join(dir, "IndexedDB", "app_md_0.indexeddb.leveldb"))).toBe(false);
  // the program's own files next to the real data wait too
  expect((await ipc("backups.list")).err).toMatch(/real data stays closed until FileVault is on/);
  expect((await ipc("installed.mark")).err).toMatch(/real data stays closed/);
  await page.getByTestId("filevault-check").click();
  await expect(scr).toBeVisible();                                                   // still off
  // FileVault turned on: Check again opens the real side
  await app.evaluate(() => { process.env.MD_TEST_FILEVAULT = "on"; });
  await page.getByTestId("filevault-check").click();
  await expect(page.getByTestId("setup")).toBeVisible();
  expect((await ipc("backups.list")).ok).toEqual([]);
});

test("Q57 FileVault not known: blocked too, in its own words", async () => {
  await launch({ MD_TEST: "1", MD_TRIAL: "1", MD_USER_DATA: tmp("md-q57u-"), MD_TEST_FILEVAULT: "unknown" });
  await expect(page.getByTestId("filevault-off")).toContainText("couldn't find out whether this Mac's disk is encrypted");
  await expect(page.getByTestId("setup")).toHaveCount(0);
});

test("Q57 Switch to DEMO from the FileVault screen; the DEMO side never waits for FileVault", async () => {
  const appData = tmp("md-q57m-");
  for (const d of [path.join(appData, "@md", "desktop"), path.join(appData, "REACH Medical Suite")]) { fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, "mode.json"), JSON.stringify({ mode: "real" })); }
  await launch({ MD_TEST: "1", MD_APPDATA: appData, MD_TEST_FILEVAULT: "off" });
  await expect(page.getByTestId("filevault-off")).toBeVisible();
  const closed = new Promise(r => app.once("close", r));
  await page.getByTestId("filevault-demo").click();
  await closed; app = null;
  const modeFile = [path.join(appData, "@md", "desktop", "mode.json"), path.join(appData, "REACH Medical Suite", "mode.json")].filter(p => fs.existsSync(p)).map(p => JSON.parse(fs.readFileSync(p, "utf8")).mode);
  expect(modeFile).toContain("demo");
  await launch({ MD_TEST: "1", MD_APPDATA: appData, MD_TEST_FILEVAULT: "off" });
  await expect(page.getByTestId("signin")).toBeVisible();                           // DEMO: opens although "FileVault off"
  await expect(page.getByTestId("filevault-off")).toHaveCount(0);
  expect((await ipc("security.fileVault")).ok).toEqual({ state: "not-needed" });
});

test("Q57 outside test mode no setting forces the answer: the real side asks the Mac itself", async () => {
  // MD_TRIAL without MD_TEST is how the real trial starts; MD_TEST_FILEVAULT is ignored there. This Mac's own answer decides.
  const said = await new Promise((res) => require_("child_process").execFile("/usr/bin/fdesetup", ["status"], (e, out) => res(String(out))));
  const on = /FileVault is On\./.test(said) || /Encryption in progress/i.test(said);
  // Q70 = A (30 Nov 2026): the unpacked program never opens the real side outside test mode; this check now runs on the installed
  // program (tests/app/answers-packaged.spec.mjs). Here: the unpacked one refuses, whatever the setting says.
  await launch({ MD_TRIAL: "1", MD_USER_DATA: tmp("md-q57r-"), MD_TEST_FILEVAULT: on ? "off" : "on" });
  await expect(page.getByTestId("real-refused")).toBeVisible();
  await expect(page.getByTestId("setup")).toHaveCount(0);
  await expect(page.getByTestId("filevault-off")).toHaveCount(0);
});

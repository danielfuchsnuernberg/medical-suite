// Answers Q67–Q75 (30 Nov 2026), builder "program": Q70 (real data only in the installed program), Q69 (sign-in and PIN notes
// about other people in Activity), Q73 (the controlled-drug register printed / saved as a PDF / spreadsheet), B350 (iCloud
// placeholders count as present), B353 (the clock named when the other Mac's lines are more than 20 minutes ahead, B383).
// Throwaway data folders in the temporary folder only. Invented names only.
import { test, expect, _electron as electron } from "@playwright/test";
import path from "node:path"; import fs from "node:fs"; import os from "node:os";
import { fileURLToPath } from "node:url";
import { signIn } from "./sign-in.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DESKTOP = path.join(path.resolve(HERE, "../.."), "apps/desktop");
const tmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));
const CLEAN = { MD_TEST: "", MD_TRIAL: "", MD_APPDATA: "", MD_USER_DATA: "", MD_TEST_IDLE: "", MD_TEST_FILEVAULT: "", MD_TEST_EMPTY: "", MD_TEST_OFFLINE: "", MD_TEST_CARRY_SHORT: "", MD_TEST_FV_EVERY: "" };
const real = (d, more = {}) => ({ MD_TEST: "1", MD_TRIAL: "1", MD_USER_DATA: d, MD_TEST_FILEVAULT: "on", ...more });
const demo = (d) => ({ MD_TEST: "1", MD_USER_DATA: d });
const NO_REOPEN = ["-ApplePersistenceIgnoreState", "YES"];
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let app = null, page = null;
test.setTimeout(240000);
test.afterEach(async () => { if (app) await Promise.race([app.close().catch(() => {}), sleep(8000)]); app = null; });
async function launch(env) {
  app = await electron.launch({ args: [DESKTOP, ...(env && env.MD_TEST === "1" ? NO_REOPEN : [])], env: { ...process.env, TZ: "Pacific/Port_Moresby", ...CLEAN, ...env } });
  page = await app.firstWindow({ timeout: 30000 }); await page.waitForLoadState("domcontentloaded");
  return page;
}
// a computer that picked the shared folder writes its file from its next start on (as in the B219 test)
async function shareAndWrite(env, share) {
  expect((await ipc("share.set", share)).err).toBeUndefined();
  await close(); await launch(env);
  await page.waitForFunction(() => window.__mdTest && window.__mdTest.door && window.__mdTest.door.transport(), null, { timeout: 20000 });
  await page.evaluate(() => window.__mdTest.door.sync());
}
const close = async () => { if (app) await Promise.race([app.close().catch(() => {}), sleep(8000)]); app = null; };
const ipc = (what, ...args) => page.evaluate(async ([w, a]) => { const [g, f] = w.split("."); try { return { ok: await window.md[g][f](...a) }; } catch (x) { return { err: String(x && x.message || x).replace(/^Error invoking remote method '[^']+': (Error: )?/, "") }; } }, [what, args]);
async function setUpReal(name = "Mara Example", pw = "pass-12345") {
  await page.waitForSelector('[data-testid="setup"]', { timeout: 30000 });
  await page.getByLabel("Your name").fill(name); await page.getByLabel("New password", { exact: true }).fill(pw); await page.getByLabel("New password again").fill(pw);
  await page.getByRole("button", { name: "Set up and sign in" }).click(); await page.waitForSelector(".shell");
  await page.waitForFunction(() => window.__mdTest && window.__mdTest.door);
}
const switchTo = async (who, pw = "demo") => { await page.locator(".topbar").getByRole("button", { name: "Sign out" }).click(); await signIn(page, who, pw); await page.waitForSelector(".shell"); };
const logText = async () => { await page.click('.side [data-view="log"]'); await page.waitForSelector('[data-testid="log"]'); return page.getByTestId("log").innerText(); };

// ---------- Q70 ----------
test("Q70 the unpacked program refuses real data with a plain screen and never opens or makes anything in the data folder", async () => {
  const d = tmp("md-ans-q70-");
  // the real trial's way of starting from the source folder (npm run trial: MD_TRIAL=1, the dev Electron), not in test mode
  await launch({ MD_TRIAL: "1", MD_USER_DATA: d });
  await expect(page.getByTestId("real-refused")).toBeVisible({ timeout: 30000 });
  await expect(page.getByTestId("real-refused-text")).toHaveText("Real data opens only in the installed REACH Medical Suite (Applications).");
  await expect(page.getByTestId("setup")).toHaveCount(0);
  await expect(page.locator(".shell")).toHaveCount(0);
  // the program's own files next to the real data stay closed too
  expect((await ipc("backups.list")).err).toBe("Real data opens only in the installed REACH Medical Suite (Applications).");
  expect((await ipc("share.list")).err).toBe("Real data opens only in the installed REACH Medical Suite (Applications).");
  // its data folder is a throwaway one: nothing is opened or made in the folder it was given
  const where = await app.evaluate(({ app }) => app.getPath("userData"));
  expect(where).not.toBe(d); expect(path.basename(where)).toMatch(/^md-real-refused-/);
  expect(fs.readdirSync(d)).toEqual([]);
  // this copy was started for the real data only: switching it to DEMO says what to do instead
  await page.getByTestId("refused-demo").click();
  await expect(page.getByTestId("real-refused")).toContainText("Open REACH Medical Suite from the Applications folder.");
  await close();
  fs.rmSync(where, { recursive: true, force: true });                               // (a test end kills the program: no quit to tidy it)
  // program tests keep working: test mode with a throwaway folder opens the real side
  await launch(real(tmp("md-ans-q70t-")));
  await expect(page.getByTestId("setup")).toBeVisible({ timeout: 30000 });
  await expect(page.getByTestId("real-refused")).toHaveCount(0);
});

test("Q70 the unpacked program's DEMO side says where real data opens instead of offering the switch", async () => {
  await launch({ MD_USER_DATA: tmp("md-ans-q70d-") });                               // DEMO, from the source folder, not in test mode
  await expect(page.getByTestId("signin")).toBeVisible({ timeout: 30000 });
  await expect(page.getByTestId("mode-switch")).toHaveText("DEMO data (invented) on this computer. Real data opens only in the installed REACH Medical Suite (Applications).");
  await expect(page.getByTestId("mode-switch").getByRole("button")).toHaveCount(0);
  await close();
  // in test mode (program tests) the switch is still there
  await launch(demo(tmp("md-ans-q70e-")));
  await expect(page.getByTestId("mode-switch").getByRole("button", { name: "Use real data…" })).toBeVisible({ timeout: 30000 });
});

// ---------- Q69 ----------
test("Q69 below Manage level Activity shows sign-in, wrong-password and PIN notes only about yourself; Management sees all; the Head Doctor sees doctors' PIN notes", async () => {
  await launch(demo(tmp("md-ans-q69-")));
  // a wrong password typed for Anna, then Anna signs in; Dr Ben (the Head Doctor, a doctor) changes his PIN
  await signIn(page, "Anna Example", "wrong-one"); await expect(page.getByTestId("signin-error")).toBeVisible();
  await page.getByLabel("Password", { exact: true }).fill("demo"); await page.getByRole("button", { name: "Sign in" }).click(); await page.waitForSelector(".shell");
  await page.evaluate(async () => { const t = window.__mdTest; const ben = t.accounts.person("demo-p2"); await t.register.setPin(ben, "432198", "432198", "1234"); });
  const notes = await page.evaluate(() => window.__mdTest.door.records("event").map(e => `${e.what}|${e.personId}`));
  expect(notes).toEqual(expect.arrayContaining(["wrong password|demo-p1", "signed in|demo-p1"]));
  expect(notes.some(n => /^PIN (set|changed|being set)\|demo-p2$/.test(n))).toBe(true);
  // Anna (Work) sees her own notes, not Dr Ben's PIN notes
  let t = await logText();
  expect(t).toContain("wrong password (Anna Example)");
  expect(t).not.toMatch(/PIN/);
  // Dina (Work) sees none of Anna's or Ben's, only her own sign-in
  await switchTo("Dina Test");
  t = await logText();
  expect(t).not.toContain("(Anna Example)");
  expect(t).not.toMatch(/PIN|wrong password/);
  expect(t).toContain("signed in (Dina Test)");
  // Cara (Manage) sees all of them
  await switchTo("Cara Demo");
  t = await logText();
  expect(t).toContain("wrong password (Anna Example)"); expect(t).toContain("signed in (Anna Example)"); expect(t).toContain("signed in (Dina Test)");
  expect(t).toMatch(/PIN/);
});

// ---------- Q73 ----------
test("Q73 Controlled drugs › Print / Save as PDF: pick drug and period, a PDF with every column and the printed-by footer, and a spreadsheet with formulas guarded", async () => {
  const d = tmp("md-ans-q73-");
  await launch(demo(d));
  await signIn(page, "Anna Example"); await page.waitForSelector(".shell");
  // a receipt whose note starts like a spreadsheet formula
  await page.evaluate(async () => { const t = window.__mdTest; const anna = t.accounts.person("demo-p1"); await t.register.receive(anna, { itemId: "demo-i5", locationId: "demo-l0", qty: "2", witness: "demo-p4", reason: "=HYPERLINK(\"http://x\")", lot: "LOT-7", expiry: "" }); });
  await page.click('.side [data-view="cd"]');
  await page.getByTestId("cd-print").click();
  const box = page.getByTestId("cd-print-box");
  await expect(box.getByLabel("Morphine 10 mg/ml (demo)")).toBeChecked();
  await box.getByLabel("From").fill("2020-01-01");
  await box.getByTestId("cd-print-pdf").click();
  await expect(box).toHaveCount(0);
  const dl = path.join(d, "downloads");
  const pdf = fs.readdirSync(dl).find(n => /^controlled-drug-register-morphine-10-mg-ml-demo-2020-01-01-to-\d{4}-\d{2}-\d{2}\.pdf$/.test(n));
  expect(pdf).toBeTruthy();
  expect(fs.readFileSync(path.join(dl, pdf)).subarray(0, 5).toString()).toBe("%PDF-");
  expect(fs.statSync(path.join(dl, pdf)).mode & 0o777).toBe(0o600);
  const printed = await app.evaluate(() => global.__mdLastPrint);
  expect(printed.how).toBe("pdf");
  expect(printed.footer).toMatch(/printed by Anna Example on \d{1,2} [A-Z][a-z]+ \d{4}, \d{2}:\d{2}$/);
  for (const col of ["Date and time", "What", "Amount", "Balance after", "Place", "Lot", "Who", "Witness", "Approving doctor", "Notes", "Marked"]) expect(printed.html).toContain(`<th>${col}</th>`);
  expect(printed.html).toContain("Morphine 10 mg/ml (demo)");
  expect(printed.html).toContain("LOT-7"); expect(printed.html).toContain("Dina Test");
  expect(printed.html).toContain("=HYPERLINK(&quot;http://x&quot;)");                 // escaped: never markup
  expect(printed.html).not.toMatch(/<script/i);
  // the spreadsheet of the same
  await page.getByTestId("cd-print").click();
  await box.getByLabel("From").fill("2020-01-01");
  await box.getByTestId("cd-print-csv").click();
  await expect(box).toHaveCount(0);
  let csv = null; for (let i = 0; i < 50 && !csv; i++) { const n = fs.readdirSync(dl).find(x => x.endsWith(".csv")); if (n) csv = fs.readFileSync(path.join(dl, n), "utf8"); else await sleep(100); }
  expect(csv.split("\r\n")[0]).toBe("﻿Drug,Unit,Date and time,What,Amount,Balance after,Place,Lot,Expiry,Who,Witness,Approving doctor,Notes,Marked");
  expect(csv).toContain(`"'=HYPERLINK(""http://x"")"`);                                  // a formula never runs
  expect(csv).toMatch(/Morphine 10 mg\/ml \(demo\),amp,[^\r\n]*,In,2,\d+,Store \(main\),LOT-7,/);
  // nothing picked: nothing printed
  await page.getByTestId("cd-print").click();
  await box.getByLabel("All drugs").check(); await box.getByLabel("All drugs").uncheck();
  await expect(box.getByTestId("cd-print-why")).toHaveText("Pick at least one drug.");
});

// ---------- B350 ----------
test("B350 a file iCloud keeps in the cloud (only its .icloud placeholder) counts as present: never taken as removed, never copied into this computer's file", async () => {
  const share = tmp("md-ans-b350s-");
  const me = tmp("md-ans-b350-");
  await launch(real(me)); await setUpReal();
  await shareAndWrite(real(me), share);
  await signIn(page, "Mara Example", "pass-12345"); await page.waitForSelector(".shell");
  // another computer's file with a few of its changes (as written by another Mac of the same trial)
  const own = fs.readdirSync(share).find(n => /\.changes$/.test(n));
  const other = "mac-bbbbbbbbbb.changes";
  const lines = fs.readFileSync(path.join(share, own), "utf8").split("\n").filter(Boolean).slice(0, 3).map(l => { const c = JSON.parse(l); c.messageId = c.messageId.replace(/^mac-[0-9a-f]{10}/, "mac-bbbbbbbbbb"); c.device = "mac-bbbbbbbbbb"; return JSON.stringify(c); });
  fs.writeFileSync(path.join(share, other), lines.join("\n") + "\n");
  await page.evaluate(() => window.__mdTest.door.sync());
  // iCloud now keeps it in the cloud only: the file goes, its placeholder stays
  fs.renameSync(path.join(share, other), path.join(share, "." + other + ".icloud"));
  const before = fs.readFileSync(path.join(share, own), "utf8").split("\n").filter(Boolean).length;
  await page.evaluate(() => window.__mdTest.door.sync());
  await page.evaluate(() => window.__mdTest.door.sync());
  expect(await page.evaluate(() => window.__mdTest.door.missingFiles())).toEqual([]);
  expect(fs.readFileSync(path.join(share, own), "utf8")).not.toContain("mac-bbbbbbbbbb~");
  expect(fs.readFileSync(path.join(share, own), "utf8").split("\n").filter(Boolean).length).toBe(before);
  // how it looks to the store: listed under its own name; reading it says it is still downloading
  const list = await ipc("share.list");
  expect(list.ok).toEqual(expect.arrayContaining([own, other]));
  expect((await ipc("share.read", other)).err).toBe("mac-bbbbbbbbbb.changes is still being downloaded from iCloud.");
  await page.click('.side [data-view="settings"]');
  await expect(page.getByTestId("share-missing")).toHaveCount(0);
});

// ---------- B353 ----------
test("B353 joining while the other Mac's newest lines are 28 minutes ahead: the screen names this Mac's clock and how far behind it is", async () => {
  const a = tmp("md-ans-b353a-"), b = tmp("md-ans-b353b-"), share = tmp("md-ans-b353s-");
  await launch(real(a)); await setUpReal("Danny Example");
  await shareAndWrite(real(a), share);
  await close();
  // the other Mac's clock is 28 minutes ahead: its person was made long ago, its latest lines are dated 28 minutes from now
  // (B383, final round 4, deliberate change: was 18; two honest clocks may now be up to 20 minutes apart without waiting)
  const f = fs.readdirSync(share).find(n => /\.changes$/.test(n));
  const shifted = fs.readFileSync(path.join(share, f), "utf8").split("\n").filter(Boolean).map(l => { const c = JSON.parse(l); if (c.recordType === "event") { c.at += 28 * 60e3; if (c.data && Number.isFinite(c.data.createdAt)) c.data.createdAt += 28 * 60e3; } return JSON.stringify(c); }).join("\n") + "\n";
  fs.writeFileSync(path.join(share, f), shifted);
  await launch(real(b));
  await app.evaluate(({ dialog }, p) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [p] }); }, share);
  await page.getByTestId("join-share").getByRole("button", { name: "Pick the shared folder…" }).click();
  await expect(page.getByTestId("clock-behind")).toHaveText(/^This Mac's clock is behind the other computer's by about 2[78] minutes: set the date and time automatically \(System Settings › General › Date & Time\) and try again\.$/);
  expect((await ipc("share.get")).ok.folder).toBe(share);                            // joined: the waiting lines come in once this clock reaches them
});

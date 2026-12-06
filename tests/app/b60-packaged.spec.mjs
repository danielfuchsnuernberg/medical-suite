import { test, expect, _electron as electron } from "@playwright/test";
import path from "node:path"; import fs from "node:fs"; import os from "node:os"; import { fileURLToPath } from "node:url"; import { execFileSync, spawn } from "node:child_process";
import { createRequire } from "node:module";
import { signIn } from "./sign-in.mjs";
// B60: the installed program itself (after `npm run dist:mac -w apps/desktop`). Skipped when no app has been built.
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const APP = path.join(ROOT, "apps/desktop/release/mac-universal/REACH Medical Suite.app");
// B122: the built app's fuses switch off the Node debugger, and the app refuses Playwright's debugging switches. The test
// drives its own copy in the temporary folder with only that one fuse switched back on (the shipped app stays as built;
// tests/app/b122-fuses.spec.mjs checks the shipped one).
let exe = null;
test.beforeAll(async () => {
  if (!fs.existsSync(APP)) return;
  const { flipFuses, FuseVersion, FuseV1Options } = createRequire(import.meta.url)("@electron/fuses");
  const copy = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "md-pkg-app-")), "REACH Medical Suite.app");
  execFileSync("/usr/bin/ditto", [APP, copy]);
  await flipFuses(copy, { version: FuseVersion.V1, resetAdHocDarwinSignature: true, [FuseV1Options.EnableNodeCliInspectArguments]: true });
  exe = path.join(copy, "Contents/MacOS/REACH Medical Suite");
});
test("B60 the packaged Mac app opens, signs in and shows its screens, with no errors", async () => {
  test.skip(!exe, "no packaged app built");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "md-pkg-"));
  const app = await electron.launch({ executablePath: exe, env: { ...process.env, MD_TEST: "1", MD_USER_DATA: dir } });
  const page = await app.firstWindow();
  const errors = []; page.on("pageerror", e => errors.push(String(e)));
  await signIn(page, "Cara Demo"); await page.waitForSelector(".shell");
  for (const v of ["overview", "where", "cd", "staff", "log", "settings"]) { await page.click(`.side [data-view="${v}"]`); await page.waitForTimeout(150); }
  await page.click('.side [data-view="overview"]');
  await page.screenshot({ path: path.join(ROOT, "docs/stage8/packaged-mac.png") });
  expect(await app.evaluate(({ app }) => app.isPackaged)).toBe(true);
  expect(errors).toEqual([]);
  await expect(page).toHaveTitle("REACH Medical Suite");
  await app.close();
});

test("B91 the installed program: no Developer Tools and no reload", async () => {
  test.skip(!exe, "no packaged app built");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "md-pkg-"));
  const app = await electron.launch({ executablePath: exe, env: { ...process.env, MD_TEST: "1", MD_USER_DATA: dir } });
  const page = await app.firstWindow();
  const menu = await app.evaluate(({ Menu }) => { const walk = (m) => m.items.flatMap(i => [i.label || i.role || "", ...(i.submenu ? walk(i.submenu) : [])]); return walk(Menu.getApplicationMenu()); });
  expect(menu.join("|")).not.toMatch(/Developer Tools|toggleDevTools|Reload|reload/i);
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.openDevTools());
  await page.waitForTimeout(500);
  expect(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.isDevToolsOpened())).toBe(false);
  await app.close();
});

test("Gate 6 the installed program: --md-test / --md-trial typed on its command line switch nothing on", async () => {
  // B185: since round 3 the installed program refuses every switch on its command line, so these don't even start it
  test.skip(!exe, "no packaged app built");
  const env = { ...process.env, MD_USER_DATA: fs.mkdtempSync(path.join(os.tmpdir(), "md-pkg-")) }; delete env.MD_TEST; delete env.MD_TRIAL;
  const r = await new Promise((res) => { const p = spawn(exe, ["--md-test", "--md-trial"], { env }); let out = ""; p.stderr.on("data", d => (out += d)); const t = setTimeout(() => { p.kill("SIGKILL"); res({ code: "still running", out }); }, 8000); p.on("exit", (code) => { clearTimeout(t); res({ code, out }); }); });
  expect(r.code).toBe(1);
  expect(r.out).toContain("does not start with a switch on its command line");
});

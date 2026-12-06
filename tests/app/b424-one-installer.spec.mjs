// B424, B425 (Q85 = A, 7 Dec 2026): 0.3.3 ran 10–60 times slower because the Intel build went into Applications on an Apple-chip
// Mac (macOS translated it, Rosetta). Now: one installer for every Mac (Universal), a red band on every screen if the program ever
// runs translated, and a check of the copy in Applications. Made-up DEMO data only.
import { test, expect, _electron as electron } from "@playwright/test";
import path from "node:path"; import fs from "node:fs"; import os from "node:os";
import { execFileSync } from "node:child_process"; import { fileURLToPath } from "node:url";
import { signIn } from "./sign-in.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const DESKTOP = path.join(ROOT, "apps/desktop");
const PKG = JSON.parse(fs.readFileSync(path.join(DESKTOP, "package.json"), "utf8"));
const NAME = PKG.build.productName;
// MD_B424_APP / MD_B424_INSTALLED: only to prove the tests fail on a build without the fix (an arm64-only or an Intel-only app)
const BUILT = process.env.MD_B424_APP || path.join(DESKTOP, "release/mac-universal", `${NAME}.app`);
const INSTALLED = process.env.MD_B424_INSTALLED || `/Applications/${NAME}.app`;
const DMG = path.join(DESKTOP, "release/Latest Version", `${NAME} ${PKG.version}.dmg`);
// which chips a program is built for, from /usr/bin/file (lipo needs the Xcode licence on this Mac)
const archs = (exe) => [...new Set(execFileSync("/usr/bin/file", ["-b", exe]).toString().split("\n")[0].match(/\b(x86_64|arm64)\b/g) || [])].sort();
const exeOf = (app) => path.join(app, "Contents/MacOS", NAME);
const here = os.arch() === "arm64" ? "arm64" : "x86_64";
const CLEAN = { MD_TEST: "", MD_TRIAL: "", MD_APPDATA: "", MD_USER_DATA: "", MD_TEST_TRANSLATED: "" };
let app = null;
test.afterEach(async () => { if (app) await app.close().catch(() => {}); app = null; });
const launch = async (env) => {
  app = await electron.launch({ args: [DESKTOP, "-ApplePersistenceIgnoreState", "YES"], env: { ...process.env, TZ: "Pacific/Port_Moresby", ...CLEAN, MD_TEST: "1", MD_USER_DATA: fs.mkdtempSync(path.join(os.tmpdir(), "md-b424-")), ...env } });
  const page = await app.firstWindow(); await page.waitForSelector('[data-testid="signin"], .shell'); return page;
};
const box = (page, sel) => page.locator(sel).first().boundingBox();

test("B425 translated: a red band above the sign-in screen and Home, covering nothing; the program fits below it", async () => {
  const page = await launch({ MD_TEST_TRANSLATED: "1" });
  const band = page.getByTestId("wrong-build");
  await expect(band).toBeVisible();
  await expect(band).toHaveText(/Wrong version for this Mac: this is the Intel version on an Apple-chip Mac, so it runs about 10 times slower\. .*Latest Version.*Your data stays\./);
  const b = await box(page, '[data-testid="wrong-build"]'), s = await box(page, ".signin");
  expect(s.y).toBeGreaterThanOrEqual(b.y + b.height - 0.5);                         // the sign-in screen starts below the band
  await signIn(page, "Cara Demo"); await page.waitForSelector(".shell");
  await expect(band).toBeVisible();
  const h = await page.evaluate(() => innerHeight), sh = await box(page, ".shell"), side = await box(page, ".side");
  expect(sh.y).toBeGreaterThanOrEqual(b.y + b.height - 0.5);                        // Home starts below the band
  expect(sh.y + sh.height).toBeLessThanOrEqual(h + 0.5);                             // and nothing is pushed out of the window
  expect(side.y + side.height).toBeLessThanOrEqual(h + 0.5);
  expect(await page.evaluate(() => document.scrollingElement.scrollHeight <= innerHeight)).toBe(true);
});

test("B425 the right build: no band", async () => {
  const page = await launch({});
  await expect(page.getByTestId("wrong-build")).toHaveCount(0);
  expect(await page.evaluate(() => window.md.translated)).toBe(false);
});

test("B424 the built program holds both chips (Apple chip and Intel) and runs natively here", async () => {
  test.skip(!fs.existsSync(BUILT), "no Mac build made (npm run dist:mac -w apps/desktop)");
  expect(archs(exeOf(BUILT))).toEqual(["arm64", "x86_64"]);
  const helper = path.join(BUILT, "Contents/Frameworks", `${NAME} Helper (Renderer).app/Contents/MacOS/${NAME} Helper (Renderer)`);
  expect(archs(helper)).toEqual(["arm64", "x86_64"]);
});

test("B424 Latest Version holds the one installer of this version, for every Mac, and nothing else", async () => {
  test.skip(!fs.existsSync(path.join(DESKTOP, "release/Latest Version")), "no Latest Version folder yet");
  test.skip(!fs.existsSync(DMG), `no ${PKG.version} installer built yet`);
  const all = []; const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.name === ".DS_Store") continue; const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else all.push(path.relative(path.dirname(DMG), p)); } };
  walk(path.dirname(DMG));
  expect(all).toEqual([path.basename(DMG)]);
  const m = fs.mkdtempSync(path.join(os.tmpdir(), "md-b424-dmg-"));
  execFileSync("/usr/bin/hdiutil", ["attach", "-nobrowse", "-readonly", "-mountpoint", m, DMG]);
  try { expect(archs(exeOf(path.join(m, `${NAME}.app`)))).toEqual(["arm64", "x86_64"]); }
  finally { execFileSync("/usr/bin/hdiutil", ["detach", m]); fs.rmSync(m, { recursive: true, force: true }); }
});

test("B424 the copy in Applications runs natively on this Mac (not the other chip's build)", async () => {
  test.skip(!fs.existsSync(INSTALLED), "REACH Medical Suite is not in Applications");
  expect(archs(exeOf(INSTALLED))).toContain(here);
  const v = execFileSync("/usr/bin/defaults", ["read", path.join(INSTALLED, "Contents/Info.plist"), "CFBundleShortVersionString"]).toString().trim();
  test.info().annotations.push({ type: "installed version", description: `${v} (built: ${PKG.version})` });
});

test("B424 (Danny, 7 Dec) the shared trial folder's Latest Version holds this version's installer alone", async () => {
  const share = path.join(os.homedir(), "Library/Application Support/REACH Medical Suite – real trial/share.json");
  let folder = null; try { folder = JSON.parse(fs.readFileSync(share, "utf8")).folder; } catch { /* none */ }
  test.skip(!folder || !fs.existsSync(folder), "no shared trial folder set up on this Mac");
  test.skip(!fs.existsSync(DMG), `no ${PKG.version} installer built yet`);
  const dir = path.join(folder, "Latest Version");
  expect(fs.readdirSync(dir).filter(n => n !== ".DS_Store")).toEqual([path.basename(DMG)]);
  expect(fs.statSync(path.join(dir, path.basename(DMG))).size).toBe(fs.statSync(DMG).size);
});

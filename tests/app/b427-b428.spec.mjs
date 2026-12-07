// B427 (Danny, 7 Dec 2026): a doctor by profession who may not tick "Controlled drug" is told what is missing and who fixes it,
// instead of "only a doctor changes this". B428 (Q86 = A, Q87 = A): a ✕ on Home's information notices (new computer, wrong
// passwords/PINs, Head Doctor named without a handover) closes them on this computer, for that person; a new event shows again;
// jobs and red warnings get no ✕. Throwaway DEMO data folders in the temporary folder only. Invented names only.
import { test, expect, _electron as electron } from "@playwright/test";
import path from "node:path"; import fs from "node:fs"; import os from "node:os";
import { fileURLToPath } from "node:url";
import { signIn } from "./sign-in.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DESKTOP = path.join(path.resolve(HERE, "../.."), "apps/desktop");
const tmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));
const CLEAN = { MD_TEST: "", MD_TRIAL: "", MD_APPDATA: "", MD_USER_DATA: "", MD_TEST_IDLE: "", MD_TEST_FILEVAULT: "", MD_TEST_EMPTY: "", MD_TEST_OFFLINE: "", MD_TEST_CARRY_SHORT: "", MD_TEST_FV_EVERY: "", MD_TEST_TRANSLATED: "" };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let open = [];
test.setTimeout(300000);
test.afterEach(async () => { for (const a of open) await Promise.race([a.close().catch(() => {}), sleep(8000)]); open = []; });
async function launch(d) {
  const app = await electron.launch({ args: [DESKTOP, "-ApplePersistenceIgnoreState", "YES"], env: { ...process.env, TZ: "Pacific/Port_Moresby", ...CLEAN, MD_TEST: "1", MD_USER_DATA: d } });
  open.push(app);
  const page = await app.firstWindow({ timeout: 30000 }); await page.waitForSelector('[data-testid="signin"], .shell');
  return { app, page };
}
const signOut = (page) => page.locator(".topbar").getByRole("button", { name: "Sign out" }).click();
const openSaline = async (page) => { await page.click('.side [data-view="where"]'); await page.getByTestId("lines").locator(".rowlink", { hasText: "Saline" }).first().click(); };
const LIST = "You're a doctor, but not on the doctors' list yet. A doctor on the list adds you: Controlled drugs › Who may approve controlled drugs.";

test("B427 the controlled-drug box says what is missing: not a doctor / not on the list / View level; the rule is unchanged", async () => {
  const { page } = await launch(tmp("md-b427-"));
  await signIn(page, "Cara Demo"); await page.waitForSelector(".shell");
  // Management, not a doctor: unchanged
  await openSaline(page);
  await expect(page.getByTestId("cd-box")).toContainText("only a doctor changes this");
  await expect(page.getByTestId("cd-why")).toHaveCount(0);
  // Anna becomes a doctor by profession (Management sets it; she types her own code), but nobody puts her on the list
  await page.evaluate(async () => { const t = window.__mdTest; const c = t.accounts.person("demo-p3"); await t.accounts.setProfession(c, "demo-p1", "Doctor"); await t.accounts.setMedicalCode(t.accounts.person("demo-p1"), "DEMO-MD-0427"); });
  await signOut(page); await signIn(page, "Anna Example"); await page.waitForSelector(".shell");
  await openSaline(page);
  await expect(page.getByTestId("cd-why")).toHaveText(LIST);
  await expect(page.getByTestId("cd-box")).not.toContainText("only a doctor changes this");
  await expect(page.getByTestId("cd-box").getByLabel("Controlled drug")).toBeDisabled();
  // the rule is unchanged: behind the screen she is still refused
  const why = await page.evaluate(async () => { const t = window.__mdTest; try { await t.register.setControlled(t.accounts.person("demo-p1"), "demo-i2", true, { myPin: "" }); return "ticked"; } catch (e) { return e.message; } });
  expect(why).not.toBe("ticked");
  // the same doctor at View level: told that View only looks, and who raises it
  await signOut(page); await signIn(page, "Cara Demo"); await page.waitForSelector(".shell");
  await page.evaluate(async () => { const t = window.__mdTest; await t.accounts.setLevel(t.accounts.person("demo-p3"), "demo-p1", "View"); });
  await signOut(page); await signIn(page, "Anna Example"); await page.waitForSelector(".shell");
  await openSaline(page);
  await expect(page.getByTestId("cd-why")).toHaveText("You're a doctor, but at View level you only look. Management raises your level: Settings › People and access.");
  // a doctor on the list: no reason shown, the box works
  await signOut(page); await signIn(page, "Dr Ben Sample"); await page.waitForSelector(".shell");
  await openSaline(page);
  await expect(page.getByTestId("cd-why")).toHaveCount(0);
  await expect(page.getByTestId("cd-box").getByLabel("Controlled drug")).toBeEnabled();
});

test("B428 ✕ closes the wrong-password notice on this computer for this person; it stays closed after a restart; a new wrong password shows it again; jobs get no ✕", async () => {
  const d = tmp("md-b428-");
  let { app, page } = await launch(d);
  await signIn(page, "Cara Demo", "wrong-pass-1"); await expect(page.getByTestId("signin-error")).toBeVisible();
  await signIn(page, "Cara Demo"); await page.waitForSelector(".shell");
  const note = page.getByTestId("home-wrong-tries");
  await expect(note).toContainText("1 wrong password");
  // the ✕ sits at the end of the strip, inside it, and doesn't cover the text
  const x = note.locator("xpath=..").getByTestId("notice-x");
  await expect(x).toBeVisible();
  const nb = await note.boundingBox(), xb = await x.boundingBox(), tb = await note.locator("span").first().boundingBox();
  expect(xb.x + xb.width).toBeLessThanOrEqual(nb.x + nb.width + 0.5);
  expect(xb.x).toBeGreaterThan(nb.x + nb.width - 50);
  expect(tb.x + tb.width).toBeLessThanOrEqual(xb.x + 0.5);
  await x.click();
  await expect(note).toHaveCount(0);
  // a job (a nurse's request waiting for a doctor) has no ✕
  await page.evaluate(async () => { const t = window.__mdTest; await t.register.askControlled(t.accounts.person("demo-p1"), "demo-i2", true, "B428 test"); });
  await signOut(page); await signIn(page, "Dr Ben Sample"); await page.waitForSelector(".shell");
  await expect(page.getByTestId("home-mark-requests")).toBeVisible();
  await expect(page.getByTestId("home-mark-requests").locator("xpath=..").getByTestId("notice-x")).toHaveCount(0);
  await expect(page.locator(".home .notice-x")).toHaveCount(await page.locator(".home .closable").count());
  // closed for Cara only, on this computer: still closed after a restart
  await signOut(page);
  await Promise.race([app.close().catch(() => {}), sleep(8000)]); open = [];
  ({ app, page } = await launch(d));
  await signIn(page, "Cara Demo"); await page.waitForSelector(".shell");
  await expect(page.locator(".home-title")).toBeVisible();
  await expect(page.getByTestId("home-wrong-tries")).toHaveCount(0);
  // a new wrong password: the notice is back, with the new count
  await signOut(page);
  await signIn(page, "Cara Demo", "wrong-pass-2"); await expect(page.getByTestId("signin-error")).toBeVisible();
  await signIn(page, "Cara Demo"); await page.waitForSelector(".shell");
  await expect(page.getByTestId("home-wrong-tries")).toContainText("2 wrong passwords");
  // nothing leaves this computer: the closed list lives in this computer's own storage, not in the shared records
  const shared = await page.evaluate(() => JSON.stringify(window.__mdTest.door.messages()).includes("md.closed"));
  expect(shared).toBe(false);
});

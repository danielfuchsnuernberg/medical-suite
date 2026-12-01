// B355 and B357 (30 Nov 2026, found while rewriting the trial guide): a waiting import row whose name is only close to a
// controlled drug offers the same three answers as the same-drug panel (never quietly its own register); the register's print
// box starts with every drug ticked. DEMO side, throwaway data folder, invented names only.
import { test, expect, _electron as electron } from "@playwright/test";
import path from "node:path"; import fs from "node:fs"; import os from "node:os";
import { fileURLToPath } from "node:url";
import { signIn } from "./sign-in.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DESKTOP = path.join(path.resolve(HERE, "../.."), "apps/desktop");
const CLEAN = { MD_TEST: "", MD_TRIAL: "", MD_APPDATA: "", MD_USER_DATA: "", MD_TEST_IDLE: "", MD_TEST_FILEVAULT: "", MD_TEST_EMPTY: "", MD_TEST_OFFLINE: "", MD_TEST_CARRY_SHORT: "" };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let app = null, page = null;
test.setTimeout(120000);
test.afterEach(async () => { if (app) await Promise.race([app.close().catch(() => {}), sleep(8000)]); app = null; });
async function launch() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "md-ans-confirm-"));
  app = await electron.launch({ args: [DESKTOP, "-ApplePersistenceIgnoreState", "YES"], env: { ...process.env, TZ: "Pacific/Port_Moresby", ...CLEAN, MD_TEST: "1", MD_USER_DATA: d } });
  page = await app.firstWindow({ timeout: 30000 }); await page.waitForLoadState("domcontentloaded");
}

test("B355 a row only close to a controlled drug: the three answers; “a different drug” loads it as ordinary stock", async () => {
  await launch();
  await signIn(page, "Cara Demo"); await page.waitForSelector(".shell");
  // Cara (Manage) loads a list with one row close to Morphine 10 mg/ml (demo): another strength, ticked as controlled
  await page.evaluate(async () => {
    const t = window.__mdTest; const cara = t.door.records("person").find(p => p.name === "Cara Demo");
    const plan = { sheets: [{ name: "Sheet1", target: { kind: "place", id: "demo-l0" }, rows: [
      { key: "S#2", sheet: "Sheet1", row: 2, item: "Morphine 1 mg/ml (demo)", itemId: null, unit: "amp", qty: 3, month: "May", lot: "M-9", expiry: "2027-07-01", required: null, waits: "suggested as controlled", blocking: false }] }],
      load: 0, waiting: 1, newItems: 1, newBags: [], skipped: 0 };
    await t.inventory.loadImport(cara, plan, "near.xlsx", 0);
  });
  await page.getByRole("button", { name: "Sign out" }).click();
  await signIn(page, "Dr Ben Sample");
  await page.click('.side [data-view="cd"]');
  const w = page.getByTestId("import-waits");
  const row = w.locator("li", { hasText: "Morphine 1 mg/ml (demo)" });
  await expect(row).toContainText("a name close to the controlled drug Morphine 10 mg/ml (demo)");
  await expect(row.getByRole("button", { name: "Not a controlled drug" })).toHaveCount(0);      // never a plain choice for a close name
  await row.getByRole("button", { name: "Decide which it is…" }).click();
  await expect(row.locator("[data-answer]")).toHaveText([
    "The same drug: into the register of Morphine 10 mg/ml (demo)",
    "A controlled drug too, another strength: its own register",
    "A different drug: not a controlled drug (ordinary stock)"]);
  await w.getByLabel("Your PIN").fill("1234");
  await row.locator('[data-answer="different"]').click();
  await expect(page.getByTestId("toast").last()).toContainText("Morphine 1 mg/ml (demo) loaded as ordinary stock (a different drug).");
  await expect(page.getByTestId("import-waits")).toHaveCount(0);
  const it = await page.evaluate(() => window.__mdTest.door.records("item").find(i => i.name === "Morphine 1 mg/ml (demo)"));
  expect(it && it.controlled === true).toBe(false);
  const regs = await page.evaluate(() => window.__mdTest.door.records("item").filter(i => i.controlled === true).length);
  expect(regs).toBe(1);                                                                          // still one controlled drug
});

test("B357 the register's print box starts with every drug ticked", async () => {
  await launch();
  await signIn(page, "Dr Ben Sample"); await page.waitForSelector(".shell");
  // a second controlled drug, so "only the open one ticked" and "all ticked" differ
  const second = await page.evaluate(async () => {
    const t = window.__mdTest; const ben = t.door.records("person").find(p => p.name === "Dr Ben Sample"); const dina = t.door.records("person").find(p => p.name === "Dina Test");
    const it = t.door.records("item").find(i => i.state === "Active" && i.controlled !== true && t.door.records("line").some(l => l.itemId === i.id && l.state === "Active"));
    await t.register.setControlled(ben, it.id, true, { witness: dina.id, myPin: "1234", witnessPw: "demo", reason: "test" });
    return String(it.name);
  });
  await page.click('.side [data-view="cd"]');
  await page.getByTestId("cd-print").click();
  const box = page.getByTestId("cd-print-box");
  await expect(box.getByLabel("Morphine 10 mg/ml (demo)")).toBeChecked();
  await expect(box.getByLabel(second)).toBeChecked();
  await expect(box.getByLabel("All drugs")).toBeChecked();
});

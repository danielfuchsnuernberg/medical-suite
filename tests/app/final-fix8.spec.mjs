// Final normal-use round 7, fixer (1 Dec 2026): the screen of B404 (the store sides: packages/store/test/final-b403/b404/b406.test.ts).
// B404 a delivery list whose sheet ("Delivery Dec") has stock-take columns and names no place is loaded into the Store by default, never
// into a new bag named after the sheet. (B407 is a rule of the shared fold, which demo mode doesn't run: proved in final-b406.test.ts.)
// DEMO data, throwaway data folders in the temporary folder only. Invented names only.
import { test, expect, _electron as electron } from "@playwright/test";
import path from "node:path"; import fs from "node:fs"; import os from "node:os";
import { fileURLToPath } from "node:url";
import { signIn } from "./sign-in.mjs";
import { makeXlsx } from "./xlsx-fixture.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DESKTOP = path.join(path.resolve(HERE, "../.."), "apps/desktop");
const tmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));
const CLEAN = { MD_TEST: "", MD_TRIAL: "", MD_APPDATA: "", MD_USER_DATA: "", MD_TEST_IDLE: "", MD_TEST_FILEVAULT: "", MD_TEST_EMPTY: "", MD_TEST_OFFLINE: "", MD_TEST_CARRY_SHORT: "", MD_TEST_FV_EVERY: "" };
const demo = (d) => ({ MD_TEST: "1", MD_USER_DATA: d });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let open = [];
const dirs = [];
test.setTimeout(240000);
test.afterEach(async () => { for (const a of open) await Promise.race([a.close().catch(() => {}), sleep(8000)]); open = []; });
test.afterAll(() => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); });
async function launch(who = "Cara Demo") {
  const d = tmp("md-fix8-"); dirs.push(d);
  const app = await electron.launch({ args: [DESKTOP, "-ApplePersistenceIgnoreState", "YES"], env: { ...process.env, TZ: "Pacific/Port_Moresby", ...CLEAN, ...demo(d) } });
  open.push(app);
  const page = await app.firstWindow({ timeout: 30000 }); await page.waitForLoadState("domcontentloaded").catch(() => {});
  await signIn(page, who); await page.waitForSelector(".shell");
  return page;
}
const view = (page, v) => page.click(`.side [data-view="${v}"]`);

test("B404 a delivery list named 'Delivery Dec' (no such place, no required column) goes to the Store by default; a new bag only when picked", async () => {
  const page = await launch("Cara Demo");
  await view(page, "settings");
  const panel = page.getByTestId("backup-import");
  await panel.getByLabel("Check a stock list (Excel)").setInputFiles({ name: "Delivery Dec.xlsx", mimeType: "application/octet-stream", buffer: Buffer.from(await makeXlsx({
    "Delivery Dec": [["Items List", "Unit", "Batch", "Expiry", "SOH DEC"], ["Gauze 10×10 cm", "pack", "G-9", "05/2028", 30], ["Burn dressing (DEMO)", "pack", "B-9", "06/2028", 6]] })) });
  await page.getByTestId("list-check").getByRole("button", { name: "Prepare loading…" }).click();
  const d = page.getByTestId("load-preview");
  await expect(d.getByLabel("Place for Delivery Dec")).toHaveValue("demo-l0");                     // the Store
  await expect(d.getByTestId("load-summary")).not.toContainText("new bag");
  await d.getByLabel("Place for Delivery Dec").selectOption("new");                                 // the person may still choose one
  await expect(d.getByTestId("load-summary")).toContainText("new bag: Delivery Dec");
  await d.getByLabel("Place for Delivery Dec").selectOption("demo-l0");
  await d.getByRole("button", { name: "Load 2 lines" }).click();
  await expect(d).toHaveCount(0);
  const where = await page.evaluate(() => { const t = window.__mdTest.door; return t.records("line").filter(l => ["G-9", "B-9"].includes(String(l.lot))).map(l => t.get("location", String(l.locationId))?.kind); });
  expect(where).toEqual(["store", "store"]);
  expect(await page.evaluate(() => window.__mdTest.door.records("location").some(l => l.name === "Delivery Dec"))).toBe(false);
});


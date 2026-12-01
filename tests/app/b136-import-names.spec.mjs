// Hostile round 2 (B133, B136): in the real program, the load preview with a near controlled-drug name and two sheets
// whose names differ only by a dot. Made-up DEMO rows.
import { test, expect, _electron as electron } from "@playwright/test";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { signIn } from "./sign-in.mjs";
import { makeXlsx } from "./xlsx-fixture.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
let app, page;
test.afterEach(async () => { if (app) await app.close(); app = null; });

test("B136 Load stays off while two sheets go to one place; B133 a near controlled name asks and joins nothing", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "md-test-"));
  app = await electron.launch({ args: [path.join(ROOT, "apps/desktop"), "-ApplePersistenceIgnoreState", "YES"], env: { ...process.env, TZ: "Pacific/Port_Moresby", MD_TEST: "1", MD_USER_DATA: dir } });
  page = await app.firstWindow();
  await signIn(page, "Cara Demo");
  await page.waitForSelector(".shell");
  await page.click('.side [data-view="settings"]');
  const H = ["Items List", "Unit", "Batch", "Expiry", "SOH MAR"];
  const x = await makeXlsx({
    "Stock Take (DEMO)": [H, ["Morphine 1.0 mg/ml (demo)", "amp", "Z-1", "05/2028", 4]],
    "Kit 9 (DEMO)": [H, ["Gauze B136 (DEMO)", "pk", "L", "05/2028", 3]],
    "Kit 9 (DEMO).": [H, ["Gauze B136 (DEMO)", "pk", "L", "05/2028", 5]],
  });
  await page.getByTestId("backup-import").getByLabel("Check a stock list (Excel)").setInputFiles({ name: "Stock Take B136 (DEMO).xlsx", mimeType: "application/octet-stream", buffer: Buffer.from(x) });
  await page.getByTestId("list-check").getByRole("button", { name: "Prepare loading…" }).click();
  const d = page.getByTestId("load-preview");
  await expect(d.getByTestId("same-place")).toContainText("Kit 9 (DEMO) and Kit 9 (DEMO). go to the same place");
  await expect(d.getByTestId("load-go")).toBeDisabled();
  const mor = d.locator('[data-sheet="Stock Take (DEMO)"] tr[data-row="2"]');
  await expect(mor).toContainText("controlled drug: waits for the Head Doctor");
  await expect(mor.getByTestId("lp-near")).toContainText("close to the controlled drug “Morphine 10 mg/ml (demo)”");
  await expect(mor).toContainText("new item");                                        // it joins nothing
  await d.getByLabel("Place for Kit 9 (DEMO).").selectOption("skip");
  await d.getByLabel("Place for Kit 9 (DEMO)", { exact: true }).selectOption("new");   // B404: a sheet without a required column now starts on the Store; the kit is chosen as a new bag
  await expect(d.getByTestId("same-place")).toHaveCount(0);
  await expect(d.getByTestId("load-go")).toBeEnabled();
  await d.getByTestId("load-go").click();
  await expect(d).toHaveCount(0);
  const waits = await page.evaluate(() => window.__mdTest.door.records("importwait").filter(w => w.state === "Active").map(w => ({ item: w.item, itemId: w.itemId, toCheck: w.toCheck })));
  expect(waits).toHaveLength(1);
  expect(waits[0]).toMatchObject({ item: "Morphine 1.0 mg/ml (demo)", itemId: null });
  expect(String(waits[0].toCheck)).toMatch(/close to the controlled drug/);
  expect(await page.evaluate(() => window.__mdTest.door.records("location").filter(l => /^Kit 9/.test(String(l.name))).length)).toBe(1);
});

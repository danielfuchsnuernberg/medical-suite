// B372 (final normal-use round 3, 30 Nov 2026): the Restock and Dispense boxes open with the amount 1; typing a number replaces it
// (3 means 3, never 13). DEMO side, throwaway data folder.
import { test, expect, _electron as electron } from "@playwright/test";
import path from "node:path"; import fs from "node:fs"; import os from "node:os";
import { fileURLToPath } from "node:url";
import { signIn } from "./sign-in.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
let app, page;
test.afterEach(async () => { if (app) await app.close(); app = null; });

test("B372 typing an amount straight away replaces the 1 the box opens with (Restock and Dispense)", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "md-b372-"));
  app = await electron.launch({ args: [path.join(ROOT, "apps/desktop"), "-ApplePersistenceIgnoreState", "YES"], env: { ...process.env, TZ: "Pacific/Port_Moresby", MD_TEST: "1", MD_USER_DATA: dir } });
  page = await app.firstWindow();
  await signIn(page, "Anna Example"); await page.waitForSelector(".shell");
  await page.click('.side [data-view="where"]');
  const qty = () => page.evaluate(() => window.__mdTest.door.get("line", "demo-s1").qty);
  const start = await qty();
  await page.getByRole("button", { name: "Restock Gauze 10×10 cm in Bag 1 (adult)" }).click();
  await expect(page.getByTestId("adjust").getByRole("textbox", { name: "How many to add" })).toBeFocused();
  await page.keyboard.type("3"); await page.keyboard.press("Enter");
  await expect(page.getByTestId("adjust")).toHaveCount(0);
  expect(await qty()).toBe(start + 3);
  await page.getByRole("button", { name: "Take out Gauze 10×10 cm in Bag 1 (adult)" }).click();
  await page.keyboard.type("2"); await page.keyboard.press("Enter");
  await expect(page.getByTestId("adjust")).toHaveCount(0);
  expect(await qty()).toBe(start + 1);
});

// MD5 Medical Library, hostile round 4 (Stage 8): a long web address typed into “Add a link” in the running program (test
// mode, a throwaway data folder, DEMO people only). Nothing outside the program is driven; the clipboard is not used (the
// address is put in as typing). States the CORRECT behaviour.
import { test, expect, _electron as electron } from "@playwright/test";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { signIn } from "./sign-in.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
let app, dataDir;
test.setTimeout(120000);
test.afterAll(async () => { if (app) await app.close(); if (dataDir) fs.rmSync(dataDir, { recursive: true, force: true }); });

test("a link longer than 500 letters is never cut short without a word and saved broken", async () => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "md-lib4-"));
  app = await electron.launch({ args: [path.join(ROOT, "apps/desktop"), "-ApplePersistenceIgnoreState", "YES"], env: { ...process.env, TZ: "Pacific/Port_Moresby", MD_TEST: "1", MD_USER_DATA: dataDir } });
  const page = await app.firstWindow();
  await signIn(page, "Anna Example");
  await page.waitForSelector(".shell");
  await page.click('.side [data-view="library"]');
  await expect(page.getByTestId("library")).toBeVisible();
  await page.getByRole("button", { name: "Add link" }).first().click();
  const box = page.getByTestId("lib-link");
  await box.getByLabel("Name").fill("Antivenom guide (from an email)");
  // an Outlook Safe Links address (made-up values), the shape every link in an email has when Safe Links is on
  const safe = "https://eur03.safelinks.protection.outlook.com/?url=https%3A%2F%2Fwww.who.int%2Fpublications%2Fi%2Fitem%2F9789240081888&data=05%7C02%7Cnurse%40example.org%7C"
    + "0123456789abcdef".repeat(14) + "%7C0%7C0%7C638690000000000000%7CUnknown%7CTWFpbGZsb3d8eyJFbXB0eU1hcGkiOnRydWUsIlYiOiIwLjAuMDAwMCIsIlAiOiJXaW4zMiIsIkFOIjoiTWFpbCIsIldUIjoyfQ%3D%3D%7C0%7C%7C%7C&sdata=AbCdEfGhIjKlMnOpQrStUvWxYz0123456789AbCdEf%3D&reserved=0";
  const url = box.getByLabel("Web address");
  await url.click(); await page.keyboard.press("Meta+A");
  await page.keyboard.insertText(safe);
  const inBox = await url.inputValue();
  const why = (await box.locator(".foot-why").textContent().catch(() => "")) ?? "";
  const canAdd = await box.getByRole("button", { name: "Add link" }).isEnabled();
  // correct: the whole address is kept, or Add stays greyed with words that it is too long
  expect({ length: safe.length, inBox: inBox.length, canAdd, why, whole: inBox === safe || (!canAdd && /long/i.test(why)) }).toEqual({ length: safe.length, inBox: inBox.length, canAdd, why, whole: true });
});

// B444 (Q99 = B, Q100 = B) and B445 (Q101 = A), Danny 8 Dec 2026. On Controlled drugs any doctor adds a doctor from her own line
// ("Add a doctor…", next to "Set my PIN"); nobody has a ✕ on the Head Doctor's line; no row under the list. A doctor without a PIN
// is reminded on Home and chooses her PIN in the box she is in (here: marking Saline controlled). Throwaway DEMO data only.
import { test, expect, _electron as electron } from "@playwright/test";
import path from "node:path"; import fs from "node:fs"; import os from "node:os";
import { fileURLToPath } from "node:url";
import { signIn } from "./sign-in.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DESKTOP = path.join(path.resolve(HERE, "../.."), "apps/desktop");
const CLEAN = { MD_TEST: "", MD_TRIAL: "", MD_APPDATA: "", MD_USER_DATA: "", MD_TEST_IDLE: "", MD_TEST_FILEVAULT: "", MD_TEST_EMPTY: "", MD_TEST_OFFLINE: "" };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let app = null;
test.setTimeout(300000);
test.afterEach(async () => { if (app) await Promise.race([app.close().catch(() => {}), sleep(8000)]); app = null; });

test("B444 B445: Add a doctor and Set my PIN on your own line, no ✕ on the Head Doctor; a doctor with no PIN sets it in the box she is in", async () => {
  app = await electron.launch({ args: [DESKTOP, "-ApplePersistenceIgnoreState", "YES"], env: { ...process.env, TZ: "Pacific/Port_Moresby", ...CLEAN, MD_TEST: "1", MD_USER_DATA: fs.mkdtempSync(path.join(os.tmpdir(), "md-b444-")) } });
  const page = await app.firstWindow(); await page.waitForSelector('[data-testid="signin"]');
  await signIn(page, "Cara Demo"); await page.waitForSelector(".shell");
  // Dr Mia (Work level, not Head) on the list without a PIN; Dr Noa entered as Doctor with a code, not on the list yet
  const mia = await page.evaluate(async () => {
    const t = window.__mdTest; const cara = t.accounts.person("demo-p3"), ben = t.accounts.person("demo-p2");
    const m = await t.accounts.addPerson(cara, { name: "Dr Mia Second", job: "Doctor", level: "Work" });
    await t.accounts.setProfession(cara, m.id, "Doctor"); await t.accounts.setMedicalCode(t.accounts.person(m.id), "DEMO-MD-0002");
    await t.register.grant(ben, m.id);
    const n = await t.accounts.addPerson(cara, { name: "Dr Noa Third", job: "Doctor", level: "Work" });
    await t.accounts.setProfession(cara, n.id, "Doctor"); await t.accounts.setMedicalCode(t.accounts.person(n.id), "DEMO-MD-0003");
    return { id: m.id, noa: n.id, code: await t.accounts.giveOneTime(cara, m.id), head: t.register.heads().map(h => h.id) };
  });
  expect(mia.head).toEqual(["demo-p2"]);   // Dr Ben is Head Doctor
  const list = page.getByTestId("doctors");
  const line = (name) => list.locator("li", { hasText: name });

  // Dr Ben (Head Doctor): his own jobs on his own line; nothing on top of the list or under it; no ✕ on his own line
  await page.locator(".topbar").getByRole("button", { name: "Sign out" }).click(); await signIn(page, "Dr Ben Sample"); await page.waitForSelector(".shell");
  await page.click('.side [data-view="cd"]');
  await expect(list.locator(".panel-head").getByTestId("add-doctor")).toBeVisible();   // Danny, 9 Dec 2026: "Add a doctor…" is in the card heading, not on a doctor's line
  await expect(line("Dr Ben Sample").getByTestId("my-pin-btn")).toBeVisible();
  await expect(line("Dr Ben Sample").getByRole("button", { name: /Remove/ })).toHaveCount(0);
  await expect(line("Dr Mia Second").getByTestId("add-doctor")).toHaveCount(0);   // never on a doctor's line
  await expect(line("Dr Mia Second").getByRole("button", { name: "Remove Dr Mia Second's right to approve" })).toBeVisible();
  await expect(list.locator(".panel-head").getByRole("button")).toHaveCount(1);   // only "Add a doctor…"
  await expect(list.locator(".grantrow")).toHaveCount(0);

  // Dr Mia, first sign-in: Home reminds her that she has no PIN
  await page.locator(".topbar").getByRole("button", { name: "Sign out" }).click();
  await signIn(page, "Dr Mia Second", mia.code);
  await page.getByLabel("New password", { exact: true }).fill("mia-pass-123"); await page.getByLabel("New password again").fill("mia-pass-123");
  await page.getByRole("button", { name: "Save and open" }).click(); await page.waitForSelector(".shell");
  await page.click(".logo");
  await expect(page.getByTestId("home-no-pin")).toContainText("You have no controlled-drug PIN on this computer yet.");
  // Controlled drugs: her own line has her jobs; the Head Doctor's line has Reset PIN but no ✕ (Q99 = B)
  await page.click('.side [data-view="cd"]');
  await expect(list.locator(".panel-head").getByTestId("add-doctor")).toBeVisible();
  await expect(line("Dr Mia Second").getByTestId("my-pin-btn")).toHaveText("Set my PIN");
  await expect(line("Dr Ben Sample").getByRole("button", { name: "Reset PIN" })).toBeVisible();
  await expect(line("Dr Ben Sample").getByRole("button", { name: /Remove/ })).toHaveCount(0);
  // she adds Dr Noa from her own line
  await list.locator(".panel-head").getByTestId("add-doctor").click();
  const g = page.getByTestId("grant");
  await g.getByLabel("Give the right to").selectOption({ label: "Dr Noa Third · Doctor" });
  await g.getByRole("button", { name: "Give the right" }).click();
  await expect(g).toHaveCount(0);
  await expect(line("Dr Noa Third")).toBeVisible();
  expect(await page.evaluate((id) => window.__mdTest.door.get("person", id).cdRight, mia.noa)).toBe(true);

  // B445: she marks Saline controlled; the box asks her to choose a PIN twice, and saves it with the step
  await page.click('.side [data-view="where"]'); await page.getByTestId("lines").locator(".rowlink", { hasText: "Saline" }).first().click();
  await page.getByTestId("cd-box").getByLabel("Controlled drug").click();
  const box = page.getByTestId("cd-confirm");
  await expect(box.getByTestId("my-pin")).toContainText("You have no PIN on this computer yet.");
  const yes = box.getByRole("button", { name: "Yes, make it controlled" });
  await expect(yes).toBeDisabled();
  await box.getByLabel("Choose your PIN").fill("604812");
  await box.getByLabel("Your new PIN again").fill("604813");
  await yes.click();
  await expect(box.getByTestId("refusal")).toBeVisible();                                    // two different PINs: refused, nothing changed
  expect(await page.evaluate(() => window.__mdTest.door.get("item", "demo-i2").controlled === true)).toBe(false);
  await box.getByLabel("Your new PIN again").fill("604812");
  await yes.click();
  await expect(box).toHaveCount(0);
  const after = await page.evaluate((id) => { const t = window.__mdTest; return { on: t.door.get("item", "demo-i2").controlled === true, pin: t.register.hasPin(id) }; }, mia.id);
  expect(after).toEqual({ on: true, pin: "own" });
  // the reminder is gone; her button now says Change my PIN
  await page.click(".logo"); await expect(page.getByTestId("home-no-pin")).toHaveCount(0);
  await page.click('.side [data-view="cd"]'); await expect(line("Dr Mia Second").getByTestId("my-pin-btn")).toHaveText("Change my PIN");
});

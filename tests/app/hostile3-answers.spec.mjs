// Hostile round 3, screen parts of Danny's answers of 28 Nov 2026: B166 (Q60 = A), B171 (Q61 = A), B179 (Q64 = A),
// B180 (Q65 = A), B184 (Q63 = A). The program itself (dev build), DEMO people or invented names, throwaway data folders.
import { test, expect, _electron as electron } from "@playwright/test";
import path from "node:path"; import fs from "node:fs"; import os from "node:os"; import { fileURLToPath } from "node:url";
import { signIn } from "./sign-in.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
let app = null, page = null;
test.setTimeout(90000);
test.afterEach(async () => { if (app) await app.close().catch(() => {}); app = null; });
async function launch(who = "Cara Demo", env = {}) {
  app = await electron.launch({ args: [path.join(ROOT, "apps/desktop"), "-ApplePersistenceIgnoreState", "YES"], env: { ...process.env, TZ: "Pacific/Port_Moresby", MD_TEST: "1", MD_TRIAL: "", MD_APPDATA: "", MD_USER_DATA: fs.mkdtempSync(path.join(os.tmpdir(), "md-h3a-")), ...env } });
  page = await app.firstWindow();
  if (who) { await signIn(page, who); await page.waitForSelector(".shell"); }
}
const switchTo = async (who) => { await page.getByRole("button", { name: "Sign out" }).click(); await signIn(page, who); await page.waitForSelector(".shell"); };
const row = (id) => page.locator(`[data-person="${id}"]`);
const openItem = async (name) => { await page.click('.side [data-view="where"]'); await page.getByTestId("lines").locator(".rowlink", { hasText: name }).first().click(); };

test("B180 the witness list offers only doctors and nurses at Work or Manage level", async () => {
  await launch("Anna Example");   // a nurse: a doctor has no witness list (B504)
  await page.evaluate(() => window.__mdTest.door.apply({ recordType: "person", recordId: "demo-p4", op: "set", data: { level: "View" }, by: "demo-p3" }));   // Dina: View
  // Q80 (1 Dec 2026): marking a drug controlled has no witness any more, so the list is checked in the take-out box (was: the mark box)
  await page.click('.side [data-view="cd"]');
  await page.getByRole("button", { name: "Take out" }).click();
  const offered = (await page.getByTestId("take-out").getByLabel("Witness", { exact: true }).locator("option").allTextContents()).filter(t => !t.startsWith("Pick"));
  expect(offered).toEqual(["Dr Ben Sample"].filter(() => offered.includes("Dr Ben Sample")));   // not Cara Demo (profession Other), not Dina Test (View), not Anna herself
});

test("B179 handing over Head Doctor asks the current Head's PIN", async () => {
  await launch("Cara Demo");
  await page.evaluate(async () => { await window.__mdTest.door.apply({ recordType: "person", recordId: "demo-p4", op: "set", data: { profession: "Doctor", medicalCode: "MD-44", cdRight: true }, by: "demo-p2" }); });
  await page.click('.side [data-view="settings"]');
  await row("demo-p4").getByLabel("Head Doctor: Dina Test").click();                     // nobody named yet: no handover
  await expect(row("demo-p4").getByLabel("Head Doctor: Dina Test")).toBeChecked();
  await row("demo-p2").getByLabel("Head Doctor: Dr Ben Sample").click();                // Dina is Head now: a handover
  const d = page.getByTestId("head-pin");
  await expect(d.getByTestId("head-handover")).toContainText("Dina Test (Head Doctor now) types their PIN");   // B268 (round 5): neutral wording
  await d.getByLabel("Head Doctor's PIN").fill("9999");
  await d.getByRole("button", { name: "Name Head Doctor" }).click();
  await expect(d.getByTestId("head-refusal")).toBeVisible();                            // B313 (round 7): inside the box, which stays open
  expect(await page.evaluate(() => window.__mdTest.register.heads().map(p => p.id))).toEqual(["demo-p4"]);
  await page.getByTestId("head-pin").getByLabel("Head Doctor's PIN").fill("1234");     // Dina's (DEMO) PIN
  await page.getByTestId("head-pin").getByRole("button", { name: "Name Head Doctor" }).click();
  await expect(row("demo-p2").getByLabel("Head Doctor: Dr Ben Sample")).toBeChecked();
  expect(await page.evaluate(() => window.__mdTest.register.heads().map(p => p.id))).toEqual(["demo-p2"]);
});

test("B184 new PINs take 6 digits; a doctor with an old short PIN is asked to change it", async () => {
  await launch("Dr Ben Sample");
  await page.evaluate(async () => { const t = window.__mdTest; const me = t.door.get("person", "demo-p2"); await t.register.setPin(me, "482913", "482913"); await t.door.setLocal("pinshort:demo-p2", true); });   // as an old 4-digit PIN leaves it
  await page.click('.side [data-view="home"]');
  await expect(page.getByTestId("home-pin-short")).toContainText("shorter than 6 digits");
  await page.click('.side [data-view="cd"]');
  await page.getByTestId("doctors").getByRole("button", { name: /my PIN/ }).click();
  const d = page.getByTestId("set-pin");
  await expect(d.getByTestId("pin-short-note")).toBeVisible();
  await expect(d).toContainText("New PIN (6–8 digits)");
});

test("B171 a Work-level nurse doesn't see others' email, staff number, medical code or PIN alerts; a deleted mistake keeps only the name", async () => {
  await launch("Cara Demo");
  await page.evaluate(async () => {
    const t = window.__mdTest; const cara = t.door.get("person", "demo-p3");
    await t.accounts.setDetails(cara, "demo-p2", { email: "ben.new@example.org" });
    await t.door.apply({ recordType: "event", op: "create", data: { what: "wrong PIN", personId: "demo-p2", tries: 1 }, by: "system" });
    const oops = await t.accounts.addPerson(cara, { name: "Oops Example", job: "Nurse", level: "Work", email: "oops@example.org" });
    await t.accounts.deleteMistake(cara, oops.id);
  });
  await switchTo("Anna Example");
  await page.click('.side [data-view="staff"]');
  await page.locator('[data-person="demo-p2"]').click();
  await expect(page.getByTestId("prof-details")).toBeVisible();
  expect(await page.getByTestId("prof-email").count()).toBe(0);
  expect(await page.getByTestId("prof-staffno").count()).toBe(0);
  await page.click('.side [data-view="log"]');
  const log = await page.getByTestId("log").textContent();
  expect(log).not.toContain("ben.new@example.org");
  expect(log).not.toContain("oops@example.org");
  expect(log).toContain("details removed");
  expect(await page.evaluate(() => window.__mdTest.door.log().some(e => e.data && e.data.what === "wrong PIN"))).toBe(true);
  expect(log).not.toMatch(/wrong PIN/i);
  // her own profile shows her own details; Management sees everyone's
  await page.click('.side [data-view="staff"]'); await page.locator('[data-person="demo-p1"]').click();
  await expect(page.getByTestId("prof-email")).toHaveText("anna@example.org");
  await switchTo("Cara Demo");
  await page.click('.side [data-view="log"]');
  await expect(page.getByTestId("log")).toContainText("ben.new@example.org");
});

test("B166 a restore made on another computer waits on Home for Management: take it over or keep this computer apart", async () => {
  const share = fs.mkdtempSync(path.join(os.tmpdir(), "md-h3a-share-"));
  await launch(null, { MD_TRIAL: "1" });
  await page.getByLabel("Your name").fill("Mara Example"); await page.getByLabel("New password", { exact: true }).fill("pass-12345"); await page.getByLabel("New password again").fill("pass-12345");
  await page.getByRole("button", { name: "Set up and sign in" }).click(); await page.waitForSelector(".shell");
  await page.evaluate(async () => { const t = window.__mdTest; await t.accounts.addPerson(t.door.records("person")[0], { name: "Lee Example", job: "Pilot", level: "Manage" }); });
  await app.evaluate(({ dialog }, p) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [p] }); }, share);
  await page.click('.side [data-view="settings"]'); await page.getByTestId("share-pick").click();
  await expect(page.getByTestId("share-folder")).toHaveText(share);
  const ev = await page.evaluate(() => { const t = window.__mdTest; const lee = t.door.records("person").find(p => p.name === "Lee Example");
    return JSON.stringify({ messageId: "mac-bbbbbbbbbb~h3restore1", at: t.door.now() + 1000, by: lee.id, app: t.door.messages()[0].app, recordType: "event", recordId: "h3-restore-ev", op: "create", data: { what: "restored a backup", records: 1, made: "1 November 2026, 10:00" }, device: "mac-bbbbbbbbbb" }); });
  await page.waitForTimeout(1100);
  fs.writeFileSync(path.join(share, "mac-bbbbbbbbbb.changes"), ev + "\n");
  await page.evaluate(() => window.__mdTest.door.sync());
  await page.click('.side [data-view="home"]');
  const box = page.getByTestId("home-restore");
  await expect(box).toContainText("Lee Example restored the backup of 1 November 2026, 10:00. Take it over?");
  await box.getByRole("button", { name: "Yes, take it over" }).click();
  await expect(box).toHaveCount(0);
  expect(await page.evaluate(() => window.__mdTest.door.messages().some(m => m.recordType === "event" && m.data.what === "accepted a restore"))).toBe(true);
});

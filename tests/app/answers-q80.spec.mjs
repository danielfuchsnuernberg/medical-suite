// Q80 (Danny, 1 Dec 2026): "If a nurse wants to make a Drug controlled or non-controlled, it always needs permission from the Doctor.
// If a Doctor wants to make a drug controlled or uncontrolled, she does not need permission or a witness to do so." Any doctor (on
// the doctors' list, medical code typed), not only the Head Doctor. The screens: a nurse's "Ask a doctor" box on the item page; the
// request on Home and Controlled drugs for doctors (approve with her PIN, or decline); the doctor's own mark box without a witness;
// Activity says who asked and who approved. Throwaway DEMO data folders in the temporary folder only. Invented names only.
import { test, expect, _electron as electron } from "@playwright/test";
import path from "node:path"; import fs from "node:fs"; import os from "node:os";
import { fileURLToPath } from "node:url";
import { signIn } from "./sign-in.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DESKTOP = path.join(path.resolve(HERE, "../.."), "apps/desktop");
const tmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));
const CLEAN = { MD_TEST: "", MD_TRIAL: "", MD_APPDATA: "", MD_USER_DATA: "", MD_TEST_IDLE: "", MD_TEST_FILEVAULT: "", MD_TEST_EMPTY: "", MD_TEST_OFFLINE: "", MD_TEST_CARRY_SHORT: "", MD_TEST_FV_EVERY: "" };
const demo = (d) => ({ MD_TEST: "1", MD_USER_DATA: d });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let open = [];
test.setTimeout(300000);
test.afterEach(async () => { for (const a of open) await Promise.race([a.close().catch(() => {}), sleep(8000)]); open = []; });
async function launch(env, tries = 2) {
  try {
    const app = await electron.launch({ args: [DESKTOP, "-ApplePersistenceIgnoreState", "YES"], env: { ...process.env, TZ: "Pacific/Port_Moresby", ...CLEAN, ...env } });
    open.push(app);
    const page = await app.firstWindow({ timeout: 30000 }); await page.waitForLoadState("domcontentloaded").catch(() => {});
    return { app, page };
  } catch (e) { if (tries <= 1) throw e; await sleep(3000); return launch(env, tries - 1); }
}
const switchTo = async (page, who, pw = "demo") => { await page.locator(".topbar").getByRole("button", { name: "Sign out" }).click(); await signIn(page, who, pw); await page.waitForSelector(".shell"); };
const openItem = async (page, name) => { await page.click('.side [data-view="where"]'); await page.getByTestId("lines").locator(".rowlink", { hasText: name }).first().click(); };
const MIA_PIN = "246813";
// a second doctor (Dr Mia, Work level, NOT the Head Doctor), on the doctors' list, with her PIN; signs in once to choose her password
async function addDoctorMia(page) {
  const mia = await page.evaluate(async (pin) => {
    const t = window.__mdTest; const cara = t.accounts.person("demo-p3"), ben = t.accounts.person("demo-p2");
    const m = await t.accounts.addPerson(cara, { name: "Dr Mia Second", job: "Doctor", level: "Work" });
    await t.accounts.setProfession(cara, m.id, "Doctor");
    await t.accounts.setMedicalCode(t.accounts.person(m.id), "DEMO-MD-0002");
    await t.register.grant(ben, m.id);
    await t.register.setPin(t.accounts.person(m.id), pin, pin);
    return { id: m.id, code: await t.accounts.giveOneTime(cara, m.id) };
  }, MIA_PIN);
  return mia;
}
async function firstSignInMia(page, mia) {
  await page.locator(".topbar").getByRole("button", { name: "Sign out" }).click();
  await signIn(page, "Dr Mia Second", mia.code);
  await page.getByLabel("New password", { exact: true }).fill("mia-pass-123"); await page.getByLabel("New password again").fill("mia-pass-123");
  await page.getByRole("button", { name: "Save and open" }).click(); await page.waitForSelector(".shell");
}
const saline = (page) => page.evaluate(() => { const t = window.__mdTest; const i = t.door.get("item", "demo-i2"); return { on: i.controlled === true, by: i.changedBy, note: i.controlledNote ?? null, lines: t.register.ledger("demo-i2").map(r => [r.line.kind, r.line.qty, r.line.createdBy, r.line.witness ?? null]) }; });

test("Q80 a nurse asks a doctor; Dr Mia (not the Head Doctor) sees it on Home and approves it with her PIN: marked by her, no witness; Activity says who asked and who approved", async () => {
  const { page } = await launch(demo(tmp("md-q80-ask-")));
  await signIn(page, "Cara Demo"); await page.waitForSelector(".shell");
  const mia = await addDoctorMia(page);
  // Anna (nurse): no tick, a request
  await switchTo(page, "Anna Example");
  await openItem(page, "Saline");
  const box = page.getByTestId("cd-box");
  await expect(box.getByLabel("Controlled drug")).toBeDisabled();
  await box.getByTestId("cd-ask").click();
  const ask = page.getByTestId("cd-ask-box");
  await expect(ask).toContainText("nothing changes until one approves it");
  await ask.getByLabel("Why").fill("An IV fluid we want counted (Q80 test)");
  await ask.getByRole("button", { name: "Send to the doctors" }).click();
  await expect(ask).toHaveCount(0);
  await expect(page.getByText("Sent to the doctors. Nothing changes until a doctor approves it.")).toBeVisible();
  await expect(box.getByTestId("cd-asked")).toHaveText("Sent to the doctors by Anna Example. Nothing changes until a doctor approves it.");
  expect((await saline(page)).on).toBe(false);
  // Dr Mia: Home tells her; Controlled drugs shows it; she approves with her PIN
  await firstSignInMia(page, mia);
  await page.click(".logo");
  await expect(page.getByTestId("home-mark-requests")).toContainText("Anna Example asks to make Saline 0.9% 500 ml a controlled drug");
  await page.getByTestId("home-mark-requests").click();
  const panel = page.getByTestId("mark-requests");
  await expect(panel).toContainText("“An IV fluid we want counted (Q80 test)”");
  await expect(panel).toContainText("its register would open at what the Store and bags hold now: 28");
  await panel.getByLabel("Your PIN").fill(MIA_PIN);
  await panel.getByRole("button", { name: "Approve: make it controlled" }).click();
  await expect(page.getByText("Saline 0.9% 500 ml is now a controlled drug (asked by Anna Example, approved by you).")).toBeVisible();
  await expect(page.getByTestId("mark-requests")).toHaveCount(0);
  expect(await saline(page)).toEqual({ on: true, by: mia.id, note: "", lines: [["opening", 28, mia.id, null]] });
  await page.click(".logo");
  await expect(page.getByTestId("home-mark-requests")).toHaveCount(0);
  // Activity: who asked, who approved
  await page.click('.side [data-view="log"]');
  await expect(page.getByTestId("log")).toContainText("asked a doctor to make Saline 0.9% 500 ml a controlled drug (“An IV fluid we want counted (Q80 test)”)");
  await expect(page.getByTestId("log")).toContainText("approved Anna Example's request: Saline 0.9% 500 ml is now a controlled drug");
});

test("Q80 a declined request changes nothing; Dr Mia marks and unmarks alone on the item page (PIN, no witness); a nurse can't, even behind the screen", async () => {
  const { page } = await launch(demo(tmp("md-q80-own-")));
  await signIn(page, "Cara Demo"); await page.waitForSelector(".shell");
  const mia = await addDoctorMia(page);
  // Management (not a doctor): no tick, no request button
  await openItem(page, "Saline");
  await expect(page.getByTestId("cd-box").getByLabel("Controlled drug")).toBeDisabled();
  await expect(page.getByTestId("cd-box").getByTestId("cd-ask")).toHaveCount(0);
  await expect(page.getByTestId("cd-box")).toContainText("only a doctor changes this");
  // Anna asks; Dr Ben declines
  const why = await page.evaluate(async () => { const t = window.__mdTest; try { await t.register.setControlled(t.accounts.person("demo-p1"), "demo-i2", true, { myPin: "" }); return "ticked"; } catch (e) { return e.message; } });
  expect(why).toBe("Only a doctor marks a drug controlled or not controlled. Ask a doctor: “Ask a doctor” on the item's page.");
  await page.evaluate(async () => { const t = window.__mdTest; await t.register.askControlled(t.accounts.person("demo-p1"), "demo-i2", true, "Q80 decline test"); });
  await switchTo(page, "Dr Ben Sample");
  await page.click('.side [data-view="cd"]');
  const panel = page.getByTestId("mark-requests");
  const pin = panel.getByLabel("Your PIN"); if (await pin.count()) await pin.fill("1234");
  await panel.getByRole("button", { name: "Decline" }).click();
  await expect(page.getByTestId("mark-requests")).toHaveCount(0);
  { const x = await saline(page); expect([x.on, x.by, x.lines]).toEqual([false, "demo", []]); }   // nothing changed
  await page.click('.side [data-view="log"]');
  await expect(page.getByTestId("log")).toContainText("declined Anna Example's request to make Saline 0.9% 500 ml a controlled drug");
  // Dr Mia (not the Head Doctor) marks it alone: no witness in the box
  await firstSignInMia(page, mia);
  await openItem(page, "Saline");
  await expect(page.getByTestId("cd-box")).toContainText("You're a doctor: a confirm box asks first.");
  await page.getByTestId("cd-box").getByLabel("Controlled drug").click();
  const c = page.getByTestId("cd-confirm");
  await expect(c.getByLabel("Witness")).toHaveCount(0);
  await expect(c.getByLabel("Witness's password")).toHaveCount(0);
  await expect(c.getByTestId("cd-shelves")).toHaveText("28");
  await c.getByLabel("Your PIN").fill(MIA_PIN);
  await c.getByRole("button", { name: "Yes, make it controlled" }).click();
  await expect(c).toHaveCount(0);
  await expect(page.getByTestId("cd-box").getByLabel("Controlled drug")).toBeChecked();
  expect(await saline(page)).toEqual({ on: true, by: mia.id, note: "", lines: [["opening", 28, mia.id, null]] });
  // and unmarks it alone: a reason, her PIN
  await page.getByTestId("cd-box").getByLabel("Controlled drug").click();
  await c.getByLabel("Your PIN").fill(MIA_PIN);
  await c.getByLabel("Why").fill("Q80 unmark test");
  await c.getByRole("button", { name: "Yes, no longer controlled" }).click();
  await expect(c).toHaveCount(0);
  await expect(page.getByTestId("cd-box").getByLabel("Controlled drug")).not.toBeChecked();
  expect((await saline(page)).note).toBe("Q80 unmark test");
  // Anna, now: "Ask a doctor to make it controlled" again (it is ordinary stock)
  await switchTo(page, "Anna Example");
  await openItem(page, "Saline");
  await expect(page.getByTestId("cd-box").getByTestId("cd-ask")).toHaveText("Ask a doctor to make it controlled");
});

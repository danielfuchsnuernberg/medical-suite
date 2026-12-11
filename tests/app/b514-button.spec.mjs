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

// B514 (Danny, 11 Dec 2026): the switch is a button that says what it does, on the item page and also on the register
test("B514 on the register: a doctor makes a drug ordinary with the button (why and PIN); a nurse only gets 'Ask to make ordinary'", async () => {
  const { page } = await launch(demo(tmp("md-b514-")));
  await signIn(page, "Cara Demo"); await page.waitForSelector(".shell");
  const mia = await addDoctorMia(page);
  await switchTo(page, "Anna Example");                                   // nurse
  await page.click('.side [data-view="cd"]');
  await expect(page.getByTestId("cd-button")).toHaveCount(0);
  await expect(page.getByTestId("cd-ask")).toHaveText("Ask to make ordinary");
  await page.getByTestId("cd-ask").click();
  await expect(page.getByTestId("cd-ask-box")).toContainText("nothing changes until one approves it");
  await page.getByTestId("cd-ask-box").getByRole("button", { name: "Cancel" }).click();
  await firstSignInMia(page, mia);                                        // a doctor who is not the Head Doctor
  await page.click('.side [data-view="cd"]');
  await expect(page.getByTestId("cd-button")).toHaveText("Make ordinary item");
  await page.getByTestId("cd-button").click();
  const c = page.getByTestId("cd-confirm");
  await c.getByLabel("Why").fill("B514 test");
  await c.getByLabel("Your PIN").fill(MIA_PIN);
  await c.getByRole("button", { name: "Yes, no longer controlled" }).click();
  await expect(c).toHaveCount(0);
  await expect(page.getByTestId("former")).toContainText("No longer a controlled drug: B514 test");
  await expect(page.getByTestId("cd-button")).toHaveCount(0);
});

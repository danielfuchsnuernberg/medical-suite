// Final normal-use round, fixer 1 (30 Nov 2026): B358 (a bag row of a drug that waits for the Head Doctor waits by itself), B359
// (Archive in Settings › People and access asks first, naming the person and who is Head Doctor after), B360 (the sign-in pause
// note names the computer), B361 (a Controlled drugs card lists each place once), B362 (at 375 px the REAL DATA tag covers
// nothing). Throwaway data folders in the temporary folder only. Invented names only.
import { test, expect, _electron as electron } from "@playwright/test";
import path from "node:path"; import fs from "node:fs"; import os from "node:os";
import { fileURLToPath } from "node:url";
import { signIn } from "./sign-in.mjs";
import { makeXlsx } from "./xlsx-fixture.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DESKTOP = path.join(path.resolve(HERE, "../.."), "apps/desktop");
const tmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));
const CLEAN = { MD_TEST: "", MD_TRIAL: "", MD_APPDATA: "", MD_USER_DATA: "", MD_TEST_IDLE: "", MD_TEST_FILEVAULT: "", MD_TEST_EMPTY: "", MD_TEST_OFFLINE: "", MD_TEST_CARRY_SHORT: "", MD_TEST_FV_EVERY: "" };
const real = (d) => ({ MD_TEST: "1", MD_TRIAL: "1", MD_USER_DATA: d, MD_TEST_FILEVAULT: "on" });
const demo = (d) => ({ MD_TEST: "1", MD_USER_DATA: d });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let open = [];
test.setTimeout(300000);
test.afterEach(async () => { for (const a of open) await Promise.race([a.close().catch(() => {}), sleep(8000)]); open = []; });
async function launch(env) {
  const app = await electron.launch({ args: [DESKTOP, "-ApplePersistenceIgnoreState", "YES"], env: { ...process.env, TZ: "Pacific/Port_Moresby", ...CLEAN, ...env } });
  open.push(app);
  const page = await app.firstWindow({ timeout: 30000 }); await page.waitForLoadState("domcontentloaded").catch(() => {});
  return { app, page };
}
const signOut = (page) => page.locator(".topbar").getByRole("button", { name: "Sign out" }).click();
const H = ["Items List", "Unit", "Batch", "Expiry", "SOH MAR"];
async function checkList(page, file, sheets) {
  await page.getByTestId("backup-import").getByLabel("Check a stock list (Excel)").setInputFiles({ name: file, mimeType: "application/octet-stream", buffer: Buffer.from(await makeXlsx(sheets)) });
  await page.getByTestId("list-check").getByRole("button", { name: "Prepare loading…" }).click();
  return page.getByTestId("load-preview");
}

test("B358 a bag row of a drug ticked in the Store list (still waiting) shows “controlled drug: waits for the Head Doctor” by itself and waits", async () => {
  const { page } = await launch(demo(tmp("md-fix1-b358-")));
  await signIn(page, "Cara Demo"); await page.waitForSelector(".shell");
  await page.click('.side [data-view="settings"]');
  let d = await checkList(page, "Stock Take B358 (DEMO).xlsx", { "Stock Take (DEMO)": [H, ["Ketamine 50mg/ml B358", "vial", "K-1", "05/2028", 4], ["Gauze B358 (DEMO)", "pk", "G", "05/2028", 9]] });
  await d.getByLabel("Controlled drug: Ketamine 50mg/ml B358 (Stock Take (DEMO))").check();
  await expect(d.getByTestId("load-summary")).toContainText("1 line loads now · 1 waits for a doctor");
  await d.getByTestId("load-go").click(); await expect(d).toHaveCount(0);
  d = await checkList(page, "Bags B358 (DEMO).xlsx", { "Kit 7 (DEMO)": [H, ["Ketamine 50 mg/ml B358", "vial", "K-7", "05/2028", 1], ["Gauze B358 (DEMO)", "pk", "G", "05/2028", 2]] });
  const ket = d.locator('[data-sheet="Kit 7 (DEMO)"] tr[data-row="2"]');
  await expect(ket).toContainText("controlled drug: waits for a doctor");
  await expect(ket.getByRole("checkbox")).toHaveCount(0);                        // not a box to forget: marked by itself
  await expect(d.getByTestId("load-summary")).toContainText("1 line loads now · 1 waits for a doctor");
  await d.getByTestId("load-go").click(); await expect(d).toHaveCount(0);
  const out = await page.evaluate(() => { const door = window.__mdTest.door;
    return { waits: door.records("importwait").filter(w => w.state === "Active").map(w => w.item).sort(),
      ordinary: door.records("line").filter(l => l.state === "Active" && /ketamine/i.test(String(door.get("item", String(l.itemId))?.name))).length }; });
  expect(out).toEqual({ waits: ["Ketamine 50 mg/ml B358", "Ketamine 50mg/ml B358"], ordinary: 0 });
});

test("B359 Archive in People and access asks first, naming the person; for the Head Doctor it says who is Head Doctor after; Cancel keeps everything", async () => {
  const { page } = await launch(demo(tmp("md-fix1-b359-")));
  await signIn(page, "Cara Demo"); await page.waitForSelector(".shell");
  // a second doctor on the list (Dr Ben, the Head Doctor, gives the right)
  await page.evaluate(async () => {
    const t = window.__mdTest; const cara = t.accounts.person("demo-p3"), ben = t.accounts.person("demo-p2");
    const mia = await t.accounts.addPerson(cara, { name: "Dr Mia Second", job: "Doctor", level: "Work" });
    await t.accounts.setProfession(cara, mia.id, "Doctor");
    await t.accounts.setMedicalCode(t.accounts.person(mia.id), "DEMO-MD-0002");
    await t.register.grant(ben, mia.id);
  });
  await page.click('.side [data-view="settings"]');
  const people = page.getByTestId("people-access");
  await people.locator('tr[data-person="demo-p2"]').getByRole("button", { name: "Archive" }).click();
  let box = page.getByTestId("confirm-archive");
  await expect(box).toContainText("Archive Dr Ben Sample?");
  await expect(box).toContainText("Dr Ben Sample can't sign in any more");
  await expect(box.getByTestId("archive-head")).toHaveText("Dr Ben Sample is the Head Doctor. After this, Dr Mia Second is Head Doctor.");
  await box.getByRole("button", { name: "Cancel" }).click();
  await expect(box).toHaveCount(0);
  expect(await page.evaluate(() => ({ state: window.__mdTest.accounts.person("demo-p2").state, heads: window.__mdTest.register.heads().map(p => p.name) }))).toEqual({ state: "Active", heads: ["Dr Ben Sample"] });
  // someone who isn't a doctor: the box, no Head Doctor line; Archive archives
  await people.locator('tr[data-person="demo-p4"]').getByRole("button", { name: "Archive" }).click();
  box = page.getByTestId("confirm-archive");
  await expect(box).toContainText("Archive Dina Test?");
  await expect(box.getByTestId("archive-head")).toHaveCount(0);
  await box.getByRole("button", { name: "Archive Dina Test" }).click();
  await expect(box).toHaveCount(0);
  await expect(page.getByText("Dina Test archived.")).toBeVisible();
  expect(await page.evaluate(() => window.__mdTest.accounts.person("demo-p4").state)).toBe("Archived");
});

test("B360 a sign-in pause on this computer says “on this computer” on Home", async () => {
  const { page } = await launch(real(tmp("md-fix1-b360-")));
  await page.waitForSelector('[data-testid="setup"]', { timeout: 30000 });
  await page.getByLabel("Your name").fill("Mara Example"); await page.getByLabel("New password", { exact: true }).fill("pass-12345"); await page.getByLabel("New password again").fill("pass-12345");
  await page.getByRole("button", { name: "Set up and sign in" }).click(); await page.waitForSelector(".shell");
  await page.waitForFunction(() => window.__mdTest && window.__mdTest.door);
  const pia = await page.evaluate(async () => {
    const t = window.__mdTest; const me = t.accounts.person(t.accounts.people().find(p => p.name === "Mara Example").id);
    const p = await t.accounts.addPerson(me, { name: "Pia Example", job: "Nurse", level: "Work" });
    const code = await t.accounts.giveOneTime(me, p.id);
    await t.accounts.setOwnPassword(p.id, code, "pia-pass-123", "pia-pass-123");   // Pia's own password
    return { id: p.id };
  });
  // five wrong passwords for Pia on this computer; Mara lifts the pause
  await signOut(page);
  await page.evaluate(async (id) => { for (let i = 0; i < 5; i++) await window.__mdTest.accounts.signIn(id, "wrong-" + i); }, pia.id);
  await page.evaluate(async (id) => { const t = window.__mdTest; await t.accounts.liftPause(t.accounts.person(t.accounts.people().find(p => p.name === "Mara Example").id), id); }, pia.id);
  await signIn(page, "Pia Example", "pia-pass-123"); await page.waitForSelector(".shell");
  await expect(page.getByTestId("home-signin-alert")).toContainText("signing in as you was paused for 15 minutes on this computer.");
});

test("B361 a Controlled drugs card lists a place once, also with two lots there", async () => {
  const { page } = await launch(demo(tmp("md-fix1-b361-")));
  await signIn(page, "Dr Ben Sample"); await page.waitForSelector(".shell");
  const id = await page.evaluate(async () => {
    const t = window.__mdTest; const cara = t.accounts.person("demo-p3"), ben = t.accounts.person("demo-p2");
    const it = await t.inventory.addItem(ben, { name: "Ketamine B361 (DEMO)", locationId: "demo-l0", qty: 2, unit: "vial" });
    await t.inventory.addLine(ben, it, "demo-l0", { qty: 1, lot: "K-2", expiry: "2028-05-01", required: "" });
    await t.inventory.addLine(ben, it, "demo-l1", { qty: 1, lot: "K-3", expiry: "2028-05-01", required: "" });
    await t.register.setControlled(ben, it, true, { witness: "demo-p4", myPin: "1234", witnessPw: "demo" });
    return it;
  });
  await page.click('.side [data-view="cd"]');
  const card = page.locator(`.cdcard[data-drug="${id}"]`);
  await expect(card).toContainText("4 vial");
  await expect(card.locator(".bal small")).toHaveText("vial · Store (main), Bag 1 (adult)");
});

test("B362 at 375 px the REAL DATA tag never covers the Home cards (scrolled to the end)", async () => {
  const { app, page } = await launch(real(tmp("md-fix1-b362-")));
  await page.waitForSelector('[data-testid="setup"]', { timeout: 30000 });
  await page.getByLabel("Your name").fill("Mara Example"); await page.getByLabel("New password", { exact: true }).fill("pass-12345"); await page.getByLabel("New password again").fill("pass-12345");
  await page.getByRole("button", { name: "Set up and sign in" }).click(); await page.waitForSelector(".shell");
  await expect(page.getByTestId("trial-stripe")).toHaveCount(1);
  await app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows()[0]; w.setMinimumSize(300, 300); w.setContentSize(375, 860); });
  await page.waitForFunction(() => window.innerWidth <= 400);
  const hits = await page.evaluate(async () => {
    const c = document.querySelector(".content"); c.scrollTop = c.scrollHeight; await new Promise(r => setTimeout(r, 200));
    const out = [];
    for (const el of c.querySelectorAll("button, a, .appcard")) {
      const r = el.getBoundingClientRect(); if (r.width < 4 || r.height < 4 || r.bottom <= 0 || r.top >= innerHeight) continue;
      for (const [x, y] of [[r.right - 6, r.bottom - 4], [r.left + r.width / 2, r.bottom - 4]]) {
        if (y >= innerHeight || x >= innerWidth || y < 8) continue;   // the 4 px red line at the very top is not the tag
        const at = document.elementFromPoint(x, y);
        if (at && !el.contains(at) && at.closest(".trial-stripe")) out.push(el.textContent.trim().slice(0, 30));
      }
    }
    return out;
  });
  expect(hits).toEqual([]);
});

// Final normal-use round 2, fixer (30 Nov 2026): B366 (Home warns about an archived bag that still holds stock; restoring the bag brings
// its stock lines back), B367 (One-time password asks first when the person has her own password on this computer), B368 (at desktop
// width the REAL DATA tag covers no control), B369 (at most 3 messages on screen). The two-Mac part of B366 is in the unit tests
// (packages/store/test/final-b366.test.ts). Throwaway data folders in the temporary folder only. Invented names only.
import { test, expect, _electron as electron } from "@playwright/test";
import path from "node:path"; import fs from "node:fs"; import os from "node:os";
import { fileURLToPath } from "node:url";
import { signIn } from "./sign-in.mjs";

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
async function setUpReal(page) {
  await page.waitForSelector('[data-testid="setup"]', { timeout: 30000 });
  await page.getByLabel("Your name").fill("Mara Example"); await page.getByLabel("New password", { exact: true }).fill("pass-12345"); await page.getByLabel("New password again").fill("pass-12345");
  await page.getByRole("button", { name: "Set up and sign in" }).click(); await page.waitForSelector(".shell");
  await page.waitForFunction(() => window.__mdTest && window.__mdTest.door);
}

test("B366 Home: a bag archived while it still holds stock is named for Management (and for a controlled drug the Head Doctor); Restore brings its stock lines back", async () => {
  const { page } = await launch(demo(tmp("md-fix2-b366-")));
  await signIn(page, "Cara Demo"); await page.waitForSelector(".shell");
  const ids = await page.evaluate(async () => {
    const t = window.__mdTest; const cara = t.accounts.person("demo-p3"), ben = t.accounts.person("demo-p2");
    const bag = await t.settings.add(cara, "bag", "Bag 9 (DEMO)");
    const para = await t.inventory.addItem(ben, { name: "Zincolin B366 (DEMO)", locationId: bag, qty: 5, unit: "tab" });
    const ket = await t.inventory.addItem(ben, { name: "Ketamine B366 (DEMO)", locationId: bag, qty: 2, unit: "vial" });
    await t.register.setControlled(ben, ket, true, { witness: "demo-p4", myPin: "1234", witnessPw: "demo" });
    const line = t.door.records("line").find(l => l.itemId === para).id;
    // what another computer's archive left after syncing (B366): the bag archived, its ordinary line archived with stock
    await t.door.apply({ recordType: "line", recordId: line, op: "archive", data: {}, by: "demo-p3" });
    await t.door.apply({ recordType: "location", recordId: bag, op: "archive", data: {}, by: "demo-p3" });
    await t.accounts.setLevel(cara, "demo-p2", "Work");   // Dr Ben: Head Doctor, not Management
    return { bag, line };
  });
  await page.click('.side [data-view="home"]');
  const warn = page.getByTestId("home-archived-held");
  await expect(warn).toHaveCount(1);
  await expect(warn).toContainText("Bag 9 (DEMO) is archived but still holds 5 tab Zincolin B366 (DEMO), 2 vial Ketamine B366 (DEMO).");
  // the Head Doctor (not Management): the controlled drug only
  await signOut(page); await signIn(page, "Dr Ben Sample"); await page.waitForSelector(".shell");
  await expect(page.getByTestId("home-archived-held")).toContainText("Bag 9 (DEMO) is archived but still holds 2 vial Ketamine B366 (DEMO).");
  await expect(page.getByTestId("home-archived-held")).not.toContainText("Zincolin");
  // a nurse: nothing
  await signOut(page); await signIn(page, "Anna Example"); await page.waitForSelector(".shell");
  await expect(page.getByTestId("today")).toBeVisible();
  await expect(page.getByTestId("home-archived-held")).toHaveCount(0);
  // Management restores the bag: its line holding stock comes back, the warning goes
  await signOut(page); await signIn(page, "Cara Demo"); await page.waitForSelector(".shell");
  await page.click('.side [data-view="settings"]');
  const bags = page.getByTestId("list-bag");
  await bags.getByLabel("Show archived bags").check();
  await bags.locator(`li[data-entry="${ids.bag}"]`).getByRole("button", { name: "Restore" }).click();
  await expect(bags.locator(`li[data-entry="${ids.bag}"]`)).not.toHaveClass(/archived/);
  expect(await page.evaluate((id) => window.__mdTest.door.get("line", id).state, ids.line)).toBe("Active");
  await page.click('.side [data-view="home"]');
  await expect(page.getByTestId("today")).toBeVisible();
  await expect(page.getByTestId("home-archived-held")).toHaveCount(0);
});

test("B367 One-time password for someone with her own password here asks first; Cancel changes nothing; someone without one gets it at once", async () => {
  const { page } = await launch(real(tmp("md-fix2-b367-")));
  await setUpReal(page);
  const ids = await page.evaluate(async () => {
    const t = window.__mdTest; const me = t.accounts.person(t.accounts.people().find(p => p.name === "Mara Example").id);
    const pia = await t.accounts.addPerson(me, { name: "Pia Example", job: "Nurse", level: "Work" });
    const code = await t.accounts.giveOneTime(me, pia.id);
    await t.accounts.setOwnPassword(pia.id, code, "pia-pass-123", "pia-pass-123");   // Pia's own password
    const olli = await t.accounts.addPerson(me, { name: "Olli Example", job: "Nurse", level: "Work" });
    return { pia: pia.id, olli: olli.id };
  });
  await page.click('.side [data-view="settings"]');
  const people = page.getByTestId("people-access");
  const piaRow = people.locator(`tr[data-person="${ids.pia}"]`);
  await expect(piaRow).toContainText("Own password");
  await piaRow.getByRole("button", { name: "One-time password" }).click();
  let box = page.getByTestId("confirm-one-time");
  await expect(box).toContainText("Give Pia Example a one-time password?");
  await expect(box).toContainText("Pia Example's own password on this computer stops working; Pia Example chooses a new one at the next sign-in.");
  await box.getByRole("button", { name: "Cancel" }).click();
  await expect(box).toHaveCount(0);
  await expect(page.getByTestId("one-time")).toHaveCount(0);
  await expect(piaRow).toContainText("Own password");
  expect(await page.evaluate((id) => window.__mdTest.accounts.passwordState(window.__mdTest.accounts.person(id)), ids.pia)).toBe("own");
  // asked again and given: the box says her own password stopped working
  await piaRow.getByRole("button", { name: "One-time password" }).click();
  box = page.getByTestId("confirm-one-time");
  await box.getByRole("button", { name: "Give a one-time password" }).click();
  await expect(page.getByTestId("one-time")).toContainText("One-time password for Pia Example on this computer:");
  await expect(page.getByTestId("one-time-own-gone")).toHaveText("Pia Example's own password on this computer no longer works.");
  await page.getByTestId("one-time").getByRole("button", { name: "Done" }).click();
  await expect(piaRow).toContainText("One-time, not used yet");
  // Olli has no password here: no question, the password at once
  await people.locator(`tr[data-person="${ids.olli}"]`).getByRole("button", { name: "One-time password" }).click();
  await expect(page.getByTestId("confirm-one-time")).toHaveCount(0);
  await expect(page.getByTestId("one-time")).toContainText("One-time password for Olli Example on this computer:");
  await expect(page.getByTestId("one-time-own-gone")).toHaveCount(0);
});

test("B368 at 1400 px the REAL DATA tag covers no button, whatever is scrolled to the bottom (Settings, a long page)", async () => {
  const { app, page } = await launch(real(tmp("md-fix2-b368-")));
  await setUpReal(page);
  await page.evaluate(async () => {
    const t = window.__mdTest; const me = t.accounts.person(t.accounts.people().find(p => p.name === "Mara Example").id);
    for (const n of ["Ada", "Ben", "Cy", "Dee", "Eli", "Fay"]) await t.accounts.addPerson(me, { name: `${n} Example`, job: "Nurse", level: "Work" });
  });
  await app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows()[0]; w.setContentSize(1400, 860); });
  await page.waitForFunction(() => window.innerWidth >= 1300);
  await page.click('.side [data-view="settings"]');
  await expect(page.getByTestId("people-access")).toBeVisible();
  await expect(page.getByTestId("trial-stripe")).toHaveCount(1);
  const out = await page.evaluate(async () => {
    const c = document.querySelector(".content"); const hits = []; let tried = 0;
    const els = [...c.querySelectorAll("button, a, input, select")].filter(el => { const r = el.getBoundingClientRect(); return r.width >= 4 && r.height >= 4 && r.right > innerWidth - 260; });
    for (const el of els) {
      el.scrollIntoView({ block: "end" }); await new Promise(r => requestAnimationFrame(() => r()));
      const r = el.getBoundingClientRect(); tried++;
      for (const x of [r.right - 4, r.right - 30, r.left + r.width / 2]) for (const y of [r.bottom - 3, r.bottom - 9, r.bottom - 15, r.top + r.height / 2]) {
        if (y >= innerHeight || x >= innerWidth || y < 0) continue;
        const at = document.elementFromPoint(x, y);
        if (at && !el.contains(at) && at.closest(".trial-stripe")) { hits.push((el.textContent || el.getAttribute("aria-label") || el.tagName).trim().slice(0, 30)); break; }
      }
    }
    return { tried, hits: [...new Set(hits)] };
  });
  expect(out.tried).toBeGreaterThan(5);
  expect(out.hits).toEqual([]);
});

test("B369 many messages in a row: at most 3 on screen, the newest ones", async () => {
  const { page } = await launch(demo(tmp("md-fix2-b369-")));
  await signIn(page, "Cara Demo"); await page.waitForSelector(".shell");
  const ids = await page.evaluate(async () => {
    const t = window.__mdTest; const cara = t.accounts.person("demo-p3"); const out = [];
    for (const n of ["Ivo", "Jan", "Kim", "Lou", "Max"]) out.push((await t.accounts.addPerson(cara, { name: `${n} Toast`, job: "Nurse", level: "Work" })).id);
    return out;
  });
  await page.click('.side [data-view="settings"]');
  const people = page.getByTestId("people-access");
  for (const id of ids) {
    await people.locator(`tr[data-person="${id}"]`).getByRole("button", { name: "Archive" }).click();
    await page.getByTestId("confirm-archive").getByRole("button", { name: /^Archive / }).click();
  }
  await expect(page.getByTestId("toast").last()).toHaveText("Max Toast archived.");
  const shown = await page.getByTestId("toast").allTextContents();
  expect(shown).toEqual(["Kim Toast archived.", "Lou Toast archived.", "Max Toast archived."]);
});

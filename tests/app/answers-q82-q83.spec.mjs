// Q82 = A, Q83 = A (Danny, 1 Dec 2026; B415–B417): the item page's Edit item (name, category, unit); ticking several items in the
// Items list and putting them in one category; a controlled drug edited only by a doctor (any doctor, with her PIN), its register
// showing the earlier name; a nurse sees no Edit on a controlled drug. Throwaway DEMO data folders only. Invented names only.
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

const openFromItems = async (page, name) => { await page.click('.side [data-view="items"]'); await page.getByTestId("items").locator(".rowlink", { hasText: name }).first().click(); };
const item = (page, id) => page.evaluate((id) => { const i = window.__mdTest.door.get("item", id); return { name: i.name, cat: i.categoryId ?? null, unit: i.unit ?? "" }; }, id);

test("Q82 a nurse corrects an item's name, category and unit; refused names say why; she ticks several items and puts them in one category; no Edit on a controlled drug", async () => {
  const { page } = await launch(demo(tmp("md-q82-")));
  await signIn(page, "Anna Example"); await page.waitForSelector(".shell");
  await openFromItems(page, "Gauze 10×10 cm");
  await page.getByTestId("edit-item").click();
  const dlg = page.getByTestId("item-edit");
  await expect(dlg.getByTestId("my-pin")).toHaveCount(0);               // ordinary item: no PIN
  await dlg.getByLabel("Item name").fill("Bandage 8 cm");                // another item's name
  await dlg.getByRole("button", { name: "Save" }).click();
  await expect(dlg.getByTestId("refusal")).toContainText("Another item is already called “Bandage 8 cm”. Nothing was changed.");
  await dlg.getByLabel("Item name").fill("Morphine 10 mg/ml demo");      // the controlled drug written another way
  await dlg.getByRole("button", { name: "Save" }).click();
  await expect(dlg.getByTestId("refusal")).toContainText("is the controlled drug");
  await dlg.getByLabel("Item name").fill("Gauze swab 10×10 cm");
  await dlg.getByLabel("Item category").selectOption({ label: "Trauma" });
  await dlg.getByLabel("Item unit").fill("packet");
  await dlg.getByRole("button", { name: "Save" }).click();
  await expect(dlg).toHaveCount(0);
  await expect(page.getByText("Gauze swab 10×10 cm saved.")).toBeVisible();
  await expect(page.getByTestId("item-page").locator("h2").first()).toHaveText("Gauze swab 10×10 cm");
  await expect(page.getByTestId("item-page")).toContainText("Trauma · counted in packet");
  expect(await item(page, "demo-i1")).toEqual({ name: "Gauze swab 10×10 cm", cat: "cat-trauma", unit: "packet" });
  // the controlled drug: no Edit for a nurse
  await openFromItems(page, "Morphine 10 mg/ml (demo)");
  await expect(page.getByTestId("item-page")).toBeVisible();
  await expect(page.getByTestId("edit-item")).toHaveCount(0);
  // Items list: tick three (one is the controlled drug), put them in PPE
  await page.click('.side [data-view="items"]');
  const list = page.getByTestId("items");
  await expect(page.getByTestId("bulk-category")).toHaveCount(0);
  for (const n of ["Gauze swab 10×10 cm", "Bandage 8 cm", "Morphine 10 mg/ml (demo)"]) await list.getByLabel("Tick " + n, { exact: true }).check();
  const bar = page.getByTestId("bulk-category");
  await expect(bar).toContainText("3 ticked");
  await bar.getByLabel("Put ticked items in category").selectOption({ label: "PPE" });
  await bar.getByRole("button", { name: "Put 3 in category" }).click();
  await expect(page.getByText("2 items put in “PPE”. 1 controlled drug was left out: a doctor changes it on the item's page.")).toBeVisible();
  await expect(bar).toHaveCount(0);
  expect((await item(page, "demo-i1")).cat).toBe("cat-ppe");
  expect((await item(page, "demo-i7")).cat).toBe("cat-ppe");
  expect((await item(page, "demo-i5")).cat).toBe("cat-controlled-drugs");
  // tick all shown, then untick all
  await list.getByLabel("Tick all shown items").check();
  await expect(page.getByTestId("bulk-category")).toBeVisible();
  await page.getByTestId("bulk-category").getByRole("button", { name: "Untick all" }).click();
  await expect(page.getByTestId("bulk-category")).toHaveCount(0);
  // Activity names the changes
  await page.click('.side [data-view="log"]');
  await expect(page.getByTestId("log")).toContainText("Gauze swab 10×10 cm");
  await page.screenshot({ path: process.env.Q82_SHOT || "/dev/null" }).catch(() => {});
});

test("Q83 Dr Mia (not the Head Doctor) renames the controlled drug with her PIN; a wrong PIN changes nothing; the register shows the earlier name", async () => {
  const { page } = await launch(demo(tmp("md-q83-")));
  await signIn(page, "Cara Demo"); await page.waitForSelector(".shell");
  const mia = await addDoctorMia(page);
  await firstSignInMia(page, mia);
  await openFromItems(page, "Morphine 10 mg/ml (demo)");
  await page.getByTestId("edit-item").click();
  const dlg = page.getByTestId("item-edit");
  await expect(dlg).toContainText("Edit controlled drug");
  await dlg.getByLabel("Item name").fill("Morphine sulfate 10 mg/ml (demo)");
  await expect(dlg.getByRole("button", { name: "Save" })).toBeDisabled();   // her PIN first
  await dlg.getByLabel("Your PIN").fill("000000");
  await dlg.getByRole("button", { name: "Save" }).click();
  await expect(dlg.getByTestId("refusal")).toBeVisible();
  expect((await item(page, "demo-i5")).name).toBe("Morphine 10 mg/ml (demo)");
  await dlg.getByLabel("Your PIN").fill(MIA_PIN);
  await dlg.getByRole("button", { name: "Save" }).click();
  await expect(dlg).toHaveCount(0);
  await expect(page.getByText("Morphine sulfate 10 mg/ml (demo) saved. The register shows its earlier name too.")).toBeVisible();
  expect((await item(page, "demo-i5")).name).toBe("Morphine sulfate 10 mg/ml (demo)");
  await page.click('.side [data-view="cd"]');
  await page.locator('.cdcard[data-drug="demo-i5"]').click();
  await expect(page.getByTestId("earlier-names")).toHaveText("Earlier name: Morphine 10 mg/ml (demo)");
});

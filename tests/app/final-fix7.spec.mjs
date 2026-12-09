// Final normal-use round 6, fixer (1 Dec 2026): the screens of B393–B397 and B401 (the store sides: packages/store/test/final-b393…b402.test.ts).
// B393 a setting changed on another computer while the Settings form is open survives a save there; B394 the emptied expired lot is not
// in Soonest to expire, and archiving it passes the bag's required amount to the other lot's line (the toast says so); B395 Count tells two
// lines of one item without lot numbers apart (expiry, and each box its own label); B396 the controlled-drug count box and its answer name
// the lot and what the place holds in all; B397 Activity names the computer a one-time password was given on; B401 the "make it controlled"
// box says first that a line is below zero, with a button to that place's Count. DEMO data (two computers: this one and "test-pc"),
// throwaway data folders in the temporary folder only. Invented names only.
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
const dirs = [];
test.setTimeout(240000);
// B426: a copy that doesn't close within 8 s (a question on screen) is stopped, so nothing stays open after the run
test.afterEach(async () => { for (const a of open) { const done = await Promise.race([a.close().then(() => true, () => true), sleep(8000).then(() => false)]); if (!done) try { a.process().kill("SIGKILL"); } catch { /* already gone */ } } open = []; });
test.afterAll(() => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); });
async function launch(who = "Cara Demo") {
  const d = tmp("md-fix7-"); dirs.push(d);
  const app = await electron.launch({ args: [DESKTOP, "-ApplePersistenceIgnoreState", "YES"], env: { ...process.env, TZ: "Pacific/Port_Moresby", ...CLEAN, ...demo(d) } });
  open.push(app);
  const page = await app.firstWindow({ timeout: 30000 }); await page.waitForLoadState("domcontentloaded").catch(() => {});
  await signIn(page, who); await page.waitForSelector(".shell");
  return page;
}
const view = (page, v) => page.click(`.side [data-view="${v}"]`);

test("B393 a night shift saved on the other computer while Cara's form is open survives her save; Activity credits her only with the day shift", async () => {
  const page = await launch("Cara Demo");
  await view(page, "settings");
  await page.getByLabel("Day shift").fill("06:00-18:00");
  // meanwhile Dr Ben saves a new night shift on the other computer; it arrives while the form is open
  await page.evaluate(async () => { const t = window.__mdTest; await t.otherApplies({ recordType: "settings", recordId: "base", op: "set", data: { nightShift: "18:00–06:00" }, by: "demo-p2" }); await t.door.sync(); });
  await expect(page.getByLabel("Night shift")).toHaveValue("18:00–06:00");   // the field she didn't touch follows
  await expect(page.getByLabel("Day shift")).toHaveValue("06:00-18:00");    // what she typed stays
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByTestId("saved")).toBeVisible();
  const r = await page.evaluate(() => { const t = window.__mdTest; const b = t.settings.base();
    const mine = t.door.log().filter(e => e.recordType === "settings" && e.op === "set" && e.by === "demo-p3").map(e => e.changes.map(c => c.field));
    return { day: b.dayShift, night: b.nightShift, mine }; });
  expect(r).toEqual({ day: "06:00–18:00", night: "18:00–06:00", mine: [["dayShift"]] });
});

test("B394 the emptied expired lot is not under Soonest to expire; archiving it keeps Bag 2's required 3 on the other lot's line", async () => {
  const page = await launch("Anna Example");
  const id = await page.evaluate(async () => {
    const t = window.__mdTest; const s = (p) => t.door.apply({ ...p, by: "demo-p1" });
    const item = (await s({ recordType: "item", op: "create", data: { name: "Adrenaline (B394)", unit: "amp", controlled: false } })).recordId;
    const old = (await s({ recordType: "line", op: "create", data: { itemId: item, locationId: "demo-l2", qty: 0, required: 3, lot: "AD-7", expiry: "2026-01-20" } })).recordId;
    const neu = (await s({ recordType: "line", op: "create", data: { itemId: item, locationId: "demo-l2", qty: 2, required: null, lot: "AD-8", expiry: "2027-12-01" } })).recordId;
    return { item, old, neu };
  });
  await view(page, "overview");
  await expect(page.getByTestId("soonest").locator(`[data-line="${id.old}"]`)).toHaveCount(0);
  await view(page, "items");
  await page.locator(`[data-item="${id.item}"]`).click();
  await page.locator(`[data-line="${id.old}"]`).getByRole("button", { name: "Archive" }).click();
  await page.getByTestId("confirm").getByRole("button", { name: "Archive line" }).click();   // D6.3: asks first
  await expect(page.getByText("Line archived. Bag 2 (child) still has to carry 3: the required amount moved to its other line (lot AD-8).")).toBeVisible();
  await expect(page.locator(`[data-line="${id.neu}"]`)).toContainText("required 3");
  await expect(page.locator(`[data-line="${id.neu}"] [data-stock]`)).toHaveText("Below required");
});

test("B395 Count tells two lines of one item without lot numbers apart, and each box has its own label", async () => {
  const page = await launch("Anna Example");
  const id = await page.evaluate(async () => {
    const t = window.__mdTest; const s = (p) => t.door.apply({ ...p, by: "demo-p1" });
    const item = (await s({ recordType: "item", op: "create", data: { name: "Cannula 20G (B395)", unit: "pc", controlled: false } })).recordId;
    const a = (await s({ recordType: "line", op: "create", data: { itemId: item, locationId: "demo-l1", qty: 3, required: 5, lot: "", expiry: "2028-04-01" } })).recordId;
    const b = (await s({ recordType: "line", op: "create", data: { itemId: item, locationId: "demo-l1", qty: 2, required: null, lot: "", expiry: "2029-06-01" } })).recordId;
    return { a, b };
  });
  await view(page, "count");
  await page.getByLabel("Place to count").selectOption({ label: "Bag 1 (adult)" });
  await expect(page.locator(`[data-line="${id.a}"] .lot`)).toHaveText("No lot number · exp 1 Apr 2028");
  await expect(page.locator(`[data-line="${id.b}"] .lot`)).toHaveText("No lot number · exp 1 Jun 2029");
  await page.getByLabel("Counted Cannula 20G (B395), no lot number, expires 1 Apr 2028", { exact: true }).fill("3");
  await page.getByLabel("Counted Cannula 20G (B395), no lot number, expires 1 Jun 2029", { exact: true }).fill("1");
  await expect(page.locator(`[data-line="${id.b}"] [data-testid="diff"]`)).toHaveText("-1");
  await expect(page.locator(`[data-line="${id.a}"] [data-testid="diff"]`)).toHaveText("same");
  // B426: empty the boxes again, as a nurse would before closing; typed counts would make closing ask "Counts not saved yet"
  for (const l of ["expires 1 Apr 2028", "expires 1 Jun 2029"]) await page.getByLabel(`Counted Cannula 20G (B395), no lot number, ${l}`, { exact: true }).fill("");
});

test("B396 the controlled-drug count box and its answer name the lot and what the place holds in all", async () => {
  const page = await launch("Dr Ben Sample");
  // a delivery of 2 without a lot number, received through the register: a second Morphine line in the Store
  const other = await page.evaluate(async () => { const t = window.__mdTest;
    await t.register.receive(t.accounts.person("demo-p2"), { itemId: "demo-i5", locationId: "demo-l0", qty: 2, witness: "demo-p4", witnessPw: "demo", reason: "delivery", lot: "", expiry: "2027-09-01", myPin: "1234" });
    return t.door.records("line").find(l => l.itemId === "demo-i5" && l.locationId === "demo-l0" && l.id !== "demo-s7").id; });
  await view(page, "count");
  await page.getByLabel("Place to count").selectOption({ label: "Store (main)" });
  await expect(page.locator(`[data-line="${other}"] .lot`)).toHaveText("No lot number · exp 1 Sep 2027");
  await page.locator('[data-line="demo-s7"]').getByTestId("cd-count-btn").click();
  const box = page.getByTestId("cd-count-box");
  await expect(box).toContainText("Count: Morphine 10 mg/ml (demo) lot M-3 in Store (main)");
  await expect(box.getByTestId("cd-count-says")).toContainText("The register says 5 of lot M-3 here. Store (main) holds 7 in all: the other line is counted on its own row.");
  await box.getByLabel("Counted").fill("4");
  await box.getByLabel("Witness", { exact: true }).selectOption({ label: "Dina Test" });
  await box.getByLabel("What the count found").fill("1 ampoule broken");
  await box.getByLabel("Witness's password").fill("demo");
  await box.getByLabel("Your PIN").fill("1234");
  await box.getByRole("button", { name: "Save the count" }).click();
  await expect(box).toHaveCount(0);
  await expect(page.getByText("Correction written in the register: Morphine 10 mg/ml (demo) lot M-3 in Store (main) is now 4 (-1); Store (main) still holds 6 in all.")).toBeVisible();
});

test("B397 Activity names the computer a one-time password was given on, and which computer was set up", async () => {
  const page = await launch("Cara Demo");
  await page.evaluate(async () => {
    const t = window.__mdTest;
    await t.otherApplies({ recordType: "event", op: "create", data: { what: "one-time password given", personId: "demo-p4" }, by: "demo-p3" });
    await t.otherApplies({ recordType: "event", op: "create", data: { what: "this computer set up", personId: "demo-p3" }, by: "demo-p3" });
    await t.door.sync();
  });
  await view(page, "log");
  const log = page.locator(".settings, .log, main").first();
  await expect(page.getByText(/gave Dina Test a one-time password on Cara Demo's other computer/)).toBeVisible();
  await expect(page.getByText(/set up Cara Demo's other computer/)).toBeVisible();
  await expect(log).not.toContainText("a one-time password on this computer");
});

test("B401 making an item with a line below zero controlled says first to count it, with a button to that Count", async () => {
  const page = await launch("Dr Ben Sample");
  await page.evaluate(() => window.__mdTest.door.apply({ recordType: "line", recordId: "demo-s9", op: "delta", data: { field: "qty", by: -9 }, by: "demo-p2" }));
  const where = await page.evaluate(() => { const t = window.__mdTest; const l = t.door.get("line", "demo-s9"); return { item: l.itemId, place: String(t.door.get("location", l.locationId).name), qty: Number(l.qty) }; });
  expect(where.qty).toBeLessThan(0);
  await view(page, "items");
  await page.locator(`[data-item="${where.item}"]`).click();
  await page.getByTestId("cd-box").getByLabel("Controlled drug").click();
  const box = page.getByTestId("cd-confirm");
  await expect(box.getByTestId("cd-below-zero")).toContainText(`has a line below zero in ${where.place}: count it first, then mark it controlled.`);
  await box.getByRole("button", { name: `Count ${where.place}` }).click();
  await expect(box).toHaveCount(0);
  await expect(page.getByLabel("Place to count")).toHaveValue(await page.evaluate(() => window.__mdTest.door.get("line", "demo-s9").locationId));
});

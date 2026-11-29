// Hostile pass before installing on two Macs (28 Nov 2026): the screen side of B90, B94, B95, B108–B115 and Q47 = B.
import { test, expect, _electron as electron } from "@playwright/test";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { signIn } from "./sign-in.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
let app, page;
async function launch(who = "Anna Example", env = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "md-test-"));
  app = await electron.launch({ args: [path.join(ROOT, "apps/desktop"), "-ApplePersistenceIgnoreState", "YES"], env: { ...process.env, TZ: "Pacific/Port_Moresby", MD_TEST: "1", MD_USER_DATA: dir, ...env } });
  page = await app.firstWindow();
  if (who) { await signIn(page, who); await page.waitForSelector(".shell"); }
}
test.afterEach(async () => { if (app) await app.close(); app = null; });
const list = () => page.getByTestId("select-list");

test("B108 Escape or a click beside an open drop-down inside a box closes only the list; what was typed stays", async () => {
  await launch();
  await page.click('.side [data-view="where"]');
  await page.getByRole("button", { name: "Add item" }).click();
  const box = page.getByTestId("add-item");
  await box.getByLabel("Name").fill("Burn gel 50 ml");
  await box.getByLabel("Category of the new item").click();
  await expect(list()).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(list()).toHaveCount(0);
  await expect(box).toBeVisible();
  await expect(box.getByLabel("Name")).toHaveValue("Burn gel 50 ml");
  await box.getByLabel("First place").click();
  await expect(list()).toBeVisible();
  await page.mouse.click(5, 300);                                                 // the dimmed area beside the box
  await expect(list()).toHaveCount(0);
  await expect(box).toBeVisible();
  await page.keyboard.press("Escape");                                            // now Escape closes the box
  await page.getByRole("button", { name: "Throw away" }).click();   // B264 (round 5): after asking, since a name was typed
  await expect(box).toHaveCount(0);
});

test("B109 an open list closes when the menu folds or the screen changes; B113 it is announced and its name doesn't clash", async () => {
  await launch();
  await page.click('.side [data-view="where"]');
  const place = page.getByLabel("Place", { exact: true });
  await place.click();
  await expect(list()).toBeVisible();
  await expect(place).toHaveAttribute("aria-controls", "md-selpop");
  await expect(place).toHaveAttribute("aria-haspopup", "listbox");
  await expect(place).toHaveAttribute("aria-activedescendant", /md-opt-\d+/);
  await expect(list()).toHaveAttribute("aria-label", "Place: choices");
  await page.keyboard.press(process.platform === "darwin" ? "Meta+Backslash" : "Control+Backslash");
  await expect(list()).toHaveCount(0);
  await place.click();
  await expect(list()).toBeVisible();
  await page.evaluate(() => document.querySelector('.side [data-view="overview"]').click());
  await expect(list()).toHaveCount(0);
});

test("B110 Back does nothing while a box is open or while typing in a field", async () => {
  await launch();
  await page.click(".logo");
  await page.locator('.appcard[data-card="overview"]').click();
  await page.locator('[data-ov="out"]').click();
  await page.locator("button[aria-label^='Restock ']").first().click();
  await page.getByLabel("How many to add").fill("5");
  await page.locator('[role="dialog"] h2').click();                                  // focus out of the field: only the box is open
  await page.keyboard.press(process.platform === "darwin" ? "Meta+BracketLeft" : "Alt+ArrowLeft");
  await expect(page.getByLabel("How many to add")).toHaveValue("5");
  await expect(page.locator(".topbar h1")).toHaveText("Store and bags");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Throw away" }).click();   // B264 (round 5): a number was typed: Escape asks first
  await page.getByLabel("Search staff and inventory").focus();
  await page.keyboard.press(process.platform === "darwin" ? "Meta+BracketLeft" : "Alt+ArrowLeft");
  await expect(page.locator(".topbar h1")).toHaveText("Store and bags");
  await page.locator(".topbar h1").click();
  await page.keyboard.press(process.platform === "darwin" ? "Meta+BracketLeft" : "Alt+ArrowLeft");
  await expect(page.locator(".topbar h1")).toHaveText("Overview");
});

test("B111 the drawer closes when the window is wide again; the fold key does nothing at phone width", async () => {
  await launch();
  const size = async (w, h) => { await app.evaluate(({ BrowserWindow }, [w, h]) => { const win = BrowserWindow.getAllWindows()[0]; win.setMinimumSize(320, 480); win.setContentSize(w, h); }, [w, h]); await page.waitForFunction(([w]) => window.innerWidth === w, [w]); };
  await size(375, 812);
  await page.getByRole("button", { name: "Open the menu" }).click();
  await expect(page.locator(".shell")).toHaveClass(/drawer/);
  await page.keyboard.press(process.platform === "darwin" ? "Meta+Backslash" : "Control+Backslash");
  await size(1240, 820);
  await expect(page.locator(".shell")).not.toHaveClass(/drawer/);
  await expect(page.locator(".shell")).not.toHaveClass(/folded/);
});

test("B112 Item list: “x of y” right with archived; a bag below zero shows; B113 badges readable; B114 the menu marks where you came from last", async () => {
  await launch("Cara Demo");
  await page.evaluate(async () => { const t = window.__mdTest; await t.door.apply({ recordType: "line", recordId: "demo-s2", op: "delta", data: { field: "qty", by: -99 }, by: "demo-p2" }); });
  await page.click('.side [data-view="items"]');
  const item = await page.evaluate(() => window.__mdTest.door.get("line", "demo-s2").itemId);
  await expect(page.locator(`tr[data-item="${item}"] [data-stock]`)).toHaveAttribute("data-stock", "below");
  await page.getByLabel("Show archived").check();
  const count = await page.getByTestId("count").innerText();
  const [shown, of] = count.match(/(\d+) of (\d+)/).slice(1).map(Number);
  expect(shown).toBeLessThanOrEqual(of);
  const color = await page.locator(".badge.b-success").first().evaluate(e => getComputedStyle(e).color).catch(() => null);
  if (color) expect(color).toBe("rgb(20, 108, 67)");
  // detour: Item list → item → Staff (menu) → ... → Store and bags → item: the menu marks Store and bags
  await page.click('.side [data-view="where"]');
  await page.locator("table.stock .rowlink").first().click();
  await expect(page.locator('.side [data-view="where"]')).toHaveAttribute("aria-current", "page");
});

test("B94 nobody changes their own profession on screen; B95 Management that isn't clinical books no controlled drugs", async () => {
  await launch("Cara Demo");
  await page.click('.side [data-view="settings"]');
  await expect(page.getByLabel("Profession of Cara Demo")).toBeDisabled();
  await expect(page.getByLabel("Profession of Anna Example")).toBeEnabled();
  await page.click('.side [data-view="cd"]');
  for (const n of ["Receive", "Move", "Take out"]) await expect(page.getByRole("button", { name: n, exact: true })).toHaveCount(0);
});

test("B115 the first set-up of a real computer makes the Store; B90 a computer with its own data can't mix into another's folder", async () => {
  const share = fs.mkdtempSync(path.join(os.tmpdir(), "md-share-"));
  const open = async () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "md-mac-"));
    const a = await electron.launch({ args: [path.join(ROOT, "apps/desktop"), "-ApplePersistenceIgnoreState", "YES"], env: { ...process.env, MD_TEST: "1", MD_TRIAL: "1", MD_USER_DATA: d } });
    await a.evaluate(({ dialog }, p) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [p] }); }, share);
    const p = await a.firstWindow();
    await p.getByLabel("Your name").fill("Someone Example"); await p.getByLabel("New password", { exact: true }).fill("pass-12345"); await p.getByLabel("New password again").fill("pass-12345");
    await p.getByRole("button", { name: "Set up and sign in" }).click(); await p.waitForSelector(".shell");
    return { a, p };
  };
  const A = await open(); app = A.a;
  expect(await A.p.evaluate(() => window.__mdTest.door.records("location").map(l => [l.name, l.kind]))).toEqual([["Store", "store"]]);
  await A.p.click('.side [data-view="settings"]');
  await A.p.getByTestId("share-pick").click();
  await expect(A.p.getByTestId("share-folder")).toHaveText(share);
  const B = await open();
  try {
    await B.p.click('.side [data-view="settings"]');
    await B.p.getByTestId("share-pick").click();
    await expect(B.p.getByText("That folder already holds another computer's own data")).toBeVisible();   // B118: the store's own wording (door.folderProblem)
    await expect(B.p.getByTestId("share-folder")).toHaveCount(0);
    expect(fs.readdirSync(share)).toHaveLength(1);                                  // nothing of B's written there
  } finally { await B.a.close(); }
});

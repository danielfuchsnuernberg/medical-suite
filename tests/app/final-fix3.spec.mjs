// Final normal-use round 3, fixer (30 Nov 2026): B374 on screen. A bag made by someone who had just lost the right, with stock put in it,
// is kept and listed on Home under "To check" as a new bag (before: the bag was refused and its stock was in no total). The two-Mac
// parts of B373, B374 and B375 are in the unit tests (packages/store/test/final-b373/-b374/-b375.test.ts). Throwaway data folder in the
// temporary folder only. Invented names only.
import { test, expect, _electron as electron } from "@playwright/test";
import path from "node:path"; import fs from "node:fs"; import os from "node:os";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DESKTOP = path.join(path.resolve(HERE, "../.."), "apps/desktop");
const tmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));
const CLEAN = { MD_TEST: "", MD_TRIAL: "", MD_APPDATA: "", MD_USER_DATA: "", MD_TEST_IDLE: "", MD_TEST_FILEVAULT: "", MD_TEST_EMPTY: "", MD_TEST_OFFLINE: "", MD_TEST_CARRY_SHORT: "", MD_TEST_FV_EVERY: "" };
const real = (d) => ({ MD_TEST: "1", MD_TRIAL: "1", MD_USER_DATA: d, MD_TEST_FILEVAULT: "on" });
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

test("B374 Home: a new bag that stock was put into, made after its maker lost the right, is kept and listed to check; its stock counts", async () => {
  const { page } = await launch(real(tmp("md-fix3-b374-")));
  await page.waitForSelector('[data-testid="setup"]', { timeout: 30000 });
  await page.getByLabel("Your name").fill("Mara Example"); await page.getByLabel("New password", { exact: true }).fill("pass-12345"); await page.getByLabel("New password again").fill("pass-12345");
  await page.getByRole("button", { name: "Set up and sign in" }).click(); await page.waitForSelector(".shell");
  await page.waitForFunction(() => window.__mdTest && window.__mdTest.door);
  const out = await page.evaluate(async () => {
    const t = window.__mdTest; const mara = t.accounts.people().find(p => p.name === "Mara Example").id; const me = t.accounts.person(mara);
    const lea = (await t.accounts.addPerson(me, { name: "Lea Example", job: "Nurse", level: "Manage" })).id;
    const code = await t.accounts.giveOneTime(me, lea);
    await t.accounts.setOwnPassword(lea, code, "lea-pass-123", "lea-pass-123");   // Lea has her password on this computer
    const bob = (await t.accounts.addPerson(me, { name: "Bob Example", job: "Nurse", level: "Work" })).id;
    await t.accounts.setProfession(me, bob, "Nurse");
    const code2 = await t.accounts.giveOneTime(me, bob);
    await t.accounts.setOwnPassword(bob, code2, "bob-pass-123", "bob-pass-123");
    await t.accounts.archive(me, lea);
    // what another computer sent while the two were apart: Lea's new bag (she had just been archived) and stock put in it
    const bag = (await t.door.apply({ recordType: "location", op: "create", data: { name: "Bag 9 (B374)", kind: "bag" }, by: lea })).recordId;
    const item = (await t.door.apply({ recordType: "item", op: "create", data: { name: "Splint B374", unit: "piece" }, by: bob })).recordId;
    await t.door.apply({ recordType: "line", op: "create", data: { itemId: item, locationId: bag, qty: 5, required: null, lot: "", expiry: null }, by: bob });
    return { refused: t.door.refused().map(r => r.recordType + "/" + r.op + ": " + r.why), bag: t.door.get("location", bag)?.state ?? "missing", lines: t.door.records("line").filter(l => l.itemId === item && l.state === "Active").map(l => Number(l.qty)) };
  });
  expect(out).toEqual({ refused: [], bag: "Active", lines: [5] });
  await page.click('.side [data-view="home"]');
  const box = page.getByTestId("home-to-check");
  await expect(box).toHaveCount(1);
  await expect(box).toContainText("Lea Example · new bag (stock was put in it) ·");
  await expect(box).toContainText("made after Lea Example lost the right");
});
